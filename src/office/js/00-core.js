/*!
 * InduxsoftOffice: interfaz de escritorio estilo Microsoft 365 para las apps de Induxsoft (AppDesk y navegador).
 * Contrato: docs/office/contrato-0.1.md. Sin dependencias; JS clásico (no módulo).
 *
 * Este archivo (00-core) define el espacio de nombres, utilidades, el registro de comandos, los contextos, los
 * atajos, los íconos, los menús emergentes, el tema y createApp. Las demás partes (cinta, shell, tablas) se
 * registran con InduxsoftOffice._module(nombre, orden, instalar) y reciben el objeto `api` interno.
 * Licencia: Apache 2.0 (la del repo). Los íconos: ver src/office/icons/LICENSE.
 */
(function ()
{
    'use strict';
    var VERSION = '1.1.0';
    var CONTRACT = '1.0';
    if (typeof window === 'undefined') return;
    var w = window, d = document;

    function cmpVer(a, b)
    {
        var x = String(a || '0').split(/[.-]/), y = String(b || '0').split(/[.-]/);
        for (var i = 0; i < 3; i++)
        {
            var p = parseInt(x[i], 10) || 0, q = parseInt(y[i], 10) || 0;
            if (p !== q) return p < q ? -1 : 1;
        }
        return 0;
    }
    var prev = w.InduxsoftOffice;
    if (prev && prev.version && cmpVer(prev.version, VERSION) > 0) return;

    // ------------------------------------------------------------------ utilidades
    /** h('div', {class, style:{}, dataset:{}, onclick}, hijos…) */
    function h(tag, attrs)
    {
        var el = d.createElement(tag);
        if (attrs) for (var k in attrs)
        {
            var v = attrs[k];
            if (v === undefined || v === null || v === false) continue;
            if (k === 'class') el.className = v;
            else if (k === 'style' && typeof v === 'object') for (var s in v) { if (s.indexOf('--') === 0) el.style.setProperty(s, v[s]); else el.style[s] = v[s]; }
            else if (k === 'dataset') for (var ds in v) el.dataset[ds] = v[ds];
            else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
            else if (k === 'html') el.innerHTML = v;
            else if (k === 'text') el.textContent = v;
            else if (v === true) el.setAttribute(k, '');
            else el.setAttribute(k, v);
        }
        for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
        return el;
    }
    function append(el, c)
    {
        if (c === null || c === undefined || c === false) return;
        if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
        el.append(c instanceof Node ? c : d.createTextNode(String(c)));
    }
    var uidN = 0;
    function uid(p) { uidN += 1; return (p || 'ox') + '-' + uidN; }
    function isFn(f) { return typeof f === 'function'; }
    /** Valor dinámico: booleano/valor o función(ctx). */
    function val(x, a, b) { if (isFn(x)) { try { return x(a, b); } catch (e) { console.error('[ox]', e); return undefined; } } return x; }
    function warn(msg) { console.warn('[ox] ' + msg); }

    /** Elemento con foco real, atravesando shadow roots. */
    function deepActive()
    {
        var a = d.activeElement, r;
        // edit-table usa shadow cerrado y lo guarda en _shadow: se cruza también para saber si se edita una celda.
        while (a && (r = a.shadowRoot || (a.localName === 'edit-table' ? a._shadow : null)) && r.activeElement) a = r.activeElement;
        return a;
    }
    function isTyping(el)
    {
        el = el || deepActive();
        if (!el) return false;
        if (el.isContentEditable) return true;
        var t = (el.tagName || '').toLowerCase();
        if (t === 'textarea' || t === 'select') return true;
        if (t === 'input')
        {
            var ty = (el.type || 'text').toLowerCase();
            return ['button', 'checkbox', 'radio', 'submit', 'reset', 'color', 'range', 'file', 'image'].indexOf(ty) < 0;
        }
        return false;
    }

    // ------------------------------------------------------------------ emisor de eventos
    function Emitter(host)
    {
        var map = {};
        this.on = function (n, fn) { (map[n] = map[n] || []).push(fn); var self = this; return function () { self.off(n, fn); }; };
        this.off = function (n, fn) { var l = map[n]; if (l) { var i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } };
        /** emit(n, detalle, cancelable) -> false si alguien llamó preventDefault. */
        this.emit = function (n, detail, cancelable)
        {
            var canceled = false;
            var ev = { type: n, detail: detail || {}, defaultPrevented: false, preventDefault: function () { if (cancelable) { canceled = true; ev.defaultPrevented = true; } } };
            for (var k in ev.detail) if (!(k in ev)) ev[k] = ev.detail[k];
            (map[n] || []).slice().forEach(function (fn) { try { fn(ev); } catch (e) { console.error('[ox] evento ' + n, e); } });
            if (host)
            {
                var ce = new CustomEvent('ox-' + n, { detail: detail || {}, bubbles: true, cancelable: !!cancelable });
                host.dispatchEvent(ce);
                if (ce.defaultPrevented) canceled = true;
            }
            return !canceled;
        };
    }

    // ------------------------------------------------------------------ atajos
    var KEY_ALIAS = {
        supr: 'Delete', del: 'Delete', delete: 'Delete', insert: 'Insert', ins: 'Insert', inicio: 'Home', home: 'Home',
        fin: 'End', end: 'End', 'repág': 'PageUp', repag: 'PageUp', pageup: 'PageUp', 'avpág': 'PageDown', avpag: 'PageDown',
        pagedown: 'PageDown', intro: 'Enter', enter: 'Enter', esc: 'Escape', escape: 'Escape', tab: 'Tab',
        espacio: 'Space', space: 'Space', ' ': 'Space', '↑': 'ArrowUp', up: 'ArrowUp', arrowup: 'ArrowUp', '↓': 'ArrowDown',
        down: 'ArrowDown', arrowdown: 'ArrowDown', '←': 'ArrowLeft', left: 'ArrowLeft', arrowleft: 'ArrowLeft', '→': 'ArrowRight',
        right: 'ArrowRight', arrowright: 'ArrowRight', retroceso: 'Backspace', backspace: 'Backspace', '+': 'Plus', plus: 'Plus',
        '-': 'Minus', minus: 'Minus', '/': 'Slash', slash: 'Slash'
    };
    /** 'Ctrl+Mayús+s' -> 'Ctrl+Shift+S' (forma canónica). */
    function normCombo(s)
    {
        if (!s) return '';
        var parts = String(s).split('+'), mods = { Ctrl: false, Shift: false, Alt: false }, key = '';
        // '+' como tecla: 'Ctrl++'
        if (/\+\+$/.test(s)) { parts = String(s).slice(0, -2).split('+'); parts.push('+'); }
        parts.forEach(function (p)
        {
            var t = p.trim(), lo = t.toLowerCase();
            if (!t && p !== ' ') return;
            if (lo === 'ctrl' || lo === 'control' || lo === 'cmd' || lo === 'meta') mods.Ctrl = true;
            else if (lo === 'shift' || lo === 'mayús' || lo === 'mayus') mods.Shift = true;
            else if (lo === 'alt') mods.Alt = true;
            else key = KEY_ALIAS[lo] || (t.length === 1 ? t.toUpperCase() : (/^f\d{1,2}$/i.test(t) ? t.toUpperCase() : t));
        });
        return (mods.Ctrl ? 'Ctrl+' : '') + (mods.Shift ? 'Shift+' : '') + (mods.Alt ? 'Alt+' : '') + key;
    }
    function comboOfEvent(e)
    {
        var k = e.key;
        if (k === 'Control' || k === 'Shift' || k === 'Alt' || k === 'Meta') return '';
        var key, shift = e.shiftKey;
        // Puntuación por la tecla producida (en teclado español «/» es Mayús+7): no cuenta Mayús.
        if (k === '/' || k === '+' || k === '-') { shift = false; key = k === '/' ? 'Slash' : (k === '+' ? 'Plus' : 'Minus'); }
        else if (e.code && /^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
        else if (e.code && /^Digit\d$/.test(e.code)) key = e.code.slice(5);
        else if (k === ' ') key = 'Space';
        else if (k === '+' || e.code === 'NumpadAdd') key = 'Plus';
        else if (k === '-' || e.code === 'NumpadSubtract') key = 'Minus';
        else if (k === '/' || e.code === 'NumpadDivide') key = 'Slash';
        else if (k && k.length === 1) key = k.toUpperCase();
        else key = k;
        return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (shift ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + key;
    }
    // Atajos que en un campo de texto son del campo.
    var TEXT_COMBOS = ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Z', 'Ctrl+Y', 'Ctrl+A', 'Delete', 'Backspace', 'Home', 'End',
        'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Shift+Home', 'Shift+End', 'Ctrl+ArrowLeft', 'Ctrl+ArrowRight',
        'Shift+ArrowLeft', 'Shift+ArrowRight', 'Ctrl+Shift+ArrowLeft', 'Ctrl+Shift+ArrowRight', 'Enter', 'Space', 'Tab', 'Shift+Tab'];
    // Reservados por AppDesk (manual §5.6).
    var RESERVED = ['Alt+F4', 'Alt+Home', 'Alt+ArrowLeft', 'Alt+ArrowRight'];

    // ------------------------------------------------------------------ íconos
    var ICONS = {};          // nombre -> svg (texto)
    var ICON_URL = {};       // caché nombre -> url(data:…)
    function iconUrl(name)
    {
        if (!name) return '';
        if (/^url\(/.test(name)) return name;
        if (/^img\(/.test(name)) return 'url' + name.slice(3);   // imagen a color: ver esColor()
        if (ICON_URL[name]) return ICON_URL[name];
        var svg = ICONS[name];
        if (!svg) return '';
        if (svg.indexOf('xmlns') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
        ICON_URL[name] = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
        return ICON_URL[name];
    }
    /** img(ruta): imagen con sus propios colores (PNG o SVG), sin máscara. */
    function esColor(name) { return /^img\(/.test(name || ''); }
    /** Ícono monocromo (máscara con currentColor), o a color con img(…). size: 16 | 20 | 24 | 32. */
    function icon(name, size, extra)
    {
        size = size || 16;
        var s = h('span', { class: ('ox-ico ox-ico-' + size + ' ' + (extra || '')).trim(), 'aria-hidden': 'true' });
        if (name)
        {
            var u = iconUrl(name);
            if (u) { s.style.setProperty('--ico', u); if (esColor(name)) s.classList.add('ox-ico-color'); }
            else { s.classList.add('ox-ico-missing'); if (!/^url\(/.test(name)) s.dataset.icon = name; }
        }
        return s;
    }
    var icons = {
        add: function (name, svg) { if (typeof name === 'object') { for (var k in name) icons.add(k, name[k]); return; } ICONS[name] = String(svg); delete ICON_URL[name]; },
        has: function (n) { return !!ICONS[n]; },
        names: function () { return Object.keys(ICONS).sort(); },
        svg: function (n) { return ICONS[n] || null; },
        url: iconUrl,
        isColor: esColor
    };

    // ------------------------------------------------------------------ flotantes y menús
    var openPopups = [];   // pila de { el, close }
    /** Coloca pop (fijo) junto a anchor (elemento o rect). place: 'below' | 'right' | 'point'. */
    function place(pop, anchor, o)
    {
        o = o || {};
        var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
        pop.style.position = 'fixed';
        pop.style.visibility = 'hidden';
        pop.style.left = '0px'; pop.style.top = '0px';
        if (!pop.isConnected) (o.container || d.body).append(pop);
        var pr = pop.getBoundingClientRect(), vw = w.innerWidth, vh = w.innerHeight, gap = o.gap == null ? 2 : o.gap, left, top;
        if (o.place === 'right')
        {
            left = r.right - 2; top = r.top - 4;
            if (left + pr.width > vw - 4) left = r.left - pr.width + 2;
        }
        else
        {
            left = o.align === 'right' ? r.right - pr.width : r.left;
            top = (o.place === 'point' ? r.top : r.bottom + gap);
        }
        left = Math.max(4, Math.min(left, vw - pr.width - 4));
        if (top + pr.height > vh - 4) top = Math.max(4, (o.place === 'below' || !o.place ? r.top - pr.height - gap : vh - pr.height - 4));
        pop.style.left = Math.round(left) + 'px';
        pop.style.top = Math.round(top) + 'px';
        pop.style.visibility = '';
    }
    /** Cierra el flotante al hacer clic fuera o con Esc. Devuelve la función para quitar los escuchas. */
    function dismissOnOutside(el, close, except)
    {
        except = except || [];
        var onDown = function (e)
        {
            var path = e.composedPath ? e.composedPath() : [e.target];
            if (path.indexOf(el) >= 0 || except.some(function (x) { return x && path.indexOf(x) >= 0; })) return;
            // Los submenús y demás flotantes abiertos cuentan como «dentro».
            if (openPopups.some(function (p) { return p.el && path.indexOf(p.el) >= 0; })) return;
            close('outside');
        };
        var onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close('escape'); } };
        var onBlur = function () { close('blur'); };
        var t = setTimeout(function ()
        {
            d.addEventListener('pointerdown', onDown, true);
            d.addEventListener('keydown', onKey, true);
            w.addEventListener('blur', onBlur);
        }, 0);
        return function ()
        {
            clearTimeout(t);
            d.removeEventListener('pointerdown', onDown, true);
            d.removeEventListener('keydown', onKey, true);
            w.removeEventListener('blur', onBlur);
        };
    }
    function closeAllPopups() { while (openPopups.length) openPopups[openPopups.length - 1].close(); }

    // ------------------------------------------------------------------ createApp
    var MODULES = [];
    function defineModule(name, order, install) { MODULES = MODULES.filter(function (m) { return m.name !== name; }); MODULES.push({ name: name, order: order, install: install }); MODULES.sort(function (a, b) { return a.order - b.order; }); }

    var KNOWN = ['id', 'title', 'appMark', 'theme', 'density', 'accent', 'quickAccess', 'search', 'titleEnd', 'backstage',
        'ribbon', 'panes', 'documents', 'statusbar', 'commands', 'keymap', 'tables', 'corners', 'embedded'];

    function createApp(host, def)
    {
        if (!host) throw new Error('InduxsoftOffice.createApp: falta el elemento host');
        def = def || {};
        if (!def.id) throw new Error('InduxsoftOffice.createApp: falta def.id');
        Object.keys(def).forEach(function (k) { if (KNOWN.indexOf(k) < 0) warn('campo desconocido: ' + k); });

        var root = h('div', { class: 'ox-app', 'data-ox-app': def.id });
        var regions = {
            top: h('div', { class: 'ox-top' }),
            main: h('div', { class: 'ox-main' }),
            status: h('div', { class: 'ox-status-host' }),
            overlay: h('div', { class: 'ox-overlay-host' })
        };
        root.append(regions.top, regions.main, regions.status, regions.overlay);
        host.classList.add('ox-host');
        // Solo la cinta, dentro de una página que ya existe (contrato §21)
        if (def.embedded) { host.classList.add('is-embedded'); root.classList.add('is-embedded'); }
        if (def.corners === 'square') d.documentElement.setAttribute('data-ox-corners', 'square');
        host.append(root);

        var emitter = new Emitter(host);
        var app = { el: root, host: host, def: def, version: VERSION };
        app.on = function (n, fn) { return emitter.on(n, fn); };
        app.off = function (n, fn) { emitter.off(n, fn); };

        // ---------- almacenamiento ----------
        var store = {
            get: function (k, dflt) { try { var v = w.localStorage.getItem(def.id + '.ox.' + k); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } },
            set: function (k, v) { try { if (v === undefined) w.localStorage.removeItem(def.id + '.ox.' + k); else w.localStorage.setItem(def.id + '.ox.' + k, JSON.stringify(v)); } catch (e) { } }
        };

        // ---------- refresco agrupado ----------
        var updaters = [], pending = false, destroyed = false;
        function refreshNow()
        {
            pending = false;
            if (destroyed) return;
            updaters.slice().forEach(function (u) { try { u(); } catch (e) { console.error('[ox] refresco', e); } });
        }
        function invalidate() { if (pending) return; pending = true; queueMicrotask(refreshNow); }

        // ---------- contexto ----------
        var ctxFlags = {};
        var context = {
            set: function (n, v) { v = !!v; if (ctxFlags[n] === v) return; ctxFlags[n] = v; emitter.emit('contextchange', { name: n, value: v }); invalidate(); },
            get: function (n) { return !!ctxFlags[n]; },
            all: function () { var o = {}; for (var k in ctxFlags) o[k] = ctxFlags[k]; return o; }
        };
        app.context = context;

        // ---------- comandos ----------
        var registry = {};
        function baseCtx(extra)
        {
            var c = { app: app, source: 'api', control: null, table: app.tables ? app.tables.active : null, document: app.documents ? app.documents.active : null };
            if (extra) for (var k in extra) c[k] = extra[k];
            return c;
        }
        var commands = {
            register: function (id, cd)
            {
                if (id && typeof id === 'object') { for (var k in id) commands.register(k, id[k]); return; }
                if (!cd || !isFn(cd.run)) { warn('comando sin run: ' + id); cd = cd || {}; }
                registry[id] = cd;
                if (cd.shortcut) shortcuts.add(cd.shortcut, id, undefined, { whileTyping: cd.whileTyping, source: 'command' });
                invalidate();
            },
            unregister: function (id) { delete registry[id]; shortcuts.removeCommand(id); invalidate(); },
            get: function (id) { return registry[id] || null; },
            has: function (id) { return !!registry[id]; },
            list: function () { return Object.keys(registry); },
            state: function (id, arg, ctx)
            {
                var c = registry[id];
                if (!c) return { exists: false, enabled: false, checked: false, value: undefined };
                ctx = ctx || baseCtx();
                var en = c.enabled === undefined ? true : !!val(c.enabled, arg, ctx);
                var ch = c.checked === undefined ? false : !!val(c.checked, arg, ctx);
                var v = c.value === undefined ? undefined : val(c.value, ctx);
                return { exists: true, enabled: en, checked: ch, value: v };
            },
            run: function (id, arg, ctxExtra)
            {
                var c = registry[id];
                var ctx = baseCtx(ctxExtra);
                if (!c) { warn('comando sin registrar: ' + id); return Promise.resolve(undefined); }
                if (c.enabled !== undefined && !val(c.enabled, arg, ctx)) return Promise.resolve(undefined);
                if (!emitter.emit('command', { id: id, arg: arg, source: ctx.source }, true)) return Promise.resolve(undefined);
                var p;
                try { p = Promise.resolve(c.run(arg, ctx)); }
                catch (e) { p = Promise.reject(e); }
                return p.then(function (res)
                {
                    emitter.emit('commanddone', { id: id, arg: arg, result: res });
                    invalidate();
                    return res;
                }, function (err)
                {
                    console.error('[ox] comando ' + id, err);
                    emitter.emit('error', { id: id, error: err });
                    invalidate();
                    return undefined;
                });
            },
            invalidate: invalidate,
            /** Para los controles: texto, ícono y atajo por omisión del comando. */
            meta: function (id) { var c = registry[id]; return c ? { label: c.label, icon: c.icon, shortcut: c.shortcut, description: c.description } : {}; }
        };
        app.commands = commands;

        // ---------- atajos ----------
        var bindings = [];   // { combo, command, arg, when, whileTyping, source }
        var shortcuts = {
            add: function (combo, command, arg, o)
            {
                o = o || {};
                var c = normCombo(combo);
                if (!c) return;
                if (RESERVED.indexOf(c) >= 0) { warn('atajo reservado por AppDesk: ' + combo); return; }
                bindings.push({ combo: c, display: combo, command: command, arg: arg, when: o.when, whileTyping: !!o.whileTyping, source: o.source || 'keymap', scope: o.scope || null });
            },
            removeCommand: function (id) { bindings = bindings.filter(function (b) { return b.command !== id; }); },
            list: function ()
            {
                var seen = {}, out = [];
                bindings.forEach(function (b)
                {
                    var k = b.combo + '|' + b.command;
                    if (seen[k]) return; seen[k] = 1;
                    var m = commands.meta(b.command);
                    out.push({ combo: b.combo, display: b.display, command: b.command, label: m.label || b.command });
                });
                return out;
            },
            normalize: normCombo
        };
        var modalCheck = function () { return null; };   // la parte shell lo reemplaza: devuelve el diálogo modal abierto
        function onKeyDown(e)
        {
            if (destroyed || e.defaultPrevented) return;
            var combo = comboOfEvent(e);
            if (!combo) return;
            var modal = modalCheck();
            var typing = isTyping();
            for (var i = bindings.length - 1; i >= 0; i--)
            {
                var b = bindings[i];
                if (b.combo !== combo) continue;
                if (modal && b.scope !== modal) continue;
                if (!modal && b.scope) continue;
                if (typing && !b.whileTyping && TEXT_COMBOS.indexOf(combo) >= 0) continue;
                if (typing && !b.whileTyping && combo.length === 1) continue;
                if (b.when && !val(b.when, e)) continue;
                var st = commands.state(b.command, b.arg);
                if (!st.exists || !st.enabled) continue;
                e.preventDefault();
                e.stopPropagation();
                commands.run(b.command, b.arg, { source: 'shortcut' });
                return;
            }
            // Ctrl+A sin campo de texto ni tabla con el foco: en una app de escritorio no se selecciona toda la interfaz.
            if (combo === 'Ctrl+A' && !typing)
            {
                var fa = d.activeElement;
                if (!(fa && (fa.tagName === 'EDIT-TABLE' || (fa.closest && fa.closest('edit-table'))))) e.preventDefault();
            }
        }
        d.addEventListener('keydown', onKeyDown, true);   // captura: edit-table detiene la propagación de Ctrl+letra
        if (def.keymap) for (var km in def.keymap)
        {
            var kv = def.keymap[km];
            if (typeof kv === 'string') shortcuts.add(km, kv);
            else if (kv) shortcuts.add(km, kv.command, kv.arg, kv);
        }

        // ---------- menús (compartidos por la cinta, los menús contextuales y Archivo) ----------
        /**
         * openMenu(items, anchor, {place, align, ctx, onClose, keytips}) -> { el, close }
         * items: elementos de menú del contrato §4.3 ('-' = separador, {type:'header'}).
         */
        function openMenu(items, anchor, o)
        {
            o = o || {};
            var level = o.level || 0;
            if (!level) closeAllPopups();
            var list = val(items, baseCtx(o.ctx)) || [];
            var m = h('div', { class: 'ox-menu', role: 'menu', tabindex: '-1' });
            var entries = [];
            var sub = null;
            list.forEach(function (it)
            {
                if (it === '-' || (it && it.type === 'separator')) { m.append(h('div', { class: 'ox-menu-sep', role: 'separator' })); return; }
                if (!it) return;
                if (it.type === 'header') { m.append(h('div', { class: 'ox-menu-header' }, it.label)); return; }
                if (it.visible !== undefined && !val(it.visible, baseCtx(o.ctx))) return;
                var meta = it.command ? commands.meta(it.command) : {};
                var st = it.command ? commands.state(it.command, it.arg) : { exists: true, enabled: true, checked: false };
                var en = it.enabled !== undefined ? !!val(it.enabled, baseCtx(o.ctx)) : (it.command ? st.enabled : !!(it.items || it.run));
                var ch = it.checked !== undefined ? !!val(it.checked, baseCtx(o.ctx)) : st.checked;
                var label = it.label || meta.label || it.command;
                var ic = it.icon !== undefined ? it.icon : meta.icon;
                var sc = it.shortcut || meta.shortcut;
                var hasSub = !!(it.items);
                var b = h('button', {
                    class: 'ox-menu-item' + (ch ? ' is-checked' : '') + (it.description ? ' has-desc' : ''), type: 'button',
                    role: ch || it.checked !== undefined ? 'menuitemcheckbox' : 'menuitem', 'aria-checked': (ch || it.checked !== undefined) ? String(ch) : null,
                    'aria-haspopup': hasSub ? 'menu' : null, disabled: !en, 'data-ox-id': it.id || it.command || null, tabindex: '-1'
                },
                    h('span', { class: 'ox-menu-icon' }, ch && !ic ? icon('check', 16) : (ic ? icon(ic, it.description ? 32 : 16) : null)),
                    h('span', { class: 'ox-menu-text' }, h('span', { class: 'ox-menu-label' }, label), it.description ? h('span', { class: 'ox-menu-desc' }, it.description) : null),
                    sc ? h('span', { class: 'ox-menu-hint' }, sc) : null,
                    hasSub ? h('span', { class: 'ox-menu-sub', 'aria-hidden': 'true' }, icon('chev-der', 12)) : null);
                var openSub = function ()
                {
                    if (sub && sub.owner === b) return;
                    if (sub) sub.close();
                    sub = openMenu(it.items, b, { place: 'right', level: level + 1, ctx: o.ctx, parent: handle });
                    sub.owner = b;
                };
                b.addEventListener('click', function ()
                {
                    if (hasSub) { openSub(); sub && sub.focusFirst(); return; }
                    handle.closeAll();
                    if (it.command) commands.run(it.command, it.arg, { source: o.source || 'menu' });
                    else if (isFn(it.run)) it.run(it.arg);
                });
                b.addEventListener('pointerenter', function ()
                {
                    if (hasSub && en) openSub(); else if (sub) { sub.close(); sub = null; }
                    if (en) b.focus({ preventScroll: true });
                });
                if (it.keytip) b.dataset.keytip = it.keytip;
                entries.push({ el: b, it: it, en: en, hasSub: hasSub, open: openSub });
                m.append(b);
            });
            if (!entries.length) m.append(h('div', { class: 'ox-menu-empty' }, 'Sin opciones'));
            m.addEventListener('keydown', function (e)
            {
                var act = entries.filter(function (x) { return x.en; });
                var i = act.findIndex(function (x) { return x.el === d.activeElement; });
                if (e.key === 'ArrowDown') { e.preventDefault(); (act[(i + 1) % act.length] || {}).el && act[(i + 1) % act.length].el.focus(); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); var j = i <= 0 ? act.length - 1 : i - 1; act[j] && act[j].el.focus(); }
                else if (e.key === 'Home') { e.preventDefault(); act[0] && act[0].el.focus(); }
                else if (e.key === 'End') { e.preventDefault(); act.length && act[act.length - 1].el.focus(); }
                else if (e.key === 'ArrowRight' && i >= 0 && act[i].hasSub) { e.preventDefault(); act[i].open(); sub && sub.focusFirst(); }
                else if ((e.key === 'ArrowLeft' || e.key === 'Escape') && level > 0) { e.preventDefault(); e.stopPropagation(); var own = handle.owner; handle.close(); own && own.focus(); }
                else if (e.key === 'Tab') { e.preventDefault(); handle.closeAll(); }
                else if (e.key.length === 1 && !e.ctrlKey && !e.altKey)
                {
                    // Letra: elemento con ese keytip, o el siguiente que empiece con esa letra.
                    var ch2 = e.key.toUpperCase();
                    var hit = act.find(function (x) { return (x.it.keytip || '').toUpperCase() === ch2; });
                    if (hit) { e.preventDefault(); hit.el.click(); return; }
                    var from = i + 1;
                    for (var n = 0; n < act.length; n++)
                    {
                        var x = act[(from + n) % act.length];
                        var lb = (x.el.querySelector('.ox-menu-label') || {}).textContent || '';
                        if (lb.charAt(0).toUpperCase() === ch2) { e.preventDefault(); x.el.focus(); break; }
                    }
                }
            });
            if (o.className) m.classList.add(o.className);
            place(m, anchor, { place: o.place || 'below', align: o.align, container: regions.overlay });
            if (anchor && anchor.classList) anchor.classList.add('is-open');
            var undo = level ? function () { } : dismissOnOutside(m, function () { handle.closeAll(); }, [anchor && anchor.nodeType ? anchor : null]);
            var closed = false;
            var handle = {
                el: m, level: level, owner: null,
                close: function ()
                {
                    if (closed) return; closed = true;
                    if (sub) sub.close();
                    undo(); m.remove();
                    if (anchor && anchor.classList) anchor.classList.remove('is-open');
                    var k = openPopups.indexOf(handle); if (k >= 0) openPopups.splice(k, 1);
                    if (o.onClose) o.onClose();
                },
                closeAll: function () { var p = handle; while (p.parent) p = p.parent; p.close(); },
                focusFirst: function () { var f = entries.find(function (x) { return x.en; }); if (f) f.el.focus(); else m.focus(); },
                parent: o.parent || null,
                entries: entries
            };
            openPopups.push(handle);
            if (o.focus !== false && !level) setTimeout(function () { if (!closed && o.focusFirst) handle.focusFirst(); else if (!closed) m.focus({ preventScroll: true }); }, 0);
            return handle;
        }

        // ---------- tema y densidad ----------
        var mql = w.matchMedia ? w.matchMedia('(prefers-color-scheme: dark)') : null;
        var coarse = w.matchMedia ? w.matchMedia('(pointer: coarse)') : null;
        var fine = w.matchMedia ? w.matchMedia('(any-pointer: fine)') : null;
        var themePref = store.get('theme', def.theme || 'auto');
        var densityPref = store.get('density', def.density || 'normal');
        var OFFICE_THEMES = {
            claro: {
                'color-scheme': 'light', bg: '#FFFFFF', fg: '#242424', 'muted-fg': '#616161', 'header-bg': '#FAFAFA', 'header-fg': '#424242',
                'header-border': '#E0E0E0', border: '#EBEBEB', 'row-alt-bg': '#FAFAFA', 'hover-bg': '#F5F5F5', 'sel-bg': '#0F6CBD', 'sel-fg': '#FFFFFF',
                'sel-bg-soft': '#EBF3FC', 'active-cell': '#0F6CBD', accent: '#0F6CBD', 'focus-ring': '#0F6CBD', 'input-border': '#D1D1D1',
                'menu-bg': '#FFFFFF', 'panel-bg': '#FAFAFA', radius: '4px'
            },
            oscuro: {
                'color-scheme': 'dark', bg: '#292929', fg: '#FFFFFF', 'muted-fg': '#ADADAD', 'header-bg': '#2E2E2E', 'header-fg': '#D6D6D6',
                'header-border': '#3D3D3D', border: '#383838', 'row-alt-bg': '#2E2E2E', 'hover-bg': '#333333', 'sel-bg': '#479EF5', 'sel-fg': '#0A0A0A',
                'sel-bg-soft': '#0E3A5E', 'active-cell': '#62ABF5', accent: '#479EF5', 'focus-ring': '#62ABF5', 'input-bg': '#1F1F1F', 'input-fg': '#FFFFFF',
                'input-border': '#5C5C5C', 'menu-bg': '#2E2E2E', 'panel-bg': '#2E2E2E', radius: '4px'
            }
        };
        var themesDefined = false;
        function effectiveTheme() { return themePref === 'auto' ? (mql && mql.matches ? 'oscuro' : 'claro') : (themePref === 'oscuro' ? 'oscuro' : 'claro'); }
        function effectiveDensity() { return densityPref === 'auto' ? ((coarse && coarse.matches && !(fine && fine.matches)) ? 'tactil' : 'normal') : (densityPref === 'tactil' ? 'tactil' : 'normal'); }
        function applyTheme(silent)
        {
            var ef = effectiveTheme(), dn = effectiveDensity(), html = d.documentElement;
            html.setAttribute('data-ox-theme', ef);
            html.setAttribute('data-ox-density', dn);
            if (!def.embedded) html.style.colorScheme = ef === 'oscuro' ? 'dark' : 'light';
            if (def.accent) root.style.setProperty('--ox-accent', def.accent);
            var T = w.InduxsoftTheme;
            if (T && T.define && T.set && !def.embedded)
            {
                try
                {
                    if (!themesDefined)
                    {
                        T.define('office-claro', OFFICE_THEMES.claro, { base: 'claro' });
                        T.define('office-oscuro', OFFICE_THEMES.oscuro, { base: 'oscuro' });
                        themesDefined = true;
                    }
                    T.set(ef === 'oscuro' ? 'office-oscuro' : 'office-claro');
                    if (T.setDensity) T.setDensity(dn === 'tactil' ? 'comoda' : 'normal');
                }
                catch (e) { console.error('[ox] InduxsoftTheme', e); }
            }
            context.set('touch', dn === 'tactil');
            if (!silent) emitter.emit('themechange', { theme: themePref, effective: ef, density: densityPref, effectiveDensity: dn });
            invalidate();
        }
        function onScheme() { if (themePref === 'auto' || densityPref === 'auto') applyTheme(); }
        if (mql && mql.addEventListener) mql.addEventListener('change', onScheme);
        if (coarse && coarse.addEventListener) coarse.addEventListener('change', onScheme);
        app.setTheme = function (t) { t = ['auto', 'claro', 'oscuro'].indexOf(t) >= 0 ? t : 'auto'; themePref = t; store.set('theme', t); applyTheme(); };
        app.setDensity = function (t) { t = ['auto', 'normal', 'tactil'].indexOf(t) >= 0 ? t : 'normal'; densityPref = t; store.set('density', t); applyTheme(); };
        Object.defineProperty(app, 'theme', { get: function () { return themePref; } });
        Object.defineProperty(app, 'effectiveTheme', { get: effectiveTheme });
        Object.defineProperty(app, 'density', { get: function () { return densityPref; } });
        commands.register('ox.theme', { label: 'Tema', icon: 'modo-oscuro', run: function (a) { app.setTheme(a); }, checked: function (a) { return a === themePref; } });
        commands.register('ox.density', { label: 'Modo táctil', icon: 'tactil', run: function (a) { app.setDensity(a === undefined ? (effectiveDensity() === 'tactil' ? 'normal' : 'tactil') : a); }, checked: function (a) { return a === undefined ? effectiveDensity() === 'tactil' : a === densityPref; } });

        // ---------- regiones de foco (F6) ----------
        var focusRegions = [];   // { name, el: () => elemento, focus: () => void }
        function cycleRegions(back)
        {
            var list = focusRegions.filter(function (r) { var el = r.el(); return el && el.isConnected && el.offsetParent !== null; });
            if (!list.length) return;
            var a = deepActive();
            var i = list.findIndex(function (r) { var el = r.el(); return el.contains(a) || (a && a.getRootNode && a.getRootNode().host && el.contains(a.getRootNode().host)); });
            var j = back ? (i <= 0 ? list.length - 1 : i - 1) : (i + 1) % list.length;
            var r = list[j];
            if (r.focus) r.focus(); else focusFirstIn(r.el());
        }
        function focusFirstIn(el)
        {
            var f = el.querySelector('[tabindex="0"], button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), edit-table');
            if (f) f.focus(); else { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); el.focus(); }
        }
        commands.register('ox.focus.next', { label: 'Siguiente región', shortcut: 'F6', whileTyping: true, run: function () { cycleRegions(false); } });
        commands.register('ox.focus.prev', { label: 'Región anterior', shortcut: 'Shift+F6', whileTyping: true, run: function () { cycleRegions(true); } });

        // ---------- refresco automático ----------
        function onFocusIn() { invalidate(); }
        function onSel() { invalidate(); }
        d.addEventListener('focusin', onFocusIn);
        d.addEventListener('selectionchange', onSel);

        // ---------- API interna para las partes ----------
        var api = {
            h: h, icon: icon, uid: uid, val: val, isFn: isFn, warn: warn, deepActive: deepActive, isTyping: isTyping,
            emit: function (n, dt, c) { return emitter.emit(n, dt, c); },
            regions: regions, store: store, def: def,
            onRefresh: function (fn) { updaters.push(fn); return function () { var i = updaters.indexOf(fn); if (i >= 0) updaters.splice(i, 1); }; },
            invalidate: invalidate,
            shortcuts: shortcuts,
            setModalCheck: function (fn) { modalCheck = fn; },
            place: place, dismissOnOutside: dismissOnOutside, openMenu: openMenu, closeAllPopups: closeAllPopups,
            registerPopup: function (hd) { openPopups.push(hd); return function () { var k = openPopups.indexOf(hd); if (k >= 0) openPopups.splice(k, 1); }; },
            addFocusRegion: function (r) { focusRegions.push(r); focusRegions.sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); },
            focusFirstIn: focusFirstIn,
            ctx: baseCtx,
            normCombo: normCombo,
            cleanup: [],
            // Tipos de elemento de la barra de estado que aportan otras partes (p. ej. 'table-summary' de tables):
            // statusTypes[tipo] = function (el, item, app, api) { return { update: function () {…} } | void }.
            statusTypes: {},
            // ready(fn): fn corre después de instalar todas las partes y registrar def.commands.
            ready: function (fn) { readyFns.push(fn); }
        };
        var readyFns = [];
        app.shortcuts = { list: shortcuts.list };
        app.contextMenu = function (where, items, o)
        {
            var anchor = where && where.clientX !== undefined ? { x: where.clientX, y: where.clientY } : where;
            if (where && where.preventDefault) where.preventDefault();
            return openMenu(items, anchor, Object.assign({ place: 'point', source: 'context', focusFirst: true }, o || {}));
        };
        app.invalidate = invalidate;
        app.destroy = function ()
        {
            destroyed = true;
            closeAllPopups();
            d.removeEventListener('keydown', onKeyDown, true);
            d.removeEventListener('focusin', onFocusIn);
            d.removeEventListener('selectionchange', onSel);
            if (mql && mql.removeEventListener) mql.removeEventListener('change', onScheme);
            if (coarse && coarse.removeEventListener) coarse.removeEventListener('change', onScheme);
            api.cleanup.forEach(function (f) { try { f(); } catch (e) { } });
            root.remove();
            host.classList.remove('ox-host', 'is-embedded');
        };

        // ---------- partes ----------
        applyTheme(true);
        MODULES.forEach(function (m)
        {
            try { m.install(app, def, api); }
            catch (e) { console.error('[ox] parte ' + m.name, e); }
        });
        if (def.commands) commands.register(def.commands);
        readyFns.forEach(function (f) { try { f(); } catch (e) { console.error('[ox] ready', e); } });
        invalidate();   // en microtask: las funciones de la app pueden usar `app` ya asignado
        return app;
    }

    var NS = {
        version: VERSION,
        contract: CONTRACT,
        createApp: createApp,
        icon: icon,
        icons: icons,
        h: h,
        normalizeShortcut: normCombo,
        _module: defineModule,
        _util: { h: h, icon: icon, uid: uid, val: val, place: place, dismissOnOutside: dismissOnOutside, deepActive: deepActive, isTyping: isTyping, comboOfEvent: comboOfEvent }
    };
    w.InduxsoftOffice = NS;
})();
