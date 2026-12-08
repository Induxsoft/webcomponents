/* Generado por tools/office-build.mjs desde src/office/js y src/office/css: no editar aquí. */
/* ===== src/office/js/00-core.js ===== */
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
    var VERSION = '0.1.0';
    var CONTRACT = '0.1';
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
        var a = d.activeElement;
        while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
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
        var key;
        if (e.code && /^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
        else if (e.code && /^Digit\d$/.test(e.code)) key = e.code.slice(5);
        else if (k === ' ') key = 'Space';
        else if (k === '+' || e.code === 'NumpadAdd') key = 'Plus';
        else if (k === '-' || e.code === 'NumpadSubtract') key = 'Minus';
        else if (k === '/' || e.code === 'NumpadDivide') key = 'Slash';
        else if (k && k.length === 1) key = k.toUpperCase();
        else key = k;
        return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + key;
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
        if (ICON_URL[name]) return ICON_URL[name];
        var svg = ICONS[name];
        if (!svg) return '';
        if (svg.indexOf('xmlns') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
        ICON_URL[name] = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
        return ICON_URL[name];
    }
    /** Ícono monocromo (máscara con currentColor). size: 16 | 20 | 24 | 32. */
    function icon(name, size, extra)
    {
        size = size || 16;
        var s = h('span', { class: ('ox-ico ox-ico-' + size + ' ' + (extra || '')).trim(), 'aria-hidden': 'true' });
        if (name)
        {
            var u = iconUrl(name);
            if (u) s.style.setProperty('--ico', u);
            else { s.classList.add('ox-ico-missing'); if (!/^url\(/.test(name)) s.dataset.icon = name; }
        }
        return s;
    }
    var icons = {
        add: function (name, svg) { if (typeof name === 'object') { for (var k in name) icons.add(k, name[k]); return; } ICONS[name] = String(svg); delete ICON_URL[name]; },
        has: function (n) { return !!ICONS[n]; },
        names: function () { return Object.keys(ICONS).sort(); },
        svg: function (n) { return ICONS[n] || null; },
        url: iconUrl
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
        'ribbon', 'panes', 'documents', 'statusbar', 'commands', 'keymap', 'tables'];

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
        }
        d.addEventListener('keydown', onKeyDown);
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
            html.style.colorScheme = ef === 'oscuro' ? 'dark' : 'light';
            if (def.accent) root.style.setProperty('--ox-accent', def.accent);
            var T = w.InduxsoftTheme;
            if (T && T.define && T.set)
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
            d.removeEventListener('keydown', onKeyDown);
            d.removeEventListener('focusin', onFocusIn);
            d.removeEventListener('selectionchange', onSel);
            if (mql && mql.removeEventListener) mql.removeEventListener('change', onScheme);
            if (coarse && coarse.removeEventListener) coarse.removeEventListener('change', onScheme);
            api.cleanup.forEach(function (f) { try { f(); } catch (e) { } });
            root.remove();
            host.classList.remove('ox-host');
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
        refreshNow();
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

/* ===== src/office/js/10-icons.js ===== */
/* Generado por tools/office-icons.mjs: no editar. Íconos basados en Fluent UI System Icons (MIT, Microsoft); ver src/office/icons/LICENSE. */
(function () {
    'use strict';
    if (!window.InduxsoftOffice) return;
    InduxsoftOffice.icons.add({
        "abrir": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 5.5v6.6l1.5-2.6A3 3 0 0 1 7.1 8H15v-.5c0-.83-.67-1.5-1.5-1.5h-4a.5.5 0 0 1-.35-.15l-1.71-1.7A.5.5 0 0 0 7.09 4H4.5C3.67 4 3 4.67 3 5.5m1.28 10.48.22.02h9.4a2 2 0 0 0 1.73-1l2.17-3.75A1.5 1.5 0 0 0 16.5 9H7.1a2 2 0 0 0-1.73 1L3.2 13.75a1.5 1.5 0 0 0 1.08 2.23M2 14.46V5.5A2.5 2.5 0 0 1 4.5 3h2.59c.4 0 .78.16 1.06.44L9.7 5h3.79A2.5 2.5 0 0 1 16 7.5V8h.5a2.5 2.5 0 0 1 2.16 3.75L16.5 15.5a3 3 0 0 1-2.6 1.5H4.5a2.5 2.5 0 0 1-1.62-.6A2.5 2.5 0 0 1 2 14.46\"/></svg>",
        "acoplar": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 4c-.83 0-1.5.67-1.5 1.5v2C1.5 8.33 2.17 9 3 9h2c.83 0 1.5-.67 1.5-1.5v-2C6.5 4.67 5.83 4 5 4zm-.5 1.5c0-.28.22-.5.5-.5h2c.28 0 .5.22.5.5v2A.5.5 0 0 1 5 8H3a.5.5 0 0 1-.5-.5zM3 10c-.83 0-1.5.67-1.5 1.5v2c0 .83.67 1.5 1.5 1.5h2c.83 0 1.5-.67 1.5-1.5v-2c0-.83-.67-1.5-1.5-1.5zm-.5 1.5c0-.28.22-.5.5-.5h2c.28 0 .5.22.5.5v2a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5zm5-6C7.5 4.67 8.17 4 9 4h2c.83 0 1.5.67 1.5 1.5v2c0 .83-.67 1.5-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5zM9 5a.5.5 0 0 0-.5.5v2c0 .28.22.5.5.5h2a.5.5 0 0 0 .5-.5v-2A.5.5 0 0 0 11 5zm0 5c-.83 0-1.5.67-1.5 1.5v2c0 .83.67 1.5 1.5 1.5h2c.83 0 1.5-.67 1.5-1.5v-2c0-.83-.67-1.5-1.5-1.5zm-.5 1.5c0-.28.22-.5.5-.5h2c.28 0 .5.22.5.5v2a.5.5 0 0 1-.5.5H9a.5.5 0 0 1-.5-.5zm5-6c0-.83.67-1.5 1.5-1.5h2c.83 0 1.5.67 1.5 1.5v2c0 .83-.67 1.5-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5zM15 5a.5.5 0 0 0-.5.5v2c0 .28.22.5.5.5h2a.5.5 0 0 0 .5-.5v-2A.5.5 0 0 0 17 5zm0 5c-.83 0-1.5.67-1.5 1.5v2c0 .83.67 1.5 1.5 1.5h2c.83 0 1.5-.67 1.5-1.5v-2c0-.83-.67-1.5-1.5-1.5zm-.5 1.5c0-.28.22-.5.5-.5h2c.28 0 .5.22.5.5v2a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5z\"/></svg>",
        "actualizar": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 10a6 6 0 0 1 10.47-4H12.5a.5.5 0 0 0 0 1h3a.5.5 0 0 0 .5-.5v-3a.5.5 0 0 0-1 0v1.6a7 7 0 1 0 1.98 4.36.5.5 0 1 0-1 .08L16 10a6 6 0 0 1-12 0\"/></svg>",
        "advertencia": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.37 3.56a3 3 0 0 1 5.26 0l5.5 10A3 3 0 0 1 15.5 18h-11a3 3 0 0 1-2.63-4.44zm4.38.48a2 2 0 0 0-3.5 0l-5.5 10A2 2 0 0 0 4.5 17h11a2 2 0 0 0 1.75-2.96zM10 12.75a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m0-6.25c.28 0 .5.22.5.5v4a.5.5 0 0 1-1 0V7c0-.28.22-.5.5-.5\"/></svg>",
        "agregar": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2.5c.28 0 .5.22.5.5v6.5H17a.5.5 0 0 1 0 1h-6.5V17a.5.5 0 0 1-1 0v-6.5H3a.5.5 0 0 1 0-1h6.5V3c0-.28.22-.5.5-.5\"/></svg>",
        "agrupar": "<svg viewBox=\"0 0 20 20\"><path d=\"M7 4.5q0 .26-.05.5H10a1 1 0 0 1 1 1v2h-1a2 2 0 0 0-2 2v1H6a1 1 0 0 1-1-1V6.95a3 3 0 0 1-1 0V10c0 1.1.9 2 2 2h2v2c0 1.1.9 2 2 2h3.05a3 3 0 0 1 0-1H10a1 1 0 0 1-1-1v-2h1a2 2 0 0 0 2-2V9h2a1 1 0 0 1 1 1v3.05a3 3 0 0 1 1 0V10a2 2 0 0 0-2-2h-2V6a2 2 0 0 0-2-2H6.95q.05.24.05.5M11 9v1a1 1 0 0 1-1 1H9v-1a1 1 0 0 1 1-1zM6 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m11 11a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m0-11a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m-11 11a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0\"/></svg>",
        "alin-centro": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m-2 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5M6.5 14a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1z\"/></svg>",
        "alin-der": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m-4 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5M9.5 14a.5.5 0 0 0 0 1h8a.5.5 0 0 0 0-1z\"/></svg>",
        "alin-izq": "<svg viewBox=\"0 0 20 20\"><path d=\"M2 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m0 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m.5 4.5a.5.5 0 0 0 0 1h9a.5.5 0 0 0 0-1z\"/></svg>",
        "alin-just": "<svg viewBox=\"0 0 20 20\"><path d=\"M2 4.5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m0 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m.5 4.5a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1z\"/></svg>",
        "aplicaciones": "<svg viewBox=\"0 0 20 20\"><path d=\"M2 3.5C2 2.67 2.67 2 3.5 2h1C5.33 2 6 2.67 6 3.5v1C6 5.33 5.33 6 4.5 6h-1A1.5 1.5 0 0 1 2 4.5zM3.5 3a.5.5 0 0 0-.5.5v1c0 .28.22.5.5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zM2 9.5C2 8.67 2.67 8 3.5 8h1C5.33 8 6 8.67 6 9.5v1c0 .83-.67 1.5-1.5 1.5h-1A1.5 1.5 0 0 1 2 10.5zM3.5 9a.5.5 0 0 0-.5.5v1c0 .28.22.5.5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zM2 15.5c0-.83.67-1.5 1.5-1.5h1c.83 0 1.5.67 1.5 1.5v1c0 .83-.67 1.5-1.5 1.5h-1A1.5 1.5 0 0 1 2 16.5zm1.5-.5a.5.5 0 0 0-.5.5v1c0 .28.22.5.5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5zM8 4.5c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0 6c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0 6c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5\"/></svg>",
        "archivo-nuevo": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 2a2 2 0 0 0-2 2v5.2q.49-.13 1-.18V4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1h-3.6q-.27.54-.66 1H14a2 2 0 0 0 2-2V7.41c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zm8.8 5h-3.3a.5.5 0 0 1-.5-.5V3.2zM10 14.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0m-4-2a.5.5 0 0 0-1 0V14H3.5a.5.5 0 0 0 0 1H5v1.5a.5.5 0 0 0 1 0V15h1.5a.5.5 0 0 0 0-1H6z\"/></svg>",
        "atras": "<svg viewBox=\"0 0 20 20\"><path d=\"M9.16 16.87a.5.5 0 1 0 .67-.74L3.67 10.5H17.5a.5.5 0 0 0 0-1H3.67l6.16-5.63a.5.5 0 0 0-.67-.74L2.24 9.44a.75.75 0 0 0 0 1.11z\"/></svg>",
        "ayuda": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 1a7 7 0 1 0 0 14 7 7 0 0 0 0-14m0 10.5a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m0-8a2.5 2.5 0 0 1 1.65 4.38l-.15.12-.22.17-.09.07-.16.15c-.33.36-.53.85-.53 1.61a.5.5 0 0 1-1 0 3.2 3.2 0 0 1 1.16-2.62l.25-.19.12-.1A1.5 1.5 0 0 0 10 6.5c-.83 0-1.5.67-1.5 1.5a.5.5 0 0 1-1 0A2.5 2.5 0 0 1 10 5.5\"/></svg>",
        "balanza": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 3a2 2 0 0 0-2 2v10a2 2 0 1 0 4 0V5a2 2 0 0 0-2-2M4 5a1 1 0 0 1 2 0v10a1 1 0 1 1-2 0zm4 3a2 2 0 1 1 4 0v7a2 2 0 1 1-4 0zm2-1a1 1 0 0 0-1 1v7a1 1 0 1 0 2 0V8a1 1 0 0 0-1-1m3 4a2 2 0 1 1 4 0v4a2 2 0 1 1-4 0zm2-1a1 1 0 0 0-1 1v4a1 1 0 1 0 2 0v-4a1 1 0 0 0-1-1\"/></svg>",
        "banco": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 5.87a.83.83 0 1 0 0-1.66.83.83 0 0 0 0 1.66m6 7.47V8h.1a.92.92 0 0 0 .52-1.67l-5.85-4.15a1.3 1.3 0 0 0-1.54 0L3.38 6.33A.92.92 0 0 0 3.9 8H4v5.34c-.6.38-1 1.06-1 1.83v1.33c0 .28.22.5.5.5h13a.5.5 0 0 0 .5-.5v-1.33c0-.77-.4-1.45-1-1.83M9.8 3a.3.3 0 0 1 .4 0l5.63 4H4.17zM15 8v5h-2V8zM5 13V8h2v5H5m.17 1h9.66c.65 0 1.17.52 1.17 1.17V16H4v-.83c0-.65.52-1.17 1.17-1.17m4.33-1H8V8h1.5zm1 0V8H12v5z\"/></svg>",
        "base-datos": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 5c0-1 .88-1.76 1.9-2.22C6.98 2.28 8.43 2 10 2s3.02.29 4.1.78C15.12 3.24 16 3.99 16 5v10c0 1-.88 1.76-1.9 2.22-1.08.5-2.53.78-4.1.78s-3.02-.29-4.1-.78C4.88 16.76 4 16.01 4 15zm1 0c0 .37.36.88 1.32 1.31.91.42 2.22.69 3.68.69s2.77-.27 3.68-.69C14.64 5.88 15 5.37 15 5s-.36-.88-1.32-1.31A9 9 0 0 0 10 3c-1.46 0-2.77.27-3.68.69C5.36 4.12 5 4.63 5 5m10 1.7q-.41.3-.9.52c-1.08.5-2.53.78-4.1.78s-3.02-.29-4.1-.78A5 5 0 0 1 5 6.7V15c0 .37.36.88 1.32 1.31.91.42 2.22.69 3.68.69s2.77-.27 3.68-.69c.96-.43 1.32-.94 1.32-1.31z\"/></svg>",
        "bordes": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm3-2a2 2 0 0 0-2 2v3.5h5.5V4zm4.5 0v5.5H16V6a2 2 0 0 0-2-2zm5.5 6.5h-5.5V16H14a2 2 0 0 0 2-2zM9.5 16v-5.5H4V14c0 1.1.9 2 2 2z\"/></svg>",
        "buscar": "<svg viewBox=\"0 0 20 20\"><path d=\"M13.73 14.44a6.5 6.5 0 1 1 .7-.7l3.42 3.4a.5.5 0 0 1-.63.77l-.07-.06zm-.71-.71A5.5 5.5 0 0 0 15 9.5a5.5 5.5 0 1 0-1.98 4.23\"/></svg>",
        "calculadora": "<svg viewBox=\"0 0 20 20\"><path d=\"M8 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0m0 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0m5-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2m1 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-4-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2m1 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0M7.5 4C6.67 4 6 4.67 6 5.5v1C6 7.33 6.67 8 7.5 8h5c.83 0 1.5-.67 1.5-1.5v-1c0-.83-.67-1.5-1.5-1.5zM7 5.5c0-.28.22-.5.5-.5h5c.28 0 .5.22.5.5v1a.5.5 0 0 1-.5.5h-5a.5.5 0 0 1-.5-.5zm9 10a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 15.5v-11A2.5 2.5 0 0 1 6.5 2h7A2.5 2.5 0 0 1 16 4.5zm-1-11c0-.83-.67-1.5-1.5-1.5h-7C5.67 3 5 3.67 5 4.5v11c0 .83.67 1.5 1.5 1.5h7c.83 0 1.5-.67 1.5-1.5z\"/></svg>",
        "calendario": "<svg viewBox=\"0 0 20 20\"><path d=\"M7 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2m1 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m2-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2m1 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m2-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2m4-5.5A2.5 2.5 0 0 0 14.5 3h-9A2.5 2.5 0 0 0 3 5.5v9A2.5 2.5 0 0 0 5.5 17h9a2.5 2.5 0 0 0 2.5-2.5zM4 7h12v7.5c0 .83-.67 1.5-1.5 1.5h-9A1.5 1.5 0 0 1 4 14.5zm1.5-3h9c.83 0 1.5.67 1.5 1.5V6H4v-.5C4 4.67 4.67 4 5.5 4\"/></svg>",
        "cancelar-cfdi": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 2a2 2 0 0 0-2 2v5.2q.49-.13 1-.18V4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1h-3.6q-.27.54-.66 1H14a2 2 0 0 0 2-2V7.41c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zm8.8 5h-3.3a.5.5 0 0 1-.5-.5V3.2zM8.67 17.68a4.5 4.5 0 1 0-6.36-6.36 4.5 4.5 0 0 0 6.36 6.36m-4.95-4.95c.2-.2.51-.2.7 0L5.5 13.8l1.06-1.06a.5.5 0 1 1 .7.7L6.22 14.5l1.06 1.06a.5.5 0 1 1-.71.7L5.5 15.22l-1.06 1.06a.5.5 0 1 1-.7-.71l1.05-1.06-1.06-1.06a.5.5 0 0 1 0-.7\"/></svg>",
        "candado": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 1a4 4 0 0 1 4 4v2.05a2.5 2.5 0 0 1 2 2.45v6a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 15.5v-6c0-1.2.86-2.22 2-2.45V5a4 4 0 0 1 4-4M6.5 8C5.67 8 5 8.67 5 9.5v6c0 .83.67 1.5 1.5 1.5h7c.83 0 1.5-.67 1.5-1.5v-6c0-.83-.67-1.5-1.5-1.5zm3.5 3.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2M10 2a3 3 0 0 0-3 3v2h6V5a3 3 0 0 0-3-3\"/></svg>",
        "carpeta-abrir": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 5.5v6.6l1.5-2.6A3 3 0 0 1 7.1 8H15v-.5c0-.83-.67-1.5-1.5-1.5h-4a.5.5 0 0 1-.35-.15l-1.71-1.7A.5.5 0 0 0 7.09 4H4.5C3.67 4 3 4.67 3 5.5m1.28 10.48.22.02h9.4a2 2 0 0 0 1.73-1l2.17-3.75A1.5 1.5 0 0 0 16.5 9H7.1a2 2 0 0 0-1.73 1L3.2 13.75a1.5 1.5 0 0 0 1.08 2.23M2 14.46V5.5A2.5 2.5 0 0 1 4.5 3h2.59c.4 0 .78.16 1.06.44L9.7 5h3.79A2.5 2.5 0 0 1 16 7.5V8h.5a2.5 2.5 0 0 1 2.16 3.75L16.5 15.5a3 3 0 0 1-2.6 1.5H4.5a2.5 2.5 0 0 1-1.62-.6A2.5 2.5 0 0 1 2 14.46\"/></svg>",
        "carpeta": "<svg viewBox=\"0 0 20 20\"><path d=\"M4.5 3A2.5 2.5 0 0 0 2 5.5v9A2.5 2.5 0 0 0 4.5 17h11a2.5 2.5 0 0 0 2.5-2.5v-7A2.5 2.5 0 0 0 15.5 5H9.7L8.23 3.51A1.8 1.8 0 0 0 6.98 3zM3 5.5C3 4.67 3.67 4 4.5 4h2.48q.32 0 .53.22L8.8 5.5 7.44 6.85a.5.5 0 0 1-.35.15H3zM3 8h4.09c.4 0 .78-.16 1.06-.44L9.7 6h5.79c.83 0 1.5.67 1.5 1.5v7c0 .83-.67 1.5-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5z\"/></svg>",
        "cerrar": "<svg viewBox=\"0 0 20 20\"><path d=\"m4.09 4.22.06-.07a.5.5 0 0 1 .63-.06l.07.06L10 9.29l5.15-5.14a.5.5 0 0 1 .63-.06l.07.06c.18.17.2.44.06.63l-.06.07L10.71 10l5.14 5.15c.18.17.2.44.06.63l-.06.07a.5.5 0 0 1-.63.06l-.07-.06L10 10.71l-5.15 5.14a.5.5 0 0 1-.63.06l-.07-.06a.5.5 0 0 1-.06-.63l.06-.07L9.29 10 4.15 4.85a.5.5 0 0 1-.06-.63l.06-.07z\"/></svg>",
        "check": "<svg viewBox=\"0 0 20 20\"><path d=\"M3.37 10.17a.5.5 0 0 0-.74.66l4 4.5c.19.22.52.23.72.02l10.5-10.5a.5.5 0 0 0-.7-.7L7.02 14.27z\"/></svg>",
        "chev-abajo": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.85 7.65c.2.2.2.5 0 .7l-5.46 5.49a.55.55 0 0 1-.78 0L4.15 8.35a.5.5 0 1 1 .7-.7L10 12.8l5.15-5.16c.2-.2.5-.2.7 0\"/></svg>",
        "chev-arriba": "<svg viewBox=\"0 0 20 20\"><path d=\"M4.15 12.35a.5.5 0 0 1 0-.7L9.6 6.16a.55.55 0 0 1 .78 0l5.47 5.49a.5.5 0 0 1-.71.7L10 7.2l-5.15 5.16a.5.5 0 0 1-.7 0\"/></svg>",
        "chev-der": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.65 4.15c.2-.2.5-.2.7 0l5.49 5.46c.21.22.21.57 0 .78l-5.49 5.47a.5.5 0 0 1-.7-.71L12.8 10 7.65 4.85a.5.5 0 0 1 0-.7\"/></svg>",
        "chev-doble-abajo": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.15 9.65a.5.5 0 1 1 .7.7l-5.5 5.5a.5.5 0 0 1-.7 0l-5.5-5.5a.5.5 0 1 1 .7-.7L10 14.79zm0-5a.5.5 0 1 1 .7.7l-5.5 5.5a.5.5 0 0 1-.7 0l-5.5-5.5a.5.5 0 1 1 .7-.7L10 9.79z\"/></svg>",
        "chev-izq": "<svg viewBox=\"0 0 20 20\"><path d=\"M12.35 15.85a.5.5 0 0 1-.7 0L6.16 10.4a.55.55 0 0 1 0-.78l5.49-5.46a.5.5 0 1 1 .7.7L7.2 10l5.16 5.15c.2.2.2.5 0 .7\"/></svg>",
        "chispa": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.4 12.8a1.04 1.04 0 0 0 1.59-.51l.45-1.37a2.3 2.3 0 0 1 1.47-1.48l1.4-.45A1.04 1.04 0 0 0 12.25 7l-1.37-.45A2.3 2.3 0 0 1 9.4 5.08L8.95 3.7a1 1 0 0 0-.82-.68 1.04 1.04 0 0 0-1.15.7l-.46 1.4a2.3 2.3 0 0 1-1.44 1.45L3.7 7a1.04 1.04 0 0 0 .02 1.97l1.37.45a2.3 2.3 0 0 1 1.48 1.48l.46 1.4q.1.3.38.5m.08-7.4.53-1.38.44 1.37a3.3 3.3 0 0 0 2.12 2.12l1.4.53-1.38.45a3.3 3.3 0 0 0-2.11 2.11l-.53 1.38-.45-1.38a3.3 3.3 0 0 0-2.1-2.12L4 7.96 5.4 7.5a3.4 3.4 0 0 0 2.08-2.12m6.06 11.45a.8.8 0 0 0 1.22-.4l.25-.76a1.1 1.1 0 0 1 .68-.68l.77-.25a.8.8 0 0 0-.02-1.52l-.77-.25a1.1 1.1 0 0 1-.68-.68l-.25-.77a.8.8 0 0 0-1.52.01l-.24.76a1.1 1.1 0 0 1-.67.68l-.77.25a.8.8 0 0 0 0 1.52l.77.25a1.1 1.1 0 0 1 .68.68l.25.77q.09.25.3.4m-.92-2.8-.18-.05.19-.06a2.1 2.1 0 0 0 1.3-1.32l.06-.18.05.18a2 2 0 0 0 1.32 1.32l.2.06-.18.06a2 2 0 0 0-1.32 1.32l-.06.18-.06-.18a2 2 0 0 0-1.32-1.32\"/></svg>",
        "cinta": "<svg viewBox=\"0 0 20 20\"><path d=\"M16 8c0 1.78-.77 3.37-2 4.47v5.03a.5.5 0 0 1-.75.43L10 16.08l-3.25 1.85A.5.5 0 0 1 6 17.5v-5.03A5.98 5.98 0 0 1 10 2a6 6 0 0 1 6 6m-6 6c-1.1 0-2.12-.3-3-.8v3.44l2.75-1.57a.5.5 0 0 1 .5 0L13 16.64V13.2c-.88.5-1.9.8-3 .8m0-1a5 5 0 1 0 0-10 5 5 0 0 0 0 10\"/></svg>",
        "codigo-barras": "<svg viewBox=\"0 0 20 20\"><path d=\"M2 5.5A2.5 2.5 0 0 1 4.5 3h1a.5.5 0 0 1 0 1h-1C3.67 4 3 4.67 3 5.5v1a.5.5 0 0 1-1 0zm12-2c0-.28.22-.5.5-.5h1A2.5 2.5 0 0 1 18 5.5v1a.5.5 0 0 1-1 0v-1c0-.83-.67-1.5-1.5-1.5h-1a.5.5 0 0 1-.5-.5M2.5 13c.28 0 .5.22.5.5v1c0 .83.67 1.5 1.5 1.5h1a.5.5 0 0 1 0 1h-1A2.5 2.5 0 0 1 2 14.5v-1c0-.28.22-.5.5-.5m15 0c.28 0 .5.22.5.5v1a2.5 2.5 0 0 1-2.5 2.5h-1a.5.5 0 0 1 0-1h1c.83 0 1.5-.67 1.5-1.5v-1c0-.28.22-.5.5-.5m-12-7c.28 0 .5.22.5.5v7a.5.5 0 0 1-1 0v-7c0-.28.22-.5.5-.5m3.5.5a.5.5 0 0 0-1 0v7a.5.5 0 0 0 1 0zm2.5-.5c.28 0 .5.22.5.5v7a.5.5 0 0 1-1 0v-7c0-.28.22-.5.5-.5m3.5.5a.5.5 0 0 0-1 0v7a.5.5 0 0 0 1 0z\"/></svg>",
        "color-fondo": "<svg viewBox=\"0 0 20 20\"><path d=\"M9 2.5a.5.5 0 0 0-1 0V4q-.31.1-.56.35L2.35 9.44a1.5 1.5 0 0 0 0 2.12L6.7 15.9a1.5 1.5 0 0 0 2.12 0l5.09-5.09a1.5 1.5 0 0 0 0-2.12L9.56 4.35A2 2 0 0 0 9 4zM8 5.2v1.3a.5.5 0 0 0 1 0V5.2l4.19 4.2a.5.5 0 0 1 .08.6H3.2zm-.6 9.99L3.2 11h9.1l-4.2 4.19a.5.5 0 0 1-.7 0m8.62-3.8a.6.6 0 0 0-1.04 0l-1.65 2.83a2.51 2.51 0 1 0 4.34 0zm-1.82 3.34 1.3-2.24 1.3 2.24a1.51 1.51 0 1 1-2.6 0\"/></svg>",
        "color-texto": "<svg viewBox=\"0 0 20 20\"><path d=\"M10.46 2.31a.5.5 0 0 0-.92 0l-3 7.5a.5.5 0 1 0 .92.38L8.54 7.5h2.92l1.08 2.69a.5.5 0 1 0 .92-.38zM10 3.85l1.06 2.65H8.94zM4.5 12c-.83 0-1.5.67-1.5 1.5v3c0 .83.67 1.5 1.5 1.5h11c.83 0 1.5-.67 1.5-1.5v-3c0-.83-.67-1.5-1.5-1.5zM4 13.5c0-.28.22-.5.5-.5h11c.28 0 .5.22.5.5v3a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5z\"/></svg>",
        "columna-insertar": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 3.5a.5.5 0 0 0-1 0v13a.5.5 0 0 0 1 0zm13 0a.5.5 0 0 0-1 0v13a.5.5 0 0 0 1 0zM9 3a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-1 9V8h4v4zm4-7v2H8V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1m-4 8h4v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z\"/></svg>",
        "columnas": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 17a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2zm-1-2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1zm7 2a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2zm-1-2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1zm7 2a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2zm-1-2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-1a1 1 0 0 0-1 1z\"/></svg>",
        "compartir": "<svg viewBox=\"0 0 20 20\"><path d=\"M9.5 3a.5.5 0 0 1 0 1H6a2 2 0 0 0-2 2v8c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2v-1.5a.5.5 0 0 1 1 0V14a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm3.8-.96a.5.5 0 0 1 .53.09l5 4.5a.5.5 0 0 1 0 .74l-5 4.5a.5.5 0 0 1-.83-.37V9.34c-1.4.13-2.67.78-3.7 1.6a10 10 0 0 0-2.2 2.5l-.15.28A.5.5 0 0 1 6 13.5c0-2.05.38-4.28 1.52-6.02A6.6 6.6 0 0 1 13 4.5V2.43a.5.5 0 0 1 .3-.39M14 5a.5.5 0 0 1-.5.5c-2.59 0-4.18 1.05-5.14 2.52a9 9 0 0 0-1.25 3.69 11 11 0 0 1 1.56-1.54 7.8 7.8 0 0 1 4.83-1.85c.28 0 .5.22.5.5v1.56L17.75 7 14 3.62z\"/></svg>",
        "configuracion": "<svg viewBox=\"0 0 20 20\"><path d=\"M1.91 7.38A8.5 8.5 0 0 1 3.7 4.3a.5.5 0 0 1 .54-.13l1.92.68a1 1 0 0 0 1.32-.76l.36-2a.5.5 0 0 1 .4-.4 9 9 0 0 1 3.55 0q.32.08.38.4l.37 2a1 1 0 0 0 1.32.76l1.92-.68a.5.5 0 0 1 .54.13 8.5 8.5 0 0 1 1.78 3.08q.08.31-.15.54l-1.56 1.32a1 1 0 0 0 0 1.52l1.56 1.32a.5.5 0 0 1 .15.54 8.5 8.5 0 0 1-1.78 3.08.5.5 0 0 1-.54.13l-1.92-.68a1 1 0 0 0-1.32.76l-.37 2a.5.5 0 0 1-.38.4 8.5 8.5 0 0 1-3.56 0 .5.5 0 0 1-.39-.4l-.36-2a1 1 0 0 0-1.32-.76l-1.92.68a.5.5 0 0 1-.54-.13 8.5 8.5 0 0 1-1.78-3.08.5.5 0 0 1 .15-.54l1.56-1.32a1 1 0 0 0 0-1.52L2.06 7.92a.5.5 0 0 1-.15-.54m1.06 0 1.3 1.1a2 2 0 0 1 0 3.04l-1.3 1.1q.45 1.19 1.25 2.16l1.6-.58a2 2 0 0 1 2.63 1.53l.3 1.67a8 8 0 0 0 2.5 0l.3-1.67a2 2 0 0 1 2.64-1.53l1.6.58a8 8 0 0 0 1.24-2.16l-1.3-1.1a2 2 0 0 1 0-3.04l1.3-1.1a8 8 0 0 0-1.25-2.16l-1.6.58a2 2 0 0 1-2.63-1.53l-.3-1.67a8 8 0 0 0-2.5 0l-.3 1.67A2 2 0 0 1 5.81 5.8l-1.6-.58a8 8 0 0 0-1.24 2.16M7.5 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0m1 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0\"/></svg>",
        "copiar": "<svg viewBox=\"0 0 20 20\"><path d=\"M7 7H5a2 2 0 0 0-2 2v6c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2h1a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h2zm8-5a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zm-4 1a2 2 0 0 0-2 2v6c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z\"/></svg>",
        "correo": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.5 4A2.5 2.5 0 0 1 18 6.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 2 14.5v-8A2.5 2.5 0 0 1 4.5 4zM17 7.96l-6.75 3.97a.5.5 0 0 1-.42.04l-.08-.04L3 7.96v6.54c0 .83.67 1.5 1.5 1.5h11c.83 0 1.5-.67 1.5-1.5zM15.5 5h-11C3.67 5 3 5.67 3 6.5v.3l7 4.12 7-4.12v-.3c0-.83-.67-1.5-1.5-1.5\"/></svg>",
        "cortar": "<svg viewBox=\"0 0 20 20\"><path d=\"M5.92 2.23a.5.5 0 0 0-.84.54L9.4 9.43l-1.92 2.96a3 3 0 1 0 .78.64L10 10.35l1.74 2.68a3 3 0 1 0 .78-.64zM14 17a2 2 0 1 1 0-4 2 2 0 0 1 0 4M4 15a2 2 0 1 1 4 0 2 2 0 0 1-4 0m7.2-6.49-.6-.92 3.48-5.36a.5.5 0 0 1 .84.54z\"/></svg>",
        "csv": "<svg viewBox=\"0 0 20 20\"><path d=\"M6.5 10a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1zm0 2a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1zm0 2a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1zM4 4c0-1.1.9-2 2-2h4.59q.62.01 1.06.44l3.91 3.91c.28.28.44.67.44 1.06V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8h-3.5A1.5 1.5 0 0 1 10 6.5V3zm5.5 4h3.3L11 3.2v3.3c0 .28.22.5.5.5\"/></svg>",
        "cuadricula": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.5 11c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 2 16.5v-4c0-.83.67-1.5 1.5-1.5zm9 0c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4c0-.83.67-1.5 1.5-1.5zm-9 1h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m9 0h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m-9-10C8.33 2 9 2.67 9 3.5v4C9 8.33 8.33 9 7.5 9h-4A1.5 1.5 0 0 1 2 7.5v-4C2 2.67 2.67 2 3.5 2zm9 0c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 11 7.5v-4c0-.83.67-1.5 1.5-1.5zm-9 1h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5m9 0h-4a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5\"/></svg>",
        "cuenta": "<svg viewBox=\"0 0 20 20\"><path d=\"M7 7.5c0-.27.22-.5.5-.5h1.29l.22-1.1a.5.5 0 0 1 .98.2l-.18.9h.98l.22-1.1a.5.5 0 0 1 .98.2l-.18.9h.94a.5.5 0 0 1 0 1h-1.14l-.2 1h1.1a.5.5 0 1 1 0 1h-1.3L11 11.1a.5.5 0 0 1-.98-.2l.18-.9h-.98l-.22 1.1a.5.5 0 1 1-.98-.2l.18-.9h-.94a.5.5 0 0 1 0-1H8.4l.2-1H7.5a.5.5 0 0 1-.5-.5M10.4 9l.2-1H9.6l-.2 1zM6 2h8a2 2 0 0 1 2 2v11.5a.5.5 0 0 1-.5.5H5a1 1 0 0 0 1 1h9.5a.5.5 0 0 1 0 1H6a2 2 0 0 1-2-2V4c0-1.1.9-2 2-2M5 15h10V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1z\"/></svg>",
        "cursiva": "<svg viewBox=\"0 0 20 20\"><path d=\"M16 3a.5.5 0 0 1 0 1h-3.16L8.23 16h3.27a.5.5 0 0 1 0 1H4a.5.5 0 0 1 0-1h3.16l4.61-12H8.5a.5.5 0 0 1 0-1z\"/></svg>",
        "desagrupar": "<svg viewBox=\"0 0 20 20\"><path d=\"M7 4.5q0 .26-.05.5H10a1 1 0 0 1 1 1v2h-1a2 2 0 0 0-2 2v1H6a1 1 0 0 1-1-1V6.95a3 3 0 0 1-1 0V10c0 1.1.9 2 2 2h2v2a2 2 0 0 0 1.16 1.81A6 6 0 0 1 9 14v-4a1 1 0 0 1 1-1h4l.15.01a6 6 0 0 1 1.66.15A2 2 0 0 0 14 8h-2V6a2 2 0 0 0-2-2H6.95q.05.24.05.5m-1 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m11 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m-11 11a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m13-1a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0m-2.65-1.15a.5.5 0 0 0-.7-.7l-1.15 1.14-1.15-1.14a.5.5 0 0 0-.7.7l1.14 1.15-1.14 1.15a.5.5 0 0 0 .7.7l1.15-1.14 1.15 1.14a.5.5 0 0 0 .7-.7l-1.14-1.15z\"/></svg>",
        "descargar": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.5 17a.5.5 0 0 1 .09 1H4.5a.5.5 0 0 1-.09-1H15.5M10 2a.5.5 0 0 1 .5.41V14.3l3.64-3.65a.5.5 0 0 1 .64-.06l.07.06c.17.17.2.44.06.63l-.06.07-4.5 4.5a.5.5 0 0 1-.25.14L10 16a.5.5 0 0 1-.4-.2l-4.46-4.45a.5.5 0 0 1 .64-.76l.07.06 3.65 3.64V2.5c0-.27.22-.5.5-.5\"/></svg>",
        "deshacer": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 2.5a.5.5 0 0 0-1 0v4.9c0 .33.27.6.6.6h4.9a.5.5 0 0 0 0-1H5.9l3.48-3.02a4 4 0 0 1 5.25 6.04l-8.17 7.1a.5.5 0 0 0 .65.76l8.17-7.1a5 5 0 0 0-6.56-7.55L5 6.46z\"/></svg>",
        "dinero": "<svg viewBox=\"0 0 20 20\"><path d=\"M7 9a2 2 0 1 1 4 0 2 2 0 0 1-4 0m2-1a1 1 0 1 0 0 2 1 1 0 0 0 0-2M3.5 4C2.67 4 2 4.67 2 5.5v7c0 .83.67 1.5 1.5 1.5h11c.83 0 1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zM3 5.5c0-.28.22-.5.5-.5H5v1a1 1 0 0 1-1 1H3zM3 8h1a2 2 0 0 0 2-2V5h6v1c0 1.1.9 2 2 2h1v2h-1a2 2 0 0 0-2 2v1H6v-1a2 2 0 0 0-2-2H3zm10-3h1.5c.28 0 .5.22.5.5V7h-1a1 1 0 0 1-1-1zm2 6v1.5a.5.5 0 0 1-.5.5H13v-1a1 1 0 0 1 1-1zM5 13H3.5a.5.5 0 0 1-.5-.5V11h1a1 1 0 0 1 1 1zm12-.5a2.5 2.5 0 0 1-2.5 2.5H4.09c.2.58.76 1 1.41 1h9a3.5 3.5 0 0 0 3.5-3.5v-5c0-.65-.42-1.2-1-1.41z\"/></svg>",
        "documento": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 2a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V7.41c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zM5 4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zm9.8 3h-3.3a.5.5 0 0 1-.5-.5V3.2z\"/></svg>",
        "documentos": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 4c0-1.1.9-2 2-2h3.59c.4 0 .78.16 1.06.44l3.91 3.91c.28.28.44.67.44 1.06V14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V8h-3.5A1.5 1.5 0 0 1 9 6.5V3zm4 .2v3.3c0 .28.22.5.5.5h3.3zM17 9a1 1 0 0 0-1-1v6a3 3 0 0 1-3 3H6a1 1 0 0 0 1 1h6.06A3.94 3.94 0 0 0 17 14.06z\"/></svg>",
        "editar": "<svg viewBox=\"0 0 20 20\"><path d=\"M17.18 2.93a2.97 2.97 0 0 0-4.26-.06l-9.37 9.38q-.5.5-.66 1.2l-.88 3.94a.5.5 0 0 0 .6.6l3.93-.87c.46-.1.9-.34 1.23-.68l9.36-9.36a2.97 2.97 0 0 0 .05-4.15m-3.55.65a1.97 1.97 0 1 1 2.8 2.8l-.68.66-2.8-2.79zm-1.38 1.38 2.8 2.8-7.99 7.97q-.31.31-.74.41l-3.16.7.7-3.18q.1-.41.4-.7z\"/></svg>",
        "eliminar": "<svg viewBox=\"0 0 20 20\"><path d=\"M8.5 4h3a1.5 1.5 0 0 0-3 0m-1 0a2.5 2.5 0 0 1 5 0h5a.5.5 0 0 1 0 1h-1.05l-1.2 10.34A3 3 0 0 1 12.27 18H7.73a3 3 0 0 1-2.98-2.66L3.55 5H2.5a.5.5 0 0 1 0-1zM5.74 15.23A2 2 0 0 0 7.73 17h4.54a2 2 0 0 0 1.99-1.77L15.44 5H4.56zM8.5 7.5c.28 0 .5.22.5.5v6a.5.5 0 0 1-1 0V8c0-.28.22-.5.5-.5M12 8a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z\"/></svg>",
        "empleado": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8M7 6a3 3 0 1 1 6 0 3 3 0 0 1-6 0m-2 5a2 2 0 0 0-2 2c0 1.7.83 2.97 2.13 3.8A9 9 0 0 0 10 18c1.85 0 3.58-.39 4.87-1.2A4.4 4.4 0 0 0 17 13a2 2 0 0 0-2-2zm-1 2a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1c0 1.3-.62 2.28-1.67 2.95A8 8 0 0 1 10 17a8 8 0 0 1-4.33-1.05A3.4 3.4 0 0 1 4 13\"/></svg>",
        "empleados": "<svg viewBox=\"0 0 20 20\"><path d=\"M4.5 6.75a2.25 2.25 0 1 1 4.5 0 2.25 2.25 0 0 1-4.5 0M6.75 3.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5m5.69 11.65q.79.33 2.06.35c1.88 0 2.92-.67 3.47-1.43a3 3 0 0 0 .53-1.5v-.07c0-.83-.67-1.5-1.5-1.5h-4.63q.36.44.53 1H17c.28 0 .5.22.5.5v.1l-.04.22q-.05.29-.3.66c-.33.46-1.04 1.02-2.66 1.02q-1.08-.01-1.69-.28-.12.43-.37.93M1.5 13c0-1.1.9-2 2-2H10a2 2 0 0 1 2 2v.08l-.01.18q-.01.17-.08.45c-.08.37-.25.86-.6 1.36-.7 1.01-2.05 1.93-4.56 1.93s-3.87-.92-4.57-1.93a4 4 0 0 1-.68-1.99V13m1 .06v.1l.06.33c.07.27.2.64.45 1C3.49 15.2 4.5 16 6.75 16s3.26-.8 3.74-1.5a3 3 0 0 0 .5-1.42l.01-.02V13a1 1 0 0 0-1-1H3.5a1 1 0 0 0-1 1zM13 7.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0M14.5 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5\"/></svg>",
        "empresa": "<svg viewBox=\"0 0 20 20\"><path d=\"M6.75 6.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5m.75 2.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0m-.75 3.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5m3.75-6.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0M9.75 9.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5m.75 2.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0m2.25.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5M4.5 18a.5.5 0 0 1-.5-.5v-14C4 2.67 4.67 2 5.5 2h6c.83 0 1.5.67 1.5 1.5V8h1.5c.83 0 1.5.67 1.5 1.5v8a.5.5 0 0 1-.5.5zM5 3.5V17h2v-2.5c0-.28.22-.5.5-.5h5c.28 0 .5.22.5.5V17h2V9.5a.5.5 0 0 0-.5-.5h-2a.5.5 0 0 1-.5-.5v-5a.5.5 0 0 0-.5-.5h-6a.5.5 0 0 0-.5.5M12 15h-1.5v2H12zm-2.5 0H8v2h1.5z\"/></svg>",
        "enlace": "<svg viewBox=\"0 0 20 20\"><path d=\"M8 6a.5.5 0 0 1 .09 1H6a3 3 0 0 0-.2 6H8a.5.5 0 0 1 .09 1H6a4 4 0 0 1-.22-8H8m6 0a4 4 0 0 1 .22 8H12a.5.5 0 0 1-.09-1H14a3 3 0 0 0 .2-6H12a.5.5 0 0 1-.09-1H14M6 9.5h8a.5.5 0 0 1 .09 1H6a.5.5 0 0 1-.09-1zh8z\"/></svg>",
        "error": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 1a7 7 0 1 0 0 14 7 7 0 0 0 0-14m0 9.5a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5M10 6a.5.5 0 0 1 .5.41V11a.5.5 0 0 1-1 .09V6.5c0-.28.22-.5.5-.5\"/></svg>",
        "etiqueta": "<svg viewBox=\"0 0 20 20\"><path d=\"M14 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2m-2.87-5a2 2 0 0 0-1.43.58L3.02 9.25a2 2 0 0 0 0 2.83l4.95 4.95a2 2 0 0 0 2.83 0l6.63-6.63A2 2 0 0 0 18 8.98V4.03a2 2 0 0 0-1.99-2zm-.72 1.3a1 1 0 0 1 .71-.3l4.9.03a1 1 0 0 1 .99 1v4.95a1 1 0 0 1-.29.7l-6.63 6.64a1 1 0 0 1-1.41 0l-4.95-4.95a1 1 0 0 1 0-1.41z\"/></svg>",
        "excel": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 10.5C6 9.67 6.67 9 7.5 9h5c.83 0 1.5.67 1.5 1.5v4c0 .83-.67 1.5-1.5 1.5h-5A1.5 1.5 0 0 1 6 14.5zM8 15v-2H7v1.5c0 .28.22.5.5.5zm1-3h4v-1.5a.5.5 0 0 0-.5-.5H9zm0 3h3.5a.5.5 0 0 0 .5-.5V13H9zm-1.5-5a.5.5 0 0 0-.5.5V12h1v-2zM6 2a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V7.41c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zM5 4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zm9.8 3h-3.3a.5.5 0 0 1-.5-.5V3.2z\"/></svg>",
        "exito": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 1a7 7 0 1 0 0 14 7 7 0 0 0 0-14m3.36 4.65c.17.17.2.44.06.63l-.06.07-4 4a.5.5 0 0 1-.64.07l-.07-.06-2-2a.5.5 0 0 1 .63-.77l.07.06L9 11.3l3.65-3.65c.2-.2.51-.2.7 0\"/></svg>",
        "exportar": "<svg viewBox=\"0 0 20 20\"><path d=\"M2.5 4c.28 0 .5.22.5.5v11a.5.5 0 0 1-1 0v-11c0-.28.22-.5.5-.5M5 10c0-.28.22-.5.5-.5h10.8l-3.15-3.15a.5.5 0 0 1 .7-.7l4 4a.5.5 0 0 1 0 .7l-4 4a.5.5 0 0 1-.7-.7l3.14-3.15H5.5A.5.5 0 0 1 5 10\"/></svg>",
        "factura": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 5c0-1.1.9-2 2-2h7a2 2 0 0 1 2 2v7h3v2a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm11 8v3a2 2 0 0 0 2-2v-1zm-1 3V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9c0 1.1.9 2 2 2zM6 6.5c0-.28.22-.5.5-.5h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1-.5-.5m0 3c0-.28.22-.5.5-.5h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1-.5-.5m0 3c0-.28.22-.5.5-.5h2a.5.5 0 0 1 0 1h-2a.5.5 0 0 1-.5-.5\"/></svg>",
        "favorito": "<svg viewBox=\"0 0 20 20\"><path d=\"M9.1 2.9a1 1 0 0 1 1.8 0l1.93 3.91 4.31.63a1 1 0 0 1 .56 1.7l-3.12 3.05.73 4.3a1 1 0 0 1-1.45 1.05L10 15.51l-3.86 2.03a1 1 0 0 1-1.45-1.05l.74-4.3L2.3 9.14a1 1 0 0 1 .56-1.7l4.31-.63zm.9.44L8.07 7.25a1 1 0 0 1-.75.55L3 8.43l3.12 3.04a1 1 0 0 1 .3.89l-.75 4.3 3.87-2.03a1 1 0 0 1 .93 0l3.86 2.03-.74-4.3a1 1 0 0 1 .29-.89L17 8.43l-4.32-.63a1 1 0 0 1-.75-.55z\"/></svg>",
        "fila-eliminar": "<svg viewBox=\"0 0 20 20\"><path d=\"M16.5 2c.28 0 .5.22.5.5V4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V2.5a.5.5 0 0 1 1 0V4a1 1 0 0 0 1 1h2V2.5a.5.5 0 0 1 1 0V5h4V2.5a.5.5 0 0 1 1 0V5h2a1 1 0 0 0 1-1V2.5c0-.28.22-.5.5-.5m0 16a.5.5 0 0 0 .5-.5V16a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v1.5a.5.5 0 0 0 1 0V16a1 1 0 0 1 1-1h2v2.5a.5.5 0 0 0 1 0V15h4v2.5a.5.5 0 0 0 1 0V15h2a1 1 0 0 1 1 1v1.5c0 .28.22.5.5.5m1-7.5a.5.5 0 0 0 0-1h-4.89a5 5 0 0 1-.48.5l.14.13q.19.18.35.37zm-15-1h4.89l.34.35.14.14-.14.14q-.19.18-.35.37H2.5a.5.5 0 0 1 0-1m9.35 2.35a.5.5 0 0 0 0-.7L10.71 10l1.14-1.15a.5.5 0 0 0-.7-.7L10 9.29 8.85 8.15a.5.5 0 1 0-.7.7L9.29 10l-1.14 1.15a.5.5 0 0 0 .7.7L10 10.71l1.15 1.14c.2.2.5.2.7 0\"/></svg>",
        "fila-insertar": "<svg viewBox=\"0 0 20 20\"><path d=\"M3.5 16a.5.5 0 0 0 0 1h13a.5.5 0 0 0 0-1zm0-13a.5.5 0 0 0 0 1h13a.5.5 0 0 0 0-1zM3 11c0 1.1.9 2 2 2h10a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2zm9 1H8V8h4zM5 8h2v4H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1m8 4V8h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1z\"/></svg>",
        "filtrar": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.5 13h5a.5.5 0 0 1 .09 1H7.5a.5.5 0 0 1-.09-1zh5zm-2-4h9a.5.5 0 0 1 .09 1H5.5a.5.5 0 0 1-.09-1zh9zm-2-4h13a.5.5 0 0 1 .09 1H3.5a.5.5 0 0 1-.09-1zh13z\"/></svg>",
        "filtro-embudo": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.5 13h5a.5.5 0 0 1 .09 1H7.5a.5.5 0 0 1-.09-1zh5zm-2-4h9a.5.5 0 0 1 .09 1H5.5a.5.5 0 0 1-.09-1zh9zm-2-4h13a.5.5 0 0 1 .09 1H3.5a.5.5 0 0 1-.09-1zh13z\"/></svg>",
        "filtro-quitar": "<svg viewBox=\"0 0 20 20\"><path d=\"M12.5 15a.5.5 0 0 1 .09 1H7.5a.5.5 0 0 1-.09-1h5.09m2-4a.5.5 0 0 1 .09 1H5.5a.5.5 0 0 1-.09-1h9.09m0-10a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9M9.2 7q.16.52.4 1H3.5a.5.5 0 0 1-.09-1H9.2m7.15-3.35a.5.5 0 0 0-.7 0L14.5 4.79l-1.15-1.14a.5.5 0 1 0-.7.7l1.14 1.15-1.14 1.15a.5.5 0 1 0 .7.7l1.15-1.14 1.15 1.14a.5.5 0 1 0 .7-.7L15.21 5.5l1.14-1.15a.5.5 0 0 0 0-.7\"/></svg>",
        "flecha-abajo": "<svg viewBox=\"0 0 20 20\"><path d=\"M16.87 10.84a.5.5 0 1 0-.74-.68l-5.63 6.17V2.5a.5.5 0 0 0-1 0v13.83l-5.63-6.17a.5.5 0 0 0-.74.68l6.31 6.91a.75.75 0 0 0 1.11 0z\"/></svg>",
        "flecha-arriba": "<svg viewBox=\"0 0 20 20\"><path d=\"M3.13 9.16a.5.5 0 1 0 .74.68L9.5 3.67V17.5a.5.5 0 1 0 1 0V3.67l5.63 6.17a.5.5 0 0 0 .74-.68l-6.32-6.92a.75.75 0 0 0-1.1 0z\"/></svg>",
        "flecha-der": "<svg viewBox=\"0 0 20 20\"><path d=\"M10.84 3.13a.5.5 0 0 0-.68.74l6.17 5.63H2.5a.5.5 0 0 0 0 1h13.83l-6.17 5.63a.5.5 0 0 0 .68.74l6.91-6.32a.75.75 0 0 0 0-1.1z\"/></svg>",
        "flecha-izq": "<svg viewBox=\"0 0 20 20\"><path d=\"M9.16 16.87a.5.5 0 1 0 .67-.74L3.67 10.5H17.5a.5.5 0 0 0 0-1H3.67l6.16-5.63a.5.5 0 0 0-.67-.74L2.24 9.44a.75.75 0 0 0 0 1.11z\"/></svg>",
        "fuente": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 2c.2 0 .4.13.47.32L8.9 8.57v.02l.18.44-.53 1.4-.46-1.17H3.91l-.94 2.42a.5.5 0 1 1-.94-.36L3.1 8.59v-.02l2.43-6.25A.5.5 0 0 1 6 2M4.3 8.26h3.4L6 3.88zm8.17-2.94a.5.5 0 0 0-.94 0L7.15 17H6.5a.5.5 0 0 0 0 1h2a.5.5 0 0 0 0-1h-.28l1.13-3h5.37l1.15 3h-.37a.5.5 0 1 0 0 1h2a.5.5 0 1 0 0-1h-.56zM14.34 13H9.72l2.29-6.09z\"/></svg>",
        "grafica-barras": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 3a2 2 0 0 0-2 2v10a2 2 0 1 0 4 0V5a2 2 0 0 0-2-2M4 5a1 1 0 0 1 2 0v10a1 1 0 1 1-2 0zm4 3a2 2 0 1 1 4 0v7a2 2 0 1 1-4 0zm2-1a1 1 0 0 0-1 1v7a1 1 0 1 0 2 0V8a1 1 0 0 0-1-1m3 4a2 2 0 1 1 4 0v4a2 2 0 1 1-4 0zm2-1a1 1 0 0 0-1 1v4a1 1 0 1 0 2 0v-4a1 1 0 0 0-1-1\"/></svg>",
        "grafica-lineas": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.5 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M13 5.5a2.5 2.5 0 1 1 1.56 2.32l-1.29 1.92A2.5 2.5 0 0 1 11.5 14a2.5 2.5 0 0 1-2.05-1.08L6.95 14A2.5 2.5 0 0 1 4.5 17a2.5 2.5 0 1 1 2.05-3.92L9.05 12A2.5 2.5 0 0 1 11.5 9q.5 0 .94.18l1.29-1.92A2.5 2.5 0 0 1 13 5.5m-3 6a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0m-7 3a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0\"/></svg>",
        "grafica-pastel": "<svg viewBox=\"0 0 20 20\"><path d=\"M18 9.14c-.01.5-.44.86-.94.86H11a1 1 0 0 1-1-1V2.94c0-.5.37-.93.86-.94H11a7 7 0 0 1 7 7.14M11 3v6h6a6 6 0 0 0-6-6M9 4.52a.5.5 0 0 0-.54-.5 7 7 0 1 0 7.52 7.52.5.5 0 0 0-.5-.54H10.5A1.5 1.5 0 0 1 9 9.5zM3 11a6 6 0 0 1 5-5.92V9.5a2.5 2.5 0 0 0 2.5 2.5h4.42A6 6 0 0 1 3 11\"/></svg>",
        "guardar-como": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.81 10.55a1.87 1.87 0 1 1 2.64 2.64l-4.82 4.83a2 2 0 0 1-1.03.58l-1.5.37a.9.9 0 0 1-1.07-1.07l.37-1.5q.16-.6.58-1.02zM13.38 3a2 2 0 0 1 1.41.59l1.62 1.62A2 2 0 0 1 17 6.62v2.39q-.52.02-1 .22v-2.6a1 1 0 0 0-.3-.72L14.1 4.3a1 1 0 0 0-.71-.29H13v2.5c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 6 6.5V4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1v-4.5c0-.83.67-1.5 1.5-1.5h7q.61.02 1.03.41l-.7.71a.5.5 0 0 0-.33-.12h-7a.5.5 0 0 0-.5.5V16h3.48l-.05.16-.2.84H5a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2zM7 6.5c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5V4H7z\"/></svg>",
        "guardar-todo": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 3a2 2 0 0 0-2 2v8c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V6.62a2 2 0 0 0-.59-1.41L12.8 3.59A2 2 0 0 0 11.38 3zM4 5a1 1 0 0 1 1-1h1v1.5C6 6.33 6.67 7 7.5 7h2c.83 0 1.5-.67 1.5-1.5V4h.38a1 1 0 0 1 .7.3l1.63 1.61a1 1 0 0 1 .29.71V13a1 1 0 0 1-1 1v-3.5c0-.83-.67-1.5-1.5-1.5h-5C5.67 9 5 9.67 5 10.5V14a1 1 0 0 1-1-1zm3 .5V4h3v1.5a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5m5 5V14H6v-3.5c0-.28.22-.5.5-.5h5c.28 0 .5.22.5.5M8.5 17c-.95 0-1.82-.38-2.45-1h7.45a2.5 2.5 0 0 0 2.5-2.5V6.05c.62.63 1 1.5 1 2.45v5a3.5 3.5 0 0 1-3.5 3.5z\"/></svg>",
        "guardar": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 5c0-1.1.9-2 2-2h8.38a2 2 0 0 1 1.41.59l1.62 1.62A2 2 0 0 1 17 6.62V15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1v-4.5c0-.83.67-1.5 1.5-1.5h7c.83 0 1.5.67 1.5 1.5V16a1 1 0 0 0 1-1V6.62a1 1 0 0 0-.3-.7L14.1 4.28a1 1 0 0 0-.71-.29H13v2.5c0 .83-.67 1.5-1.5 1.5h-4A1.5 1.5 0 0 1 6 6.5V4zm2 0v2.5c0 .28.22.5.5.5h4a.5.5 0 0 0 .5-.5V4zm7 12v-4.5a.5.5 0 0 0-.5-.5h-7a.5.5 0 0 0-.5.5V16z\"/></svg>",
        "historial": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 4a6 6 0 1 1-5.98 5.54.5.5 0 1 0-1-.08L3 10a7 7 0 1 0 2-4.9V3.5a.5.5 0 0 0-1 0v3c0 .28.22.5.5.5h3a.5.5 0 0 0 0-1H5.53c1.1-1.23 2.7-2 4.47-2m0 2.5a.5.5 0 0 0-1 0v4c0 .28.22.5.5.5h3a.5.5 0 0 0 0-1H10z\"/></svg>",
        "importar": "<svg viewBox=\"0 0 20 20\"><path d=\"M17.5 4c.28 0 .5.22.5.5v11a.5.5 0 0 1-1 0v-11c0-.28.22-.5.5-.5M2 10c0-.28.22-.5.5-.5h10.8l-3.15-3.15a.5.5 0 0 1 .7-.7l4 4A.5.5 0 0 1 15 10a.5.5 0 0 1-.15.35l-4 4a.5.5 0 0 1-.7-.7l3.14-3.15H2.5A.5.5 0 0 1 2 10\"/></svg>",
        "impresora": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 4.5C5 3.67 5.67 3 6.5 3h7c.83 0 1.5.67 1.5 1.5V5h.5A2.5 2.5 0 0 1 18 7.5v5c0 .83-.67 1.5-1.5 1.5H15v1.5c0 .83-.67 1.5-1.5 1.5h-7A1.5 1.5 0 0 1 5 15.5V14H3.5A1.5 1.5 0 0 1 2 12.5v-5A2.5 2.5 0 0 1 4.5 5H5zM6 5h8v-.5a.5.5 0 0 0-.5-.5h-7a.5.5 0 0 0-.5.5zm-1 8v-1.5c0-.83.67-1.5 1.5-1.5h7c.83 0 1.5.67 1.5 1.5V13h1.5a.5.5 0 0 0 .5-.5v-5c0-.83-.67-1.5-1.5-1.5h-11C3.67 6 3 6.67 3 7.5v5c0 .28.22.5.5.5zm1.5-2a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h7a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5z\"/></svg>",
        "imprimir": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 4.5C5 3.67 5.67 3 6.5 3h7c.83 0 1.5.67 1.5 1.5V5h.5A2.5 2.5 0 0 1 18 7.5v5c0 .83-.67 1.5-1.5 1.5H15v1.5c0 .83-.67 1.5-1.5 1.5h-7A1.5 1.5 0 0 1 5 15.5V14H3.5A1.5 1.5 0 0 1 2 12.5v-5A2.5 2.5 0 0 1 4.5 5H5zM6 5h8v-.5a.5.5 0 0 0-.5-.5h-7a.5.5 0 0 0-.5.5zm-1 8v-1.5c0-.83.67-1.5 1.5-1.5h7c.83 0 1.5.67 1.5 1.5V13h1.5a.5.5 0 0 0 .5-.5v-5c0-.83-.67-1.5-1.5-1.5h-11C3.67 6 3 6.67 3 7.5v5c0 .28.22.5.5.5zm1.5-2a.5.5 0 0 0-.5.5v4c0 .28.22.5.5.5h7a.5.5 0 0 0 .5-.5v-4a.5.5 0 0 0-.5-.5z\"/></svg>",
        "informacion": "<svg viewBox=\"0 0 20 20\"><path d=\"M10.5 8.91a.5.5 0 0 0-1 .09v4.6a.5.5 0 0 0 1-.1V8.91m.3-2.16a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0M3 10a7 7 0 1 1 14 0 7 7 0 0 1-14 0\"/></svg>",
        "inicio": "<svg viewBox=\"0 0 20 20\"><path d=\"M9 2.39a1.5 1.5 0 0 1 2 0l5.5 4.94c.32.28.5.69.5 1.12v7.05c0 .83-.67 1.5-1.5 1.5H13a1.5 1.5 0 0 1-1.5-1.5V12a.5.5 0 0 0-.5-.5H9a.5.5 0 0 0-.5.5v3.5c0 .83-.67 1.5-1.5 1.5H4.5A1.5 1.5 0 0 1 3 15.5V8.45c0-.43.18-.84.5-1.12zm1.33.74a.5.5 0 0 0-.66 0l-5.5 4.94a.5.5 0 0 0-.17.38v7.05c0 .28.22.5.5.5H7a.5.5 0 0 0 .5-.5V12c0-.83.67-1.5 1.5-1.5h2c.83 0 1.5.67 1.5 1.5v3.5c0 .28.22.5.5.5h2.5a.5.5 0 0 0 .5-.5V8.45a.5.5 0 0 0-.17-.38z\"/></svg>",
        "libro": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 16c-.46.6-1.18 1-2 1H3.5A1.5 1.5 0 0 1 2 15.5v-11C2 3.67 2.67 3 3.5 3H8c.82 0 1.54.4 2 1 .46-.6 1.18-1 2-1h4.5c.83 0 1.5.67 1.5 1.5v11c0 .83-.67 1.5-1.5 1.5H12a2.5 2.5 0 0 1-2-1M3 4.5v11c0 .28.22.5.5.5H8c.83 0 1.5-.67 1.5-1.5v-9C9.5 4.67 8.83 4 8 4H3.5a.5.5 0 0 0-.5.5m7.5 10c0 .83.67 1.5 1.5 1.5h4.5a.5.5 0 0 0 .5-.5v-11a.5.5 0 0 0-.5-.5H12c-.83 0-1.5.67-1.5 1.5z\"/></svg>",
        "licencia": "<svg viewBox=\"0 0 20 20\"><path d=\"M10.32 2.01 10 2a4 4 0 0 0-3.84 5.13l-3.98 3.99a.6.6 0 0 0-.18.42v2.86c0 .33.27.6.6.6h2.8a.6.6 0 0 0 .6-.6V13h1.9a.6.6 0 0 0 .6-.6v-1.7l.73-.73q-.32-.39-.56-.84l-1 .99a.6.6 0 0 0-.17.42V12H5.6a.6.6 0 0 0-.6.6V14H3v-2.3L7.32 7.4l-.12-.3a3 3 0 0 1 1.96-3.97q.5-.64 1.16-1.1m3.18 4.24a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5M9 6.5a4.5 4.5 0 1 1 7 3.74v2.05l.78.79a.6.6 0 0 1 0 .84L15.71 15l1.06 1.07a.6.6 0 0 1-.04.89l-2.36 1.88a.6.6 0 0 1-.74 0l-2.4-1.92a.6.6 0 0 1-.23-.47v-6.2A4.5 4.5 0 0 1 9 6.5M13.5 3a3.5 3.5 0 0 0-1.75 6.53.5.5 0 0 1 .25.43v6.3l2 1.6 1.75-1.4-1.03-1.04a.6.6 0 0 1 0-.84l1.07-1.08-.61-.62a.6.6 0 0 1-.18-.42v-2.5q.01-.28.25-.43A3.5 3.5 0 0 0 13.5 3\"/></svg>",
        "lista": "<svg viewBox=\"0 0 20 20\"><path d=\"M2 4.5c0-.28.22-.5.5-.5h11a.5.5 0 0 1 0 1h-11a.5.5 0 0 1-.5-.5m0 10c0-.28.22-.5.5-.5h10a.5.5 0 0 1 0 1h-10a.5.5 0 0 1-.5-.5M2.5 9a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1z\"/></svg>",
        "llave": "<svg viewBox=\"0 0 20 20\"><path d=\"M15 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-2.5-4a5.45 5.45 0 0 0-5.38 6.67q.08.42-.14.64l-4.54 4.54A1.5 1.5 0 0 0 2 14.91v1.59c0 .83.67 1.5 1.5 1.5h2c.83 0 1.5-.67 1.5-1.5V16h1a1 1 0 0 0 1-1v-1h1a1 1 0 0 0 1-1v-.18q.75.19 1.5.18c3.08 0 5.5-2.42 5.5-5.5S15.58 2 12.5 2M8 7.5C8 4.98 9.98 3 12.5 3S17 4.98 17 7.5 15.02 12 12.5 12q-1 .01-1.78-.35a.5.5 0 0 0-.72.45v.9H9a1 1 0 0 0-1 1v1H7a1 1 0 0 0-1 1v.5a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1-.5-.5v-1.59a.5.5 0 0 1 .15-.35l4.54-4.54c.43-.43.52-1.04.4-1.56Q8 8 8 7.5\"/></svg>",
        "mas-vertical": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 6a1.25 1.25 0 1 1 0-2.5A1.25 1.25 0 0 1 10 6m0 5.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5m-1.25 4a1.25 1.25 0 1 0 2.5 0 1.25 1.25 0 0 0-2.5 0\"/></svg>",
        "mas": "<svg viewBox=\"0 0 20 20\"><path d=\"M6.25 10a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0m5 0a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0M15 11.25a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5\"/></svg>",
        "maximizar": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.5 4c.28 0 .5.22.5.5v6a.5.5 0 0 1-1 0V5.7L5.7 15h4.8a.5.5 0 0 1 0 1h-6a.5.5 0 0 1-.5-.5v-6a.5.5 0 0 1 1 0v4.8L14.3 5H9.5a.5.5 0 0 1 0-1z\"/></svg>",
        "mensaje": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a8 8 0 1 1-3.61 15.14l-.12-.07-3.65.92a.5.5 0 0 1-.62-.45v-.08l.01-.08.92-3.64-.07-.12a8 8 0 0 1-.83-2.9l-.02-.37L2 10a8 8 0 0 1 8-8m0 1a7 7 0 0 0-6.1 10.42.5.5 0 0 1 .06.28l-.02.1-.75 3.01 3.02-.75.19-.01.09.02.09.04A7 7 0 1 0 10 3m.5 8a.5.5 0 0 1 .09 1H7.5a.5.5 0 0 1-.09-1h3.09m2-3a.5.5 0 0 1 .09 1H7.5a.5.5 0 0 1-.09-1h5.09\"/></svg>",
        "menu": "<svg viewBox=\"0 0 20 20\"><path d=\"M2 4.5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m0 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5m.5 4.5a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1z\"/></svg>",
        "modo-claro": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2c.28 0 .5.22.5.5v1a.5.5 0 0 1-1 0v-1c0-.28.22-.5.5-.5m0 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m0-1a3 3 0 1 1 0-6 3 3 0 0 1 0 6m7.5-2.5a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1zM10 16c.28 0 .5.22.5.5v1a.5.5 0 0 1-1 0v-1c0-.28.22-.5.5-.5m-6.5-5.5a.5.5 0 0 0 0-1H2.46a.5.5 0 0 0 0 1zm.65-6.35c.2-.2.5-.2.7 0l1 1a.5.5 0 1 1-.7.7l-1-1a.5.5 0 0 1 0-.7m.7 11.7a.5.5 0 0 1-.7-.7l1-1a.5.5 0 0 1 .7.7zm11-11.7a.5.5 0 0 0-.7 0l-1 1a.5.5 0 0 0 .7.7l1-1a.5.5 0 0 0 0-.7m-.7 11.7a.5.5 0 0 0 .7-.7l-1-1a.5.5 0 0 0-.7.7z\"/></svg>",
        "modo-oscuro": "<svg viewBox=\"0 0 20 20\"><path d=\"M15.5 13.5A6.98 6.98 0 0 1 4 14.39c2.83-1.09 4.56-2.42 5.6-4.4 1.04-2 1.33-4.16.75-6.9q1.36.17 2.58.87a7 7 0 0 1 2.55 9.54M5.45 16.92A7.98 7.98 0 1 0 9.88 2.04a.6.6 0 0 0-.61.73c.69 2.82.43 4.88-.55 6.76-.94 1.78-2.55 3.03-5.55 4.1a.6.6 0 0 0-.3.9 8 8 0 0 0 2.59 2.39\"/></svg>",
        "negrita": "<svg viewBox=\"0 0 20 20\"><path d=\"M5.5 4.25C5.5 3.56 6.06 3 6.75 3h3.5a4 4 0 0 1 3.17 6.44c.9.7 1.58 1.8 1.58 3.31A4.23 4.23 0 0 1 10.75 17h-4c-.69 0-1.25-.56-1.25-1.25zM8 11v3.5h2.75c.81 0 1.75-.62 1.75-1.75S11.56 11 10.75 11zm0-2.5h2.25a1.5 1.5 0 1 0 0-3H8z\"/></svg>",
        "nomina": "<svg viewBox=\"0 0 20 20\"><path d=\"M4.5 5.75a2.25 2.25 0 1 1 4.5 0 2.25 2.25 0 0 1-4.5 0M6.75 2.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5M10 10a2 2 0 0 1 .7.13q-.74.26-1.2.87h-6a1 1 0 0 0-1 1v.16l.06.33c.07.27.2.64.45 1C3.49 14.2 4.5 15 6.75 15q1.42-.01 2.25-.37v1.06q-.91.3-2.25.31c-2.51 0-3.87-.92-4.57-1.93a4 4 0 0 1-.68-1.99V12c0-1.1.9-2 2-2zm3-3.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0M14.5 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M10 12.5c0-.83.67-1.5 1.5-1.5h6c.83 0 1.5.67 1.5 1.5v3c0 .83-.67 1.5-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5zm1 0v1c.83 0 1.5-.67 1.5-1.5h-1a.5.5 0 0 1-.5.5m7 1v-1a.5.5 0 0 1-.5-.5h-1c0 .83.67 1.5 1.5 1.5M16.5 16h1c0-.28.22-.5.5-.5v-1c-.83 0-1.5.67-1.5 1.5M11 14.5v1c.28 0 .5.22.5.5h1c0-.83-.67-1.5-1.5-1.5m3.5 1a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3\"/></svg>",
        "notificacion": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a5.9 5.9 0 0 1 5.98 5.36l.02.22v3.82l.92 2.22.06.17.01.08.01.13a1 1 0 0 1-.75.97l-.11.02L16 15h-3.5v.17a2.5 2.5 0 0 1-5 0V15H4l-.26-.03-.13-.04a1 1 0 0 1-.6-1.05l.02-.13.05-.13L4 11.4V7.57A5.9 5.9 0 0 1 10 2m1.5 13h-3v.15a1.5 1.5 0 0 0 1.36 1.34l.14.01c.78 0 1.42-.6 1.5-1.36zM10 3a4.9 4.9 0 0 0-4.98 4.38L5 7.6v3.9l-.04.2L4 14h12l-.96-2.3-.04-.2V7.61A4.9 4.9 0 0 0 10 3\"/></svg>",
        "nube-desconectada": "<svg viewBox=\"0 0 20 20\"><path d=\"M2.85 2.15a.5.5 0 1 0-.7.7l3.67 3.67q-.37.8-.47 1.73H5.1A3.34 3.34 0 0 0 2 11.62 3.33 3.33 0 0 0 5.28 15h9.01l2.86 2.85a.5.5 0 0 0 .7-.7zM13.3 14h-8A2.33 2.33 0 0 1 3 11.62a2.33 2.33 0 0 1 2.28-2.37h.07a1 1 0 0 0 1-.9q.06-.57.23-1.06zM17 11.62c0 .9-.48 1.68-1.18 2.08l.73.73a3.4 3.4 0 0 0 1.45-2.8 3.33 3.33 0 0 0-3.28-3.38h-.07C14.4 5.92 12.82 4 10 4c-1.2 0-2.2.35-2.94.94l.71.71A3.8 3.8 0 0 1 10 5c2.1 0 3.45 1.32 3.65 3.35a1 1 0 0 0 1 .9h.07A2.33 2.33 0 0 1 17 11.62\"/></svg>",
        "nube": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 4c2.82 0 4.41 1.92 4.65 4.25h.07A3.33 3.33 0 0 1 18 11.62 3.33 3.33 0 0 1 14.72 15H5.28A3.33 3.33 0 0 1 2 11.62c0-1.8 1.37-3.27 3.1-3.37h.25C5.6 5.9 7.18 4 10 4m0 1C7.89 5 6.55 6.32 6.35 8.35a1 1 0 0 1-1 .9h-.07A2.33 2.33 0 0 0 3 11.62 2.33 2.33 0 0 0 5.28 14h9.44A2.33 2.33 0 0 0 17 11.62a2.33 2.33 0 0 0-2.28-2.37h-.07a1 1 0 0 1-1-.9C13.45 6.32 12.11 5 10 5\"/></svg>",
        "opciones": "<svg viewBox=\"0 0 20 20\"><path d=\"M14.95 5a2.5 2.5 0 0 0-4.9 0H2.5a.5.5 0 0 0 0 1h7.55a2.5 2.5 0 0 0 4.9 0h2.55a.5.5 0 0 0 0-1zM12.5 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m-2.55 7a2.5 2.5 0 0 0-4.9 0H2.5a.5.5 0 0 0 0 1h2.55a2.5 2.5 0 0 0 4.9 0h7.55a.5.5 0 0 0 0-1zM7.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3\"/></svg>",
        "ordenar-asc": "<svg viewBox=\"0 0 20 20\"><path d=\"M6.47 2.32a.5.5 0 0 0-.94 0l-2.75 7a.5.5 0 0 0 .94.36L4.38 8h3.24l.66 1.68a.5.5 0 0 0 .94-.36zM6 3.87 7.23 7H4.77zM4 11a.5.5 0 0 0 0 1h3.07l-3.49 5.22A.5.5 0 0 0 4 18h4a.5.5 0 0 0 0-1H4.93l3.49-5.22A.5.5 0 0 0 8 11zm10.5-9c.28 0 .5.22.5.5v13.8l2.15-2.15a.5.5 0 0 1 .7.7l-3 3a.5.5 0 0 1-.7 0l-3-3a.5.5 0 0 1 .7-.7L14 16.29V2.5c0-.28.22-.5.5-.5\"/></svg>",
        "ordenar-desc": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 2a.5.5 0 0 0 0 1h3.07L3.58 8.22A.5.5 0 0 0 4 9h4a.5.5 0 1 0 0-1H4.93l3.49-5.22A.5.5 0 0 0 8 2zm2.47 8.32a.5.5 0 0 0-.94 0l-2.75 7a.5.5 0 1 0 .94.36L4.38 16h3.24l.66 1.68a.5.5 0 0 0 .94-.36zM6 11.87 7.23 15H4.77zM14.5 2c.28 0 .5.22.5.5v13.8l2.15-2.15a.5.5 0 0 1 .7.7l-3 3a.5.5 0 0 1-.7 0l-3-3a.5.5 0 0 1 .7-.7L14 16.29V2.5c0-.28.22-.5.5-.5\"/></svg>",
        "ordenar": "<svg viewBox=\"0 0 20 20\"><path d=\"M2.35 7.35 5 4.71V16.5a.5.5 0 0 0 1 0V4.7l2.65 2.65a.5.5 0 0 0 .7-.7l-3.49-3.5A.5.5 0 0 0 5.5 3a.5.5 0 0 0-.39.18L1.65 6.65a.5.5 0 1 0 .7.7m15.3 5.3L15 15.29V3.5a.5.5 0 0 0-1 0v11.8l-2.65-2.65a.5.5 0 0 0-.7.7l3.49 3.5a.5.5 0 0 0 .36.15.5.5 0 0 0 .39-.18l3.46-3.47a.5.5 0 1 0-.7-.7\"/></svg>",
        "pago": "<svg viewBox=\"0 0 20 20\"><path d=\"M13.5 13a.5.5 0 0 0 0 1h2a.5.5 0 0 0 0-1zM2 6.75A2.75 2.75 0 0 1 4.75 4h10.5A2.75 2.75 0 0 1 18 6.75v6.5A2.75 2.75 0 0 1 15.25 16H4.75A2.75 2.75 0 0 1 2 13.25zM4.75 5C3.78 5 3 5.78 3 6.75V8h14V6.75C17 5.78 16.22 5 15.25 5zM17 9H3v4.25c0 .97.78 1.75 1.75 1.75h10.5c.97 0 1.75-.78 1.75-1.75z\"/></svg>",
        "panel-der": "<svg viewBox=\"0 0 20 20\"><path d=\"M18 6a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3zm-6.5-2v11H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2zm1 0H15a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-2.5z\"/></svg>",
        "panel-inferior": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 3a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3zM3 6c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v5H3zm0 6h14v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/></svg>",
        "panel-izq": "<svg viewBox=\"0 0 20 20\"><path d=\"M15 4a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8.5 15H15a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H8.5zM5 5a2 2 0 0 0-2 2v6c0 1.1.9 2 2 2h2.5V5z\"/></svg>",
        "pantalla-completa": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 5c0-1.1.9-2 2-2h2a.5.5 0 0 1 0 1H5a1 1 0 0 0-1 1v2a.5.5 0 0 1-1 0zm9.5-1.5c0-.28.22-.5.5-.5h2a2 2 0 0 1 2 2v2a.5.5 0 0 1-1 0V5a1 1 0 0 0-1-1h-2a.5.5 0 0 1-.5-.5m-9 9c.28 0 .5.22.5.5v2a1 1 0 0 0 1 1h2a.5.5 0 0 1 0 1H5a2 2 0 0 1-2-2v-2c0-.28.22-.5.5-.5m13 0c.28 0 .5.22.5.5v2a2 2 0 0 1-2 2h-2a.5.5 0 0 1 0-1h2a1 1 0 0 0 1-1v-2c0-.28.22-.5.5-.5\"/></svg>",
        "pdf": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 12a2 2 0 1 1 0 4H2v1.5a.5.5 0 0 1-1 0v-5c0-.28.22-.5.5-.5zm-1 3h1a1 1 0 1 0 0-2H2zm6-3a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H6.5a.5.5 0 0 1-.5-.5v-5c0-.28.22-.5.5-.5zm-1 5h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H7zm7.1-4.99a.5.5 0 0 1 0 .98L14 13h-2v1.5h1.5a.5.5 0 0 1 0 1H12v2a.5.5 0 0 1-1 0v-5c0-.28.22-.5.5-.5H14zM10.6 2c.4 0 .78.16 1.06.44l3.91 3.91c.28.28.44.67.44 1.06V16a2 2 0 0 1-2 2h-1.09q.09-.23.09-.5V17h1a1 1 0 0 0 1-1v-2.39a1.5 1.5 0 0 0 0-2.23V8h-3.5A1.5 1.5 0 0 1 10 6.5V3H6a1 1 0 0 0-1 1v7.63a3 3 0 0 0-1-.52V4c0-1.1.9-2 2-2zM11 6.5c0 .28.22.5.5.5h3.3L11 3.2z\"/></svg>",
        "pegar-especial": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.09 3c.2-.58.76-1 1.41-1h3c.65 0 1.2.42 1.41 1h1.59c.83 0 1.5.67 1.5 1.5v4.7q-.49-.13-1-.18V4.5a.5.5 0 0 0-.5-.5h-1.59c-.2.58-.76 1-1.41 1h-3a1.5 1.5 0 0 1-1.41-1H5.5a.5.5 0 0 0-.5.5v12c0 .28.22.5.5.5h4.1q.27.54.66 1H5.5A1.5 1.5 0 0 1 4 16.5v-12C4 3.67 4.67 3 5.5 3zM8.5 3a.5.5 0 0 0 0 1h3a.5.5 0 0 0 0-1zm3.57 8.44a2 2 0 0 1-1.44 2.48l-.46.12a5 5 0 0 0 .01 1.01l.35.09A2 2 0 0 1 12 17.66l-.13.42q.39.3.84.52l.32-.35a2 2 0 0 1 2.91 0l.34.36q.45-.2.82-.5l-.15-.55a2 2 0 0 1 1.43-2.48l.46-.12a5 5 0 0 0-.01-1.01l-.35-.09A2 2 0 0 1 17 11.34l.13-.42q-.39-.3-.84-.52l-.32.35a2 2 0 0 1-2.91 0l-.34-.36q-.45.2-.82.5zm2.43 4.06a1 1 0 1 1 0-2 1 1 0 0 1 0 2\"/></svg>",
        "pegar": "<svg viewBox=\"0 0 20 20\"><path d=\"M4.5 4h1.59c.2.58.76 1 1.41 1h3c.65 0 1.2-.42 1.41-1h1.59c.28 0 .5.22.5.5v1a.5.5 0 0 0 1 0v-1c0-.83-.67-1.5-1.5-1.5h-1.59c-.2-.58-.76-1-1.41-1h-3c-.65 0-1.2.42-1.41 1H4.5C3.67 3 3 3.67 3 4.5v12c0 .83.67 1.5 1.5 1.5h3a.5.5 0 0 0 0-1h-3a.5.5 0 0 1-.5-.5v-12c0-.28.22-.5.5-.5m3 0a.5.5 0 0 1 0-1h3a.5.5 0 0 1 0 1zm3 3C9.67 7 9 7.67 9 8.5v8c0 .83.67 1.5 1.5 1.5h5c.83 0 1.5-.67 1.5-1.5v-8c0-.83-.67-1.5-1.5-1.5zM10 8.5c0-.28.22-.5.5-.5h5c.28 0 .5.22.5.5v8a.5.5 0 0 1-.5.5h-5a.5.5 0 0 1-.5-.5z\"/></svg>",
        "pestana": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 5.5A2.5 2.5 0 0 1 5.5 3h9A2.5 2.5 0 0 1 17 5.5v9a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 14.5zM16 6v-.5c0-.83-.67-1.5-1.5-1.5H9v1.5c0 .28.22.5.5.5zM8 4H5.5C4.67 4 4 4.67 4 5.5v9c0 .83.67 1.5 1.5 1.5h9c.83 0 1.5-.67 1.5-1.5V7H9.5A1.5 1.5 0 0 1 8 5.5z\"/></svg>",
        "pin": "<svg viewBox=\"0 0 20 20\"><path d=\"M10.12 3.14a2 2 0 0 1 3.2-.52l4.06 4.05a2 2 0 0 1-.52 3.2l-3.46 1.74a1.5 1.5 0 0 0-.72.78L11.25 16a1 1 0 0 1-1.64.33L7 13.7 3.7 17H3v-.7L6.3 13l-2.62-2.61a1 1 0 0 1 .34-1.64L7.6 7.32q.52-.23.78-.72zm2.5.18a1 1 0 0 0-1.6.26L9.29 7.04a2.5 2.5 0 0 1-1.31 1.2L4.39 9.69l5.93 5.93 1.43-3.59a2.5 2.5 0 0 1 1.2-1.3l3.47-1.74a1 1 0 0 0 .25-1.6z\"/></svg>",
        "poliza": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 10.5a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0m.5 1.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1M6 14.5a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0M8.5 10a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1zM8 12.5c0-.28.22-.5.5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m.5 1.5a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1zM6 2a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V7.41c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zM5 4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zm9.8 3h-3.3a.5.5 0 0 1-.5-.5V3.2z\"/></svg>",
        "portapapeles": "<svg viewBox=\"0 0 20 20\"><path d=\"M7.09 3c.2-.58.76-1 1.41-1h3c.65 0 1.2.42 1.41 1h1.59c.83 0 1.5.67 1.5 1.5v12c0 .83-.67 1.5-1.5 1.5h-9A1.5 1.5 0 0 1 4 16.5v-12C4 3.67 4.67 3 5.5 3zM8.5 3a.5.5 0 0 0 0 1h3a.5.5 0 0 0 0-1zM7.09 4H5.5a.5.5 0 0 0-.5.5v12c0 .28.22.5.5.5h9a.5.5 0 0 0 .5-.5v-12a.5.5 0 0 0-.5-.5h-1.59c-.2.58-.76 1-1.41 1h-3a1.5 1.5 0 0 1-1.41-1\"/></svg>",
        "quitar": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 10c0-.28.22-.5.5-.5h13a.5.5 0 0 1 0 1h-13A.5.5 0 0 1 3 10\"/></svg>",
        "recibo": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 5c0-1.1.9-2 2-2h7a2 2 0 0 1 2 2v7h3v2a3 3 0 0 1-3 3h-4.05q.05-.24.05-.5V16h3V5a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v6H4zm13 8h-2v3a2 2 0 0 0 2-2zM7 6.5c0-.28.22-.5.5-.5h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1-.5-.5m0 3c0-.28.22-.5.5-.5h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1-.5-.5m3 4c0-.83-.67-1.5-1.5-1.5h-6c-.83 0-1.5.67-1.5 1.5v3c0 .83.67 1.5 1.5 1.5h6c.83 0 1.5-.67 1.5-1.5zm-1 2v1a.5.5 0 0 0-.5.5h-1c0-.83.67-1.5 1.5-1.5M8.5 13c0 .28.22.5.5.5v1A1.5 1.5 0 0 1 7.5 13zm-6.5.5a.5.5 0 0 0 .5-.5h1c0 .83-.67 1.5-1.5 1.5zm.5 3.5a.5.5 0 0 0-.5-.5v-1c.83 0 1.5.67 1.5 1.5zM4 15a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0\"/></svg>",
        "recientes": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 1a7 7 0 1 0 0 14 7 7 0 0 0 0-14m-.5 2a.5.5 0 0 1 .5.41V10h2.5a.5.5 0 0 1 .09 1H9.5a.5.5 0 0 1-.5-.41V5.5c0-.28.22-.5.5-.5\"/></svg>",
        "reemplazar": "<svg viewBox=\"0 0 20 20\"><path d=\"M12.15 3.15c.2-.2.5-.2.7 0l3 3c.2.2.2.5 0 .7l-3 3a.5.5 0 0 1-.7-.7L14.29 7H4.5a.5.5 0 0 1 0-1h9.8l-2.15-2.15a.5.5 0 0 1 0-.7m-4.3 7c.2.2.2.5 0 .7L5.71 13h9.79a.5.5 0 0 1 0 1H5.7l2.15 2.15a.5.5 0 0 1-.7.7l-3-3a.5.5 0 0 1 0-.7l3-3c.2-.2.5-.2.7 0\"/></svg>",
        "rehacer": "<svg viewBox=\"0 0 20 20\"><path d=\"M15 2.5a.5.5 0 0 1 1 0v4.9a.6.6 0 0 1-.6.6h-4.9a.5.5 0 0 1 0-1h3.6l-3.48-3.02a4 4 0 1 0-5.24 6.04l8.17 7.1a.5.5 0 1 1-.66.76l-8.17-7.1a5 5 0 1 1 6.56-7.55L15 6.46z\"/></svg>",
        "reloj": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 1a7 7 0 1 0 0 14 7 7 0 0 0 0-14m-.5 2a.5.5 0 0 1 .5.41V10h2.5a.5.5 0 0 1 .09 1H9.5a.5.5 0 0 1-.5-.41V5.5c0-.28.22-.5.5-.5\"/></svg>",
        "renombrar": "<svg viewBox=\"0 0 20 20\"><path d=\"M11.5 2a.5.5 0 0 1 0 1h-1v14h1a.5.5 0 0 1 0 1h-3a.5.5 0 0 1 0-1h1V3h-1a.5.5 0 0 1 0-1zm-3 3H5a2 2 0 0 0-2 2v6c0 1.1.9 2 2 2h3.5v1H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h3.5zM15 4a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-3.5v-1H15a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.5V4z\"/></svg>",
        "reporte": "<svg viewBox=\"0 0 20 20\"><path d=\"M6.5 10a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1zm0 2a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1zm0 2a.5.5 0 0 0 0 1h7a.5.5 0 0 0 0-1zM4 4c0-1.1.9-2 2-2h4.59q.62.01 1.06.44l3.91 3.91c.28.28.44.67.44 1.06V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8h-3.5A1.5 1.5 0 0 1 10 6.5V3zm5.5 4h3.3L11 3.2v3.3c0 .28.22.5.5.5\"/></svg>",
        "seleccionar-todo": "<svg viewBox=\"0 0 20 20\"><path d=\"M12.33 6.62c.2.19.23.5.05.7l-3.5 4a.5.5 0 0 1-.73.03l-2-2a.5.5 0 1 1 .7-.7l1.63 1.62 3.14-3.6a.5.5 0 0 1 .7-.05M3 6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm3-2a2 2 0 0 0-2 2v6c0 1.1.9 2 2 2h6a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-.25 12A3 3 0 0 0 8 17h4.5a4.5 4.5 0 0 0 4.5-4.5V8a3 3 0 0 0-1-2.23v6.73a3.5 3.5 0 0 1-3.5 3.5H5.75\"/></svg>",
        "sello": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 3a2 2 0 0 0-2 2v3.67q.43-.53 1-.91V5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H9.24l-.24.33V15h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm1 3.5c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m.5 8.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7m-2.5.24a4.5 4.5 0 0 0 5 0V18a.5.5 0 0 1-.8.4l-1.4-1.05a.5.5 0 0 0-.6 0L3.8 18.4A.5.5 0 0 1 3 18zM10.5 10a.5.5 0 0 0 0 1h4a.5.5 0 0 0 0-1z\"/></svg>",
        "sincronizar": "<svg viewBox=\"0 0 20 20\"><path d=\"M11.41 3.64a.5.5 0 0 0 0-.71L9.3.8a.5.5 0 0 0-.7.7l1 1a7.5 7.5 0 0 0-4.08 13.5.5.5 0 0 0 .6-.8A6.5 6.5 0 0 1 10.14 3.5L8.59 5.04a.5.5 0 0 0 .7.7zM8.6 16.36a.5.5 0 0 0 0 .71l2.12 2.12a.5.5 0 0 0 .7-.7l-1-1a7.5 7.5 0 0 0 4.07-13.5.5.5 0 1 0-.59.8q.37.28.7.61a6.5 6.5 0 0 1-4.73 11.1l1.55-1.55a.5.5 0 1 0-.7-.7z\"/></svg>",
        "subir": "<svg viewBox=\"0 0 20 20\"><path d=\"M15 3a.5.5 0 0 0 .09-.99H4a.5.5 0 0 0-.09.98L4 3zM9.5 18a.5.5 0 0 0 .5-.41V5.7l3.64 3.65c.17.18.44.2.64.06l.07-.06a.5.5 0 0 0 .06-.63l-.06-.07-4.5-4.5A.5.5 0 0 0 9.6 4h-.1a.5.5 0 0 0-.4.19L4.64 8.65a.5.5 0 0 0 .64.76l.07-.06L9 5.71V17.5c0 .28.22.5.5.5\"/></svg>",
        "subrayado": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 3.5a.5.5 0 0 0-1 0v6.45A5 5 0 0 0 10 15c2.77 0 5-2.26 5-5.05V3.5a.5.5 0 0 0-1 0v6.45C14 12.2 12.2 14 10 14s-4-1.8-4-4.05zm-1 13c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5\"/></svg>",
        "sumatoria": "<svg viewBox=\"0 0 20 20\"><path d=\"M4.04 3.8a.5.5 0 0 1 .46-.3h11a.5.5 0 1 1 0 1H5.67l4.56 4.73a.5.5 0 0 1 .02.67l-4.68 5.6h9.93a.5.5 0 1 1 0 1h-11a.5.5 0 0 1-.38-.82L9.2 9.6 4.14 4.35a.5.5 0 0 1-.1-.55\"/></svg>",
        "tabla": "<svg viewBox=\"0 0 20 20\"><path d=\"M17 5.5A2.5 2.5 0 0 0 14.5 3h-9A2.5 2.5 0 0 0 3 5.5v9A2.5 2.5 0 0 0 5.5 17h9a2.5 2.5 0 0 0 2.5-2.5zm-13 9V13h3v3H5.36A1.5 1.5 0 0 1 4 14.5m8-1.5v3H8v-3zm2.5 3H13v-3h3v1.64A1.5 1.5 0 0 1 14.5 16M12 8v4H8V8zm1 0h3v4h-3zm-1-4v3H8V4zm1 0h1.64A1.5 1.5 0 0 1 16 5.5V7h-3zM7 4v3H4V5.36A1.5 1.5 0 0 1 5.5 4zm0 4v4H4V8z\"/></svg>",
        "tablero": "<svg viewBox=\"0 0 20 20\"><path d=\"M3 6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zm3-2a2 2 0 0 0-2 2v1.06L9.5 7V4zm4.5 0v8H16V6a2 2 0 0 0-2-2zm5.5 9h-5.5v3H14a2 2 0 0 0 2-2zm-6.5 3V8L4 8.06V14c0 1.1.9 2 2 2z\"/></svg>",
        "tactil": "<svg viewBox=\"0 0 20 20\"><path d=\"M16 12.02q0 1.6-.6 3.08l-.6 1.42a2.6 2.6 0 0 1-1.17 1.29q-.4.21-.86.21h-2.55c-.77 0-1.49-.41-1.87-1.08-.5-.87-1.02-1.7-1.72-2.43l-1.32-1.39c-.44-.46-.97-.84-1.49-1.23l-.59-.45a.6.6 0 0 1-.23-.47c0-.75.54-1.57 1.22-1.79A3.3 3.3 0 0 1 7 9.47V4.5a1.5 1.5 0 0 1 2.05-1.4 1.5 1.5 0 0 1 2.9 0A1.5 1.5 0 0 1 14 4.5v.09A1.5 1.5 0 0 1 16 6zM12 4.5v4a.5.5 0 0 1-1 0v-5a.5.5 0 0 0-1 0v5a.5.5 0 0 1-1 0v-4a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.85.37h-.01q-.31-.35-.72-.58c-.7-.35-2.22-.57-2.4.5l.53.4c.52.4 1.04.78 1.48 1.24l1.33 1.38c.75.79 1.31 1.7 1.85 2.63.21.36.6.58 1.01.58h2.55q.2 0 .4-.1.49-.26.71-.78l.59-1.42q.53-1.3.53-2.7V6a.5.5 0 0 0-1 0v3.5a.5.5 0 0 1-1 0v-5a.5.5 0 0 0-1 0\"/></svg>",
        "teclado": "<svg viewBox=\"0 0 20 20\"><path d=\"M5 12.5c0-.28.22-.5.5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5M11.5 8a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5m3.75-.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0M5.5 8a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5m2.25 1.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0m2.25.75A.75.75 0 1 0 10 9a.75.75 0 0 0 0 1.5m3.76-.75a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0M8.5 8a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5M2 5.5C2 4.67 2.67 4 3.5 4h13c.83 0 1.5.67 1.5 1.5v8c0 .83-.67 1.5-1.5 1.5h-13A1.5 1.5 0 0 1 2 13.5zM3.5 5a.5.5 0 0 0-.5.5v8c0 .28.22.5.5.5h13a.5.5 0 0 0 .5-.5v-8a.5.5 0 0 0-.5-.5z\"/></svg>",
        "telefono": "<svg viewBox=\"0 0 20 20\"><path d=\"m6.99 2.07-.72.21a3.5 3.5 0 0 0-2.45 2.86q-.44 3.1 1.96 7.25t5.3 5.33a3.5 3.5 0 0 0 3.7-.7l.55-.52a2 2 0 0 0 .25-2.62L14.22 12a1.5 1.5 0 0 0-1.65-.56l-2.05.63-.06.01c-.22.04-.74-.45-1.4-1.58-.67-1.18-.82-1.87-.63-2.04l1.05-.98a2.5 2.5 0 0 0 .57-2.85l-.66-1.47a2 2 0 0 0-2.4-1.1m1.49 1.5.66 1.47a1.5 1.5 0 0 1-.35 1.71l-1.04.98c-.67.63-.45 1.71.45 3.27.85 1.47 1.62 2.19 2.45 2.06l.12-.02 2.09-.64a.5.5 0 0 1 .55.19l1.36 1.88a1 1 0 0 1-.13 1.3l-.54.52a2.5 2.5 0 0 1-2.65.5q-2.55-1.01-4.8-4.9T4.81 5.28a2.5 2.5 0 0 1 1.75-2.04l.72-.22a1 1 0 0 1 1.2.55\"/></svg>",
        "timbrar": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 2a2 2 0 0 0-2 2v5.13A4 4 0 0 1 5 9V4a1 1 0 0 1 1-1h4v3.5c0 .83.67 1.5 1.5 1.5H15v8a1 1 0 0 1-1 1H8v1h6a2 2 0 0 0 2-2V7.4c0-.4-.16-.78-.44-1.06l-3.91-3.91A1.5 1.5 0 0 0 10.59 2zm8.8 5h-3.3a.5.5 0 0 1-.5-.5V3.2zM8 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0m-1 3.46a4 4 0 0 1-4 0v2.29c0 .2.21.31.38.21L5 18l1.62.96c.17.1.38-.02.38-.21z\"/></svg>",
        "usuario": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8M7 6a3 3 0 1 1 6 0 3 3 0 0 1-6 0m-2 5a2 2 0 0 0-2 2c0 1.7.83 2.97 2.13 3.8A9 9 0 0 0 10 18c1.85 0 3.58-.39 4.87-1.2A4.4 4.4 0 0 0 17 13a2 2 0 0 0-2-2zm-1 2a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1c0 1.3-.62 2.28-1.67 2.95A8 8 0 0 1 10 17a8 8 0 0 1-4.33-1.05A3.4 3.4 0 0 1 4 13\"/></svg>",
        "usuarios": "<svg viewBox=\"0 0 20 20\"><path d=\"M10 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M7.5 4.5a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0m8-.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2m-2 1a2 2 0 1 1 4 0 2 2 0 0 1-4 0m-10 0a1 1 0 1 1 2 0 1 1 0 0 1-2 0m1-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4m.6 12H5a2 2 0 0 1-2-2V9.25c0-.14.11-.25.25-.25h1.76q.06-.55.37-1H3.25C2.56 8 2 8.56 2 9.25V13a3 3 0 0 0 3.4 2.97 5 5 0 0 1-.3-.97m9.5.97q.2.03.4.03a3 3 0 0 0 3-3V9.25C18 8.56 17.44 8 16.75 8h-2.13q.3.45.37 1h1.76q.23.02.25.25V13a2 2 0 0 1-2.1 2q-.1.5-.3.97M7.25 8C6.56 8 6 8.56 6 9.25V14a4 4 0 0 0 8 0V9.25C14 8.56 13.44 8 12.75 8zM7 9.25c0-.14.11-.25.25-.25h5.5q.23.02.25.25V14a3 3 0 1 1-6 0z\"/></svg>",
        "validar": "<svg viewBox=\"0 0 20 20\"><path d=\"M9.72 2.08a.5.5 0 0 1 .56 0q2.9 1.94 6.3 2.43A.5.5 0 0 1 17 5v4.6q-.48-.25-1-.4V5.44a16 16 0 0 1-5.6-2.08L10 3.1l-.4.25A16 16 0 0 1 4 5.43V9.5c0 3.24 1.8 5.64 5.48 7.25q.3.65.74 1.2l-.04.02a.5.5 0 0 1-.36 0C5.31 16.23 3 13.39 3 9.5V5a.5.5 0 0 1 .43-.5 15 15 0 0 0 6.3-2.42M19 14.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0m-2.15-1.85a.5.5 0 0 0-.7 0l-2.65 2.64-.65-.64a.5.5 0 0 0-.7.7l1 1c.2.2.5.2.7 0l3-3a.5.5 0 0 0 0-.7\"/></svg>",
        "ventana": "<svg viewBox=\"0 0 20 20\"><path d=\"M6 3a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3zM4 6c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2zm0 1h12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z\"/></svg>",
        "vista-previa": "<svg viewBox=\"0 0 20 20\"><path d=\"M4 4c0-1.1.9-2 2-2h4.59q.62.01 1.06.44l3.91 3.91c.28.28.44.67.44 1.06V16a2 2 0 0 1-2 2h-2.09a2 2 0 0 0-.35-.56l-.44-.44H14a1 1 0 0 0 1-1V8h-3.5A1.5 1.5 0 0 1 10 6.5V3H6a1 1 0 0 0-1 1v5.03q-.52.05-1 .23zm7.5 3h3.3L11 3.2v3.3c0 .28.22.5.5.5m-6 10q1.2-.02 2.1-.7l2.55 2.55a.5.5 0 1 0 .7-.7L8.3 15.6A3.5 3.5 0 1 0 5.5 17m0-1a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5\"/></svg>",
        "xml": "<svg viewBox=\"0 0 20 20\"><path d=\"M12.64 1.02a.5.5 0 0 1 .34.62l-5 17a.5.5 0 0 1-.96-.28l5-17a.5.5 0 0 1 .62-.34M5.13 5.17a.5.5 0 0 1 .74.66L2.17 10l3.7 4.17a.5.5 0 0 1-.74.66l-4-4.5a.5.5 0 0 1 0-.66zm9.04-.04a.5.5 0 0 1 .7.04l4 4.5a.5.5 0 0 1 0 .66l-4 4.5a.5.5 0 0 1-.74-.66l3.7-4.17-3.7-4.17a.5.5 0 0 1 .04-.7\"/></svg>",
        "zip": "<svg viewBox=\"0 0 20 20\"><path d=\"M6.98 3c.47 0 .91.18 1.24.51L9.71 5h5.79A2.5 2.5 0 0 1 18 7.5v7a2.5 2.5 0 0 1-2.5 2.5H15v.54c0 .25-.2.46-.46.46h-3.08l-.1-.01a.46.46 0 0 1-.36-.45V17H4.5A2.5 2.5 0 0 1 2 14.5v-9A2.5 2.5 0 0 1 4.5 3zM13 13a1 1 0 0 0-1 1v3h2v-3a1 1 0 0 0-1-1M8.15 7.56A1.5 1.5 0 0 1 7.09 8H3v6.5c0 .83.67 1.5 1.5 1.5H11v-2a2 2 0 1 1 4 0v2h.5c.83 0 1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5H9.7zM13 12h-1.5a.5.5 0 0 1 0-1H13zm1.5-2a.5.5 0 0 1 0 1H13v-1zM13 10h-1.5a.5.5 0 0 1 0-1H13zm1.5-2a.5.5 0 0 1 0 1H13V8zM13 8h-1.5a.5.5 0 0 1 0-1H13zM4.5 4C3.67 4 3 4.67 3 5.5V7h4.09a.5.5 0 0 0 .35-.15L8.79 5.5 7.51 4.22A.8.8 0 0 0 6.98 4z\"/></svg>",
        "zoom-mas": "<svg viewBox=\"0 0 20 20\"><path d=\"M8.5 5.5c.28 0 .5.22.5.5v2h2a.5.5 0 0 1 0 1H9v2a.5.5 0 0 1-1 0V9H6a.5.5 0 0 1 0-1h2V6c0-.28.22-.5.5-.5m0-3.5a6.5 6.5 0 0 1 4.94 10.73l3.41 3.42a.5.5 0 0 1-.63.76l-.07-.06-3.42-3.41A6.5 6.5 0 1 1 8.5 2m0 1a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11\"/></svg>",
        "zoom-menos": "<svg viewBox=\"0 0 20 20\"><path d=\"M11 8a.5.5 0 0 1 0 1H6a.5.5 0 0 1 0-1zM8.5 2a6.5 6.5 0 0 1 4.94 10.73l3.41 3.42a.5.5 0 0 1-.63.76l-.07-.06-3.42-3.41A6.5 6.5 0 1 1 8.5 2m0 1a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11\"/></svg>"
    });
})();
