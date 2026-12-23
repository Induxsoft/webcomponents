/*!
 * InduxsoftOffice · parte 20-ribbon: barra de título (marca, acceso rápido, título, búsqueda, extremo derecho),
 * fila de pestañas (Archivo, normales, contextuales, contraer), cinta adaptable con todos los controles del contrato
 * §4.3, información sobre herramientas enriquecida, KeyTips (Alt / F10), teclado y foco (F6).
 * Contrato: docs/office/contrato-0.1.md §3, §4, §5.3, §6, §11, §12, §15. Basada en la cinta de Códice XML Reports.
 */
(function ()
{
    'use strict';
    if (typeof window === 'undefined' || !window.InduxsoftOffice) return;
    var NS = window.InduxsoftOffice;
    var d = document, w = window;

    var SIZES = ['large', 'medium', 'small'];
    var ROWS = 3;                       // filas por columna dentro de un grupo
    var TIP_DELAY = 500;                // retardo de la descripción emergente (ms)

    // Paleta tipo Office: colores del tema (10) con 5 tonos cada uno, y colores estándar.
    var THEME = ['ffffff', '000000', 'e8e8e8', '0e2841', '156082', 'e97132', '196b24', '0f9ed5', 'a02b93', '4ea72e'];
    var STANDARD = ['c00000', 'ff0000', 'ffc000', 'ffff00', '92d050', '00b050', '00b0f0', '0070c0', '002060', '7030a0'];
    var COLOR_NAMES = { c00000: 'Rojo oscuro', ff0000: 'Rojo', ffc000: 'Naranja', ffff00: 'Amarillo', '92d050': 'Verde claro', '00b050': 'Verde',
        '00b0f0': 'Azul claro', '0070c0': 'Azul', '002060': 'Azul oscuro', '7030a0': 'Púrpura', ffffff: 'Blanco', '000000': 'Negro' };
    function shade(hex, f)
    {
        var n = parseInt(hex, 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
        else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
        return [r, g, b].map(function (x) { return ('0' + Math.round(x).toString(16)).slice(-2); }).join('');
    }
    function normHex(v)
    {
        var s = String(v == null ? '' : v).trim().replace(/^#/, '');
        if (/^[0-9a-f]{8}$/i.test(s)) s = s.slice(2);
        if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
        return /^[0-9a-f]{6}$/i.test(s) ? '#' + s.toLowerCase() : null;
    }
    function strip(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); }
    function argKey(a) { return a === undefined ? '' : ':' + (typeof a === 'object' ? JSON.stringify(a) : String(a)); }
    function ctlId(c) { return c.id || (c.command ? c.command + argKey(c.arg) : null); }

    InduxsoftOffice._module('ribbon', 20, function install(app, def, api)
    {
        var h = api.h, icon = api.icon, val = api.val, isFn = api.isFn;
        var commands = app.commands;
        var top = api.regions.top;
        var ribbonDef = normRibbon(def.ribbon);
        var tipOf = new WeakMap();          // elemento -> () => {title, description, shortcut}
        var controls = {};                  // id -> [C]
        var allControls = [];               // C de todas las pestañas
        var tabs = [];                      // T: { t, id, set, btn, panel, groups:[G], visible }
        var sets = [];                      // conjuntos contextuales: { s, el, label, tabs:[T], visible }
        var activeId = null;
        var collapsed = !!api.store.get('ribbon.collapsed', !!ribbonDef.collapsed);
        var popped = false;
        var qatPrefs = api.store.get('qat', null) || { hide: [], below: false };
        if (!Array.isArray(qatPrefs.hide)) qatPrefs.hide = [];
        var myBindings = {};                // combo|comando -> { alive }
        var built = false;
        var booted = false;                 // true cuando createApp ya devolvió (primer refresco)

        function normRibbon(r)
        {
            if (Array.isArray(r)) r = { tabs: r };
            r = r || {};
            return { tabs: r.tabs || [], contextual: r.contextual || [], collapsed: r.collapsed, simplified: r.simplified };
        }
        function cmdMeta(id) { return id ? commands.meta(id) : {}; }
        function ctxFor(C, source) { return api.ctx({ source: source || 'ribbon', control: C ? ctlRef(C) : null }); }
        function ctlRef(C) { return { id: C.id, type: C.type, el: C.el, def: C.c }; }

        // ================================================================== estructura
        var markEl = h('div', { class: 'ox-app-mark', 'aria-hidden': 'true', 'data-ox-id': 'app-mark' });
        var qatEl = h('div', { class: 'ox-qat', role: 'toolbar', 'aria-label': 'Barra de herramientas de acceso rápido', 'data-ox-id': 'qat' });
        var titleEl = h('div', { class: 'ox-title', 'data-ox-id': 'title' });
        var searchEl = null, searchInput = null;
        var endEl = h('div', { class: 'ox-titlebar-end', 'data-ox-id': 'title-end' });
        var leftEl = h('div', { class: 'ox-titlebar-start' }, markEl, qatEl);
        var centerEl = h('div', { class: 'ox-titlebar-center' });
        var titlebar = h('div', { class: 'ox-titlebar', 'data-ox-id': 'titlebar' }, leftEl, centerEl, endEl);

        var fileBtn = h('button', { class: 'ox-tab ox-tab-file', type: 'button', 'data-ox-id': 'tab-file', 'aria-haspopup': 'true' }, (def.backstage && def.backstage.title) || 'Archivo');
        var tablist = h('div', { class: 'ox-tablist', role: 'tablist', 'aria-label': 'Cinta de opciones' });
        var moreBtn = h('button', { class: 'ox-tab ox-tab-more', type: 'button', 'data-ox-id': 'tab-more', 'aria-haspopup': 'menu', 'aria-expanded': 'false', hidden: true }, 'Más', icon('chev-abajo', 12));
        var pinBtn = h('button', { class: 'ox-ribbon-pin', type: 'button', 'data-ox-id': 'ribbon-toggle' });
        var tabrow = h('div', { class: 'ox-tabrow', 'data-ox-id': 'tabrow' }, fileBtn, tablist, moreBtn, h('div', { class: 'ox-tabrow-fill' }), pinBtn);
        var panelHost = h('div', { class: 'ox-ribbon-panels' });
        var card = h('div', { class: 'ox-ribbon-card', 'data-ox-id': 'ribbon' }, panelHost);
        var qatBelow = h('div', { class: 'ox-qat-below', hidden: true });
        var ribbonEl = h('div', { class: 'ox-ribbon' }, titlebar, tabrow, card, qatBelow);
        top.append(ribbonEl);
        if (!ribbonDef.tabs.length && !ribbonDef.contextual.length) { tabrow.hidden = true; card.hidden = true; }

        // ------------------------------------------------------------------ marca
        (function ()
        {
            var m = def.appMark;
            if (!m) { markEl.hidden = true; return; }
            if (typeof m === 'string') m = { text: m };
            if (m.color) markEl.style.background = m.color;
            if (m.src) { markEl.classList.add('has-img'); markEl.append(h('img', { src: m.src, alt: '' })); }
            else if (m.icon) markEl.append(icon(m.icon, 16));
            else markEl.textContent = String(m.text || '').slice(0, 3);
            if (m.text && String(m.text).length > 2) markEl.classList.add('is-wide');
        })();

        // ------------------------------------------------------------------ búsqueda
        if (def.search)
        {
            var sd = def.search === true ? {} : def.search;
            searchInput = h('input', { class: 'ox-search-input', type: 'search', placeholder: sd.placeholder || 'Buscar (Alt+Q)', 'aria-label': sd.label || 'Buscar', spellcheck: 'false', autocomplete: 'off', 'data-ox-id': 'search', 'aria-keyshortcuts': 'Alt+Q' });
            searchEl = h('div', { class: 'ox-search' }, icon('buscar', 16), searchInput);
            searchInput.addEventListener('keydown', function (e)
            {
                if (e.key === 'Enter') { e.preventDefault(); var txt = searchInput.value; if (sd.command) commands.run(sd.command, txt, { source: 'ribbon', control: { id: 'search', type: 'search', el: searchInput, def: sd } }); }
                else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); searchInput.value = ''; searchInput.blur(); }
            });
            centerEl.append(searchEl);
            leftEl.append(titleEl);
            titlebar.classList.add('has-search');
        }
        else centerEl.append(titleEl);

        // ------------------------------------------------------------------ extremo derecho
        function buildTitleEnd()
        {
            endEl.replaceChildren();
            (def.titleEnd || []).forEach(function (c)
            {
                if (!c) return;
                var C = { c: c, id: ctlId(c) || api.uid('te'), type: c.type || 'button', dead: false };
                var lab = h('span', { class: 'ox-tb-label' });
                var ic = icon(null, 20);
                var b = h('button', { class: 'ox-tb-btn', type: 'button', 'data-ox-id': C.id }, ic, lab);
                C.el = b;
                b.addEventListener('click', function ()
                {
                    if (c.items) { openItems(C, c.items, b, false); return; }
                    runCmd(C, c.command, c.arg, 'ribbon');
                });
                if (c.items) b.setAttribute('aria-haspopup', 'menu');
                C.update = function ()
                {
                    var m = cmdMeta(c.command), label = c.label || m.label || '';
                    lab.textContent = c.showLabel === false ? '' : label;
                    lab.hidden = !lab.textContent;
                    b.setAttribute('aria-label', label);
                    setIcon(ic, c.icon !== undefined ? c.icon : m.icon);
                    var st = stateOf(C);
                    b.disabled = !st.enabled;
                    b.hidden = !st.visible;
                };
                tipOf.set(b, function () { return tipData(C); });
                endEl.append(b);
                if (booted) C.update();
                titleEndCtls.push(C);
            });
        }
        var titleEndCtls = [];

        // ================================================================== estado de controles
        function stateOf(C, argOverride)
        {
            var c = C.c, ctx = ctxFor(C), arg = argOverride !== undefined ? argOverride : c.arg;
            var st = c.command ? commands.state(c.command, arg, ctx) : null;
            var en;
            if (c.enabled !== undefined) en = !!val(c.enabled, ctx);
            else if (c.command) en = st.exists && st.enabled;
            else if (c.items) en = anyEnabled(c.items, ctx);
            else en = true;
            if (c.command && !st.exists) en = false;
            var ch = c.checked !== undefined ? !!val(c.checked, ctx) : (st ? st.checked : false);
            var vis = c.visible !== undefined ? !!val(c.visible, ctx) : true;
            var v;
            if (isFn(c.value)) v = val(c.value, ctx);
            else if (typeof c.value === 'string' && commands.has(c.value)) v = commands.state(c.value, undefined, ctx).value;
            else if (st && st.value !== undefined) v = st.value;
            else v = c.value;
            return { enabled: en, checked: ch, visible: vis, value: v, exists: st ? st.exists : true };
        }
        function anyEnabled(items, ctx)
        {
            var list = val(items, ctx) || [];
            return list.some(function (x)
            {
                if (!x || x === '-' || x.type === 'header' || x.type === 'separator') return false;
                if (x.enabled !== undefined) return !!val(x.enabled, ctx);
                if (x.items) return true;
                if (x.command) return commands.state(x.command, x.arg).enabled;
                return isFn(x.run);
            });
        }
        function labelOf(C) { var c = C.c; return c.label || cmdMeta(c.command).label || (C.type === 'gallery' ? ((C.group && C.group.g.label) || 'Galería') : '') || c.command || ''; }
        function iconOf(C) { var c = C.c; return c.icon !== undefined ? c.icon : cmdMeta(c.command).icon; }
        function shortcutOf(C) { var c = C.c; return c.shortcut || cmdMeta(c.command).shortcut || ''; }
        function tipData(C)
        {
            var c = C.c, t = c.tooltip, m = cmdMeta(c.command);
            var o = { title: labelOf(C), description: m.description || '', shortcut: shortcutOf(C) };
            if (typeof t === 'string') o.description = t;
            else if (t && typeof t === 'object') { if (t.title) o.title = t.title; if (t.description) o.description = t.description; if (t.image) o.image = t.image; }
            return o;
        }
        function setIcon(span, name)
        {
            if (!span) return;
            if (span._ico === name) return;
            span._ico = name;
            var u = name ? NS.icons.url(name) : '';
            span.classList.toggle('ox-ico-missing', !!name && !u);
            if (u) span.style.setProperty('--ico', u); else span.style.removeProperty('--ico');
            span.classList.toggle('ox-ico-color', !!u && NS.icons.isColor(name));
            span.classList.toggle('ox-ico-none', !name);
        }
        function setIcoSize(span, n)
        {
            if (!span) return;
            span.classList.remove('ox-ico-12', 'ox-ico-16', 'ox-ico-20', 'ox-ico-24', 'ox-ico-32');
            span.classList.add('ox-ico-' + n);
        }

        // ================================================================== ejecutar
        function runCmd(C, cmd, arg, source)
        {
            if (!cmd) return Promise.resolve();
            hideTip();
            var p = commands.run(cmd, arg, { source: source || 'ribbon', control: C ? ctlRef(C) : null });
            afterRun();
            return p;
        }
        function afterRun()
        {
            if (flyout) flyout.close();
            if (popped) setPopped(false);
        }

        // ================================================================== menús
        /** Copia los elementos y asigna keytips de una letra a los que no traen (para mostrar globos). */
        function withKeytips(items, ctx)
        {
            var list = val(items, ctx) || [];
            var used = {};
            list.forEach(function (x) { if (x && x.keytip) used[strip(x.keytip)] = 1; });
            return list.map(function (x)
            {
                if (!x || typeof x !== 'object' || x.type === 'header' || x.type === 'separator') return x;
                var y = Object.assign({}, x);
                if (y.items) y.items = withKeytips(y.items, ctx);
                if (!y.keytip)
                {
                    var lab = strip(y.label || cmdMeta(y.command).label || ''), k = null;
                    for (var i = 0; i < lab.length && !k; i++) { var ch = lab.charAt(i); if (/[A-Z0-9]/.test(ch) && !used[ch]) k = ch; }
                    for (var n = 1; n <= 9 && !k; n++) if (!used[String(n)]) k = String(n);
                    if (k) { used[k] = 1; y.keytip = k; }
                }
                return y;
            });
        }
        var menuHandle = null;
        function openItems(C, items, anchor, viaKey, focusFirst)
        {
            if (menuHandle && anchor.classList.contains('is-open')) { menuHandle.closeAll(); menuHandle = null; return; }
            hideTip();
            var ctx = ctxFor(C);
            var list = viaKey ? withKeytips(items, ctx) : items;
            var parentFly = flyout;
            anchor.setAttribute('aria-expanded', 'true');
            menuHandle = api.openMenu(list, anchor, {
                source: viaKey ? 'keytip' : 'ribbon', ctx: { control: ctlRef(C) }, focusFirst: !!(viaKey || focusFirst),
                className: viaKey ? 'ox-kt-show' : null,
                onClose: function () { anchor.setAttribute('aria-expanded', 'false'); menuHandle = null; restoreFocus(anchor); }
            });
            if (menuHandle && menuHandle.el)
            {
                // Al elegir un elemento, cerrar también la cinta emergente o el grupo plegado.
                menuHandle.el.addEventListener('click', function (e)
                {
                    var b = e.target.closest('.ox-menu-item');
                    if (b && !b.disabled && b.getAttribute('aria-haspopup') !== 'menu') setTimeout(function () { if (flyout === parentFly) afterRun(); }, 0);
                });
            }
            return menuHandle;
        }

        /** Al cerrar un menú o flotante, si el foco quedó en el aire, vuelve al control que lo abrió. */
        function restoreFocus(anchor)
        {
            setTimeout(function ()
            {
                var a = d.activeElement;
                if (a && a !== d.body && a.isConnected) return;
                if (!anchor || !anchor.isConnected || anchor.closest('[hidden]')) return;
                var f = anchor.matches('button, input, select') ? anchor : (anchor.querySelector('input, button:not([tabindex="-1"])') || anchor.querySelector('button'));
                if (f && !f.disabled) f.focus({ preventScroll: true });
            }, 0);
        }

        // ------------------------------------------------------------------ flotantes propios (galería, paleta)
        function openPopup(el, anchor, o)
        {
            o = o || {};
            api.closeAllPopups();
            hideTip();
            var closed = false;
            el.classList.add('ox-rb-pop');
            api.place(el, anchor, { place: 'below', align: o.align, container: api.regions.overlay });
            anchor.classList.add('is-open');
            anchor.setAttribute('aria-expanded', 'true');
            var undo = api.dismissOnOutside(el, function () { handle.close(); }, [anchor]);
            var unreg;
            var handle = {
                el: el,
                close: function ()
                {
                    if (closed) return; closed = true;
                    undo(); el.remove(); unreg();
                    anchor.classList.remove('is-open');
                    anchor.setAttribute('aria-expanded', 'false');
                    restoreFocus(anchor);
                    if (o.onClose) o.onClose();
                },
                closeAll: function () { handle.close(); }
            };
            unreg = api.registerPopup(handle);
            return handle;
        }

        // ================================================================== controles
        /**
         * Crea el objeto de control C = { c, id, type, el, update(), setLevel(n), slot(), targets(), focusEl }.
         * o.inRow: dentro de un stack de fila (botones solo ícono, sin etiqueta visible en campos).
         */
        function buildControl(c, o)
        {
            o = o || {};
            if (typeof c === 'string') c = c === '-' || c === '|' ? { type: 'separator' } : { command: c };
            var type = c.type || 'button';
            var C = { c: c, type: type, id: ctlId(c) || api.uid('ctl'), level: 0, inRow: !!o.inRow, dead: false, children: [], tab: o.tab, group: o.group };
            C.baseSize = SIZES.indexOf(c.size) >= 0 ? c.size : (type === 'color' ? 'small' : 'medium');
            if (o.inRow && (type === 'button' || type === 'toggle' || type === 'menu' || type === 'split' || type === 'color')) C.baseSize = 'small';
            C.size = C.baseSize;
            var f = BUILD[type];
            if (!f) { api.warn('tipo de control desconocido: ' + type); f = BUILD.label; }
            f(C);
            if (C.el && !C.el.hasAttribute('data-ox-id')) C.el.setAttribute('data-ox-id', C.id);
            if (C.el) C.el.classList.add('ox-rb-ctl');
            C.setLevel = C.setLevel || function () { };
            C.slot = C.slot || function () { return 'row'; };
            C.targets = C.targets || function () { return []; };
            (controls[C.id] = controls[C.id] || []).push(C);
            allControls.push(C);
            regShortcut(C);
            return C;
        }
        function sizeFor(C, lvl)
        {
            if (C.inRow) return 'small';
            var i = SIZES.indexOf(C.baseSize) + (lvl >= 2 ? 2 : lvl);
            var s = SIZES[Math.min(2, i)];
            if (s === 'small' && !iconOf(C) && C.type !== 'color') s = 'medium';
            return s;
        }
        function regShortcut(C)
        {
            var c = C.c;
            if (!c.shortcut || !c.command) return;
            var combo = api.normCombo(c.shortcut);
            var cd = commands.get(c.command);
            if (cd && cd.shortcut && api.normCombo(cd.shortcut) === combo) return;
            var key = combo + '|' + c.command + argKey(c.arg);
            if (myBindings[key]) { myBindings[key].owners.push(C); return; }
            var rec = myBindings[key] = { owners: [C] };
            api.shortcuts.add(c.shortcut, c.command, c.arg, {
                source: 'ribbon',
                when: function () { return rec.owners.some(function (x) { return !x.dead; }); }
            });
        }
        /** Botón genérico con ícono y texto. */
        function mkButton(C, cls, extra)
        {
            var ic = icon(null, 16);
            var lab = h('span', { class: 'ox-rb-label' });
            var b = h('button', Object.assign({ class: 'ox-rb ' + (cls || ''), type: 'button' }, extra || {}), ic, lab);
            b._ic = ic; b._lab = lab;
            tipOf.set(b, function () { return tipData(C); });
            return b;
        }
        function paintButton(C, b, size, withCaret)
        {
            var lab = labelOf(C);
            b._lab.textContent = lab;
            if (withCaret && !b._caret) { b._caret = h('span', { class: 'ox-caret', 'aria-hidden': 'true' }); }
            if (b._caret) { if (size === 'large') b._lab.append(b._caret); else b.append(b._caret); }
            setIcon(b._ic, iconOf(C));
            setIcoSize(b._ic, size === 'large' ? 32 : 16);
            b.setAttribute('aria-label', lab);
            var sc = shortcutOf(C);
            if (sc) b.setAttribute('aria-keyshortcuts', sc); else b.removeAttribute('aria-keyshortcuts');
        }
        function setSizeClass(el, size)
        {
            el.classList.remove('ox-sz-large', 'ox-sz-medium', 'ox-sz-small');
            el.classList.add('ox-sz-' + size);
        }

        var BUILD = {};

        // --- button / toggle -------------------------------------------------------------------
        BUILD.button = function (C)
        {
            var c = C.c, b = mkButton(C, 'ox-rb-btn');
            C.el = b; C.focusEl = b;
            if (C.type === 'toggle') b.setAttribute('aria-pressed', 'false');
            b.addEventListener('click', function () { runCmd(C, c.command, c.arg, 'ribbon'); });
            C.setLevel = function (lvl) { C.level = lvl; C.size = sizeFor(C, lvl); setSizeClass(b, C.size); paintButton(C, b, C.size); };
            C.slot = function () { return C.size === 'large' ? 'tall' : 'row'; };
            C.update = function ()
            {
                var st = stateOf(C);
                b.disabled = !st.enabled;
                var showChk = C.type === 'toggle' || (c.checked !== undefined);
                b.classList.toggle('is-checked', st.checked && (showChk || st.checked));
                if (C.type === 'toggle') b.setAttribute('aria-pressed', st.checked ? 'true' : 'false');
                if (b._lab.textContent !== labelOf(C) || b._ic._ico !== iconOf(C)) paintButton(C, b, C.size);
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: b, key: c.keytip, C: C, act: function () { runCmd(C, c.command, c.arg, 'keytip'); } }]; };
            C.setLevel(0);
        };
        BUILD.toggle = BUILD.button;

        function setVis(C, v)
        {
            var was = !C.el.hidden;
            C.el.hidden = !v;
            return was !== !!v;
        }

        // --- checkbox --------------------------------------------------------------------------
        BUILD.checkbox = function (C)
        {
            var c = C.c;
            var box = h('span', { class: 'ox-rb-box', 'aria-hidden': 'true' }, icon('check', 12));
            var lab = h('span', { class: 'ox-rb-label' });
            var b = h('button', { class: 'ox-rb ox-rb-check ox-sz-medium', type: 'button', role: 'checkbox', 'aria-checked': 'false' }, box, lab);
            tipOf.set(b, function () { return tipData(C); });
            C.el = b; C.focusEl = b;
            b.addEventListener('click', function () { runCmd(C, c.command, c.arg, 'ribbon'); });
            C.update = function ()
            {
                var st = stateOf(C);
                b.disabled = !st.enabled;
                b.setAttribute('aria-checked', st.checked ? 'true' : 'false');
                b.classList.toggle('is-checked', st.checked);
                lab.textContent = labelOf(C);
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: b, key: c.keytip, C: C, act: function () { runCmd(C, c.command, c.arg, 'keytip'); } }]; };
        };

        // --- menu ------------------------------------------------------------------------------
        BUILD.menu = function (C)
        {
            var c = C.c, b = mkButton(C, 'ox-rb-btn ox-rb-menu', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
            C.el = b; C.focusEl = b;
            b.addEventListener('click', function (e) { openItems(C, c.items || [], b, false, e.detail === 0); });
            b.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); openItems(C, c.items || [], b, false, true); } });
            C.setLevel = function (lvl) { C.level = lvl; C.size = sizeFor(C, lvl); setSizeClass(b, C.size); paintButton(C, b, C.size, true); };
            C.slot = function () { return C.size === 'large' ? 'tall' : 'row'; };
            C.update = function ()
            {
                var st = stateOf(C);
                b.disabled = !st.enabled;
                if (b._lab.firstChild && b._lab.firstChild.nodeValue !== labelOf(C)) paintButton(C, b, C.size, true);
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: b, key: c.keytip, C: C, act: function () { openItems(C, c.items || [], b, true); } }]; };
            C.setLevel(0);
        };

        // --- split -----------------------------------------------------------------------------
        BUILD.split = function (C)
        {
            var c = C.c;
            var main = mkButton(C, 'ox-rb-split-main');
            var arrow = h('button', { class: 'ox-rb ox-rb-split-arrow', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', tabindex: '-1' }, h('span', { class: 'ox-caret', 'aria-hidden': 'true' }));
            var wrap = h('div', { class: 'ox-rb-split' }, main, arrow);
            tipOf.set(arrow, function () { var t = tipData(C); return { title: t.title, description: t.description || 'Más opciones', shortcut: t.shortcut }; });
            C.el = wrap; C.focusEl = main;
            main.addEventListener('click', function () { runCmd(C, c.command, c.arg, 'ribbon'); });
            arrow.addEventListener('click', function (e) { openItems(C, c.items || [], wrap, false, e.detail === 0); });
            main.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); openItems(C, c.items || [], wrap, false, true); } });
            C.setLevel = function (lvl)
            {
                C.level = lvl; C.size = sizeFor(C, lvl); setSizeClass(wrap, C.size); setSizeClass(main, C.size);
                paintButton(C, main, C.size);
                if (C.size === 'large') arrow.prepend(main._lab); else main.append(main._lab);
                arrow.setAttribute('aria-label', labelOf(C) + ': más opciones');
            };
            C.slot = function () { return C.size === 'large' ? 'tall' : 'row'; };
            C.update = function ()
            {
                var st = stateOf(C);
                main.disabled = !st.enabled;
                arrow.disabled = !anyEnabled(c.items || [], ctxFor(C)) && !st.enabled;
                wrap.classList.toggle('is-disabled', main.disabled && arrow.disabled);
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: wrap, key: c.keytip, C: C, act: function () { openItems(C, c.items || [], wrap, true); } }]; };
            C.setLevel(0);
        };

        // --- color -----------------------------------------------------------------------------
        BUILD.color = function (C)
        {
            var c = C.c;
            var current = normHex(c.value) || '#c00000';
            var bar = h('span', { class: 'ox-rb-colorbar' });
            var main = mkButton(C, 'ox-rb-split-main ox-rb-colormain');
            main._ic.after(bar);
            var icoWrap = h('span', { class: 'ox-rb-colorico' });
            main.insertBefore(icoWrap, main._ic); icoWrap.append(main._ic, bar);
            var arrow = h('button', { class: 'ox-rb ox-rb-split-arrow', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', tabindex: '-1' }, h('span', { class: 'ox-caret', 'aria-hidden': 'true' }));
            var wrap = h('div', { class: 'ox-rb-split ox-rb-color' }, main, arrow);
            tipOf.set(arrow, function () { var t = tipData(C); return { title: t.title, description: 'Elegir otro color' }; });
            C.el = wrap; C.focusEl = main;
            var paint = function () { bar.style.background = current; main.dataset.value = current; };
            paint();
            main.addEventListener('click', function () { runCmd(C, c.command, current, 'ribbon'); });
            var open = function (viaKey)
            {
                if (arrow.classList.contains('is-open')) { api.closeAllPopups(); return; }
                var pop = colorPalette(c.palette, current, function (hex)
                {
                    current = hex; paint(); hd.close();
                    runCmd(C, c.command, hex, viaKey ? 'keytip' : 'ribbon');
                }, labelOf(C));
                var hd = openPopup(pop, wrap, {});
                setTimeout(function () { var f = pop.querySelector('.ox-swatch.is-checked') || pop.querySelector('.ox-swatch'); if (f && (viaKey || viaKey === 0)) f.focus(); }, 0);
            };
            arrow.addEventListener('click', function (e) { open(e.detail === 0 ? 0 : false); });
            main.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); open(0); } });
            C.setLevel = function (lvl)
            {
                C.level = lvl; C.size = sizeFor(C, lvl); setSizeClass(wrap, C.size); setSizeClass(main, C.size);
                paintButton(C, main, C.size);
                if (C.size === 'large') arrow.prepend(main._lab); else main.append(main._lab);
                arrow.setAttribute('aria-label', labelOf(C) + ': elegir color');
            };
            C.slot = function () { return C.size === 'large' ? 'tall' : 'row'; };
            C.update = function ()
            {
                var st = stateOf(C, current);
                var v = normHex(st.value);
                if (v && v !== current) { current = v; paint(); }
                main.disabled = !st.enabled; arrow.disabled = !st.enabled;
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: wrap, key: c.keytip, C: C, act: function () { open(true); } }]; };
            C.setLevel(0);
        };

        function colorPalette(kind, current, onPick, label)
        {
            var pop = h('div', { class: 'ox-menu ox-palette', role: 'dialog', 'aria-label': label || 'Colores' });
            var grids = [];
            var sw = function (hex, title)
            {
                var hx = '#' + hex;
                var b = h('button', { class: 'ox-swatch' + (hx === current ? ' is-checked' : ''), type: 'button', title: title || hx, 'aria-label': title || hx, 'data-color': hx, style: { background: hx }, tabindex: '-1' });
                b.addEventListener('click', function () { onPick(hx); });
                return b;
            };
            var addGrid = function (title, list, cls)
            {
                if (title) pop.append(h('div', { class: 'ox-palette-title' }, title));
                var g = h('div', { class: 'ox-swatches' + (cls ? ' ' + cls : '') });
                list.forEach(function (x) { g.append(sw(x[0], x[1])); });
                pop.append(g); grids.push(g);
            };
            if (Array.isArray(kind))
                addGrid('Colores', kind.map(function (x) { var n = normHex(x) || '#000000'; return [n.slice(1), n]; }));
            else
            {
                if (kind !== 'estandar')
                {
                    addGrid('Colores del tema', THEME.map(function (x) { return [x, COLOR_NAMES[x] || ('#' + x)]; }));
                    var tints = [];
                    [0.8, 0.6, 0.4, -0.25, -0.5].forEach(function (f, i)
                    {
                        THEME.forEach(function (x)
                        {
                            var ff = x === 'ffffff' ? -[0.05, 0.15, 0.25, 0.35, 0.5][i] : (x === '000000' && f < 0 ? -f / 2 + 0.25 : f);
                            if (x === '000000' && f > 0) ff = [0.5, 0.35, 0.25, 0.15, 0.05][i];
                            var r = shade(x, ff);
                            tints.push([r, '#' + r]);
                        });
                    });
                    addGrid(null, tints, 'ox-swatches-tints');
                }
                addGrid('Colores estándar', STANDARD.map(function (x) { return [x, COLOR_NAMES[x] || ('#' + x)]; }));
            }
            pop.append(h('div', { class: 'ox-menu-sep' }));
            var native = h('input', { type: 'color', class: 'ox-color-native', value: current || '#000000', tabindex: '-1', 'aria-hidden': 'true' });
            native.addEventListener('change', function () { onPick(native.value.toLowerCase()); });
            var more = h('button', { class: 'ox-menu-item ox-palette-more', type: 'button' }, h('span', { class: 'ox-menu-icon' }, icon('color-fondo', 16)), h('span', { class: 'ox-menu-text' }, h('span', { class: 'ox-menu-label' }, 'Más colores…')));
            more.addEventListener('click', function () { if (native.showPicker) { try { native.showPicker(); return; } catch (e) { } } native.click(); });
            pop.append(more, native);
            // Flechas entre muestras (10 columnas).
            pop.addEventListener('keydown', function (e)
            {
                var all = Array.prototype.slice.call(pop.querySelectorAll('.ox-swatch'));
                var i = all.indexOf(d.activeElement);
                if (i < 0) { if (e.key === 'ArrowDown') { e.preventDefault(); all[0] && all[0].focus(); } return; }
                var n = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 10, ArrowUp: -10 }[e.key];
                if (n) { e.preventDefault(); var j = i + n; if (j >= all.length) { more.focus(); return; } if (j >= 0) all[j].focus(); }
                else if (e.key === 'Home') { e.preventDefault(); all[0].focus(); }
            });
            more.addEventListener('keydown', function (e) { if (e.key === 'ArrowUp') { e.preventDefault(); var a = pop.querySelectorAll('.ox-swatch'); a[a.length - 1].focus(); } });
            return pop;
        }

        // --- combo -----------------------------------------------------------------------------
        function fieldLabel(C)
        {
            if (C.inRow || C.c.showLabel === false) return null;
            return h('label', { class: 'ox-rb-flabel' });
        }
        BUILD.combo = function (C)
        {
            var c = C.c;
            var input = h('input', { class: 'ox-rb-input', type: 'text', spellcheck: 'false', autocomplete: 'off', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', style: { width: (c.width || 120) + 'px' } });
            if (c.editable === false) { input.readOnly = true; input.classList.add('is-readonly'); }
            var arrow = h('button', { class: 'ox-rb-drop', type: 'button', tabindex: '-1', 'aria-label': 'Abrir lista' }, icon('chev-abajo', 12));
            var box = h('div', { class: 'ox-rb-field' }, input, arrow);
            var lab = fieldLabel(C);
            var wrap = h('div', { class: 'ox-rb-combo' }, lab, box);
            tipOf.set(wrap, function () { return tipData(C); });
            C.el = wrap; C.focusEl = input;
            var last = '';
            var commit = function (v)
            {
                v = String(v == null ? '' : v).trim();
                input.value = v;
                if (v === '' || v === last) return;
                last = v;
                runCmd(C, c.command, v, 'ribbon');
            };
            var openList = function (focusFirst)
            {
                if (box.classList.contains('is-open')) { api.closeAllPopups(); return; }
                var opts = val(c.options, ctxFor(C)) || [];
                var cur = input.value;
                var items = opts.map(function (op)
                {
                    var v = Array.isArray(op) ? op[0] : op, t = Array.isArray(op) ? op[1] : op;
                    return { label: String(t), checked: String(v) === cur, run: function () { commit(v); input.focus(); } };
                });
                var hd = openItems(C, items, box, false, focusFirst);
                if (hd && hd.el) { hd.el.classList.add('ox-rb-list'); hd.el.style.minWidth = Math.max(box.offsetWidth, 80) + 'px'; input.setAttribute('aria-expanded', 'true'); var ck = hd.el.querySelector('.is-checked'); if (ck) ck.scrollIntoView({ block: 'nearest' }); }
            };
            arrow.addEventListener('click', function () { openList(false); });
            input.addEventListener('click', function () { if (input.readOnly) openList(false); });
            input.addEventListener('focus', function () { if (!input.readOnly) input.select(); });
            input.addEventListener('change', function () { commit(input.value); });
            input.addEventListener('keydown', function (e)
            {
                if (e.key === 'Enter') { e.preventDefault(); commit(input.value); }
                else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); input.value = last; input.blur(); }
                else if (e.key === 'ArrowDown' && e.altKey || (e.key === 'ArrowDown' && input.readOnly)) { e.preventDefault(); e.stopPropagation(); openList(true); }
                else if (e.key === 'F4') { e.preventDefault(); openList(true); }
            });
            C.setLevel = function (lvl) { C.level = lvl; if (lab) lab.hidden = lvl >= 2; };
            C.update = function ()
            {
                var st = stateOf(C);
                input.disabled = !st.enabled; arrow.disabled = !st.enabled;
                wrap.classList.toggle('is-disabled', !st.enabled);
                var label = labelOf(C);
                input.setAttribute('aria-label', label);
                if (lab && lab.textContent !== label) lab.textContent = label;
                if (d.activeElement !== input)
                {
                    var v = st.value == null ? '' : String(st.value);
                    input.value = v; last = v;
                }
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: box, key: c.keytip, C: C, act: function () { input.focus(); input.select(); } }]; };
        };

        // --- select ----------------------------------------------------------------------------
        BUILD.select = function (C)
        {
            var c = C.c;
            var sel = h('select', { class: 'ox-rb-select', style: { width: (c.width || 100) + 'px' } });
            var lab = fieldLabel(C);
            var wrap = h('div', { class: 'ox-rb-combo' }, lab, sel);
            tipOf.set(wrap, function () { return tipData(C); });
            C.el = wrap; C.focusEl = sel;
            var sig = '';
            var fill = function ()
            {
                var opts = val(c.options, ctxFor(C)) || [];
                var s = JSON.stringify(opts);
                if (s === sig) return; sig = s;
                sel.replaceChildren();
                opts.forEach(function (op) { var v = Array.isArray(op) ? op[0] : op, t = Array.isArray(op) ? op[1] : op; sel.append(h('option', { value: String(v) }, String(t))); });
            };
            sel.addEventListener('change', function () { runCmd(C, c.command, sel.value, 'ribbon'); });
            C.setLevel = function (lvl) { C.level = lvl; if (lab) lab.hidden = lvl >= 2; };
            C.update = function ()
            {
                fill();
                var st = stateOf(C);
                sel.disabled = !st.enabled;
                var label = labelOf(C);
                sel.setAttribute('aria-label', label);
                if (lab && lab.textContent !== label) lab.textContent = label;
                var v = st.value == null ? '' : String(st.value);
                if (d.activeElement !== sel && sel.value !== v) sel.value = v;
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: sel, key: c.keytip, C: C, act: function () { sel.focus(); } }]; };
        };

        // --- spin ------------------------------------------------------------------------------
        BUILD.spin = function (C)
        {
            var c = C.c;
            var input = h('input', { class: 'ox-rb-input', type: 'text', inputmode: 'decimal', role: 'spinbutton', spellcheck: 'false', autocomplete: 'off', style: { width: (c.width || 64) + 'px' } });
            var up = h('button', { class: 'ox-rb-spinbtn', type: 'button', tabindex: '-1', 'aria-label': 'Aumentar' }, icon('chev-arriba', 12));
            var dn = h('button', { class: 'ox-rb-spinbtn', type: 'button', tabindex: '-1', 'aria-label': 'Disminuir' }, icon('chev-abajo', 12));
            var unit = c.unit ? h('span', { class: 'ox-rb-unit' }) : null;
            var box = h('div', { class: 'ox-rb-field ox-rb-spinbox' }, input, unit, h('span', { class: 'ox-rb-spinbtns' }, up, dn));
            var lab = fieldLabel(C);
            var wrap = h('div', { class: 'ox-rb-combo ox-rb-spin' }, lab, box);
            tipOf.set(wrap, function () { return tipData(C); });
            C.el = wrap; C.focusEl = input;
            var last = '';
            var step = Number(c.step) || 1;
            var decs = (String(step).split('.')[1] || '').length;
            var clamp = function (n)
            {
                if (c.min !== undefined && n < c.min) n = c.min;
                if (c.max !== undefined && n > c.max) n = c.max;
                return Number(n.toFixed(decs));
            };
            var commit = function (n)
            {
                if (!isFinite(n)) { input.value = last; return; }
                n = clamp(n);
                input.value = String(n);
                input.setAttribute('aria-valuenow', String(n));
                if (String(n) === last) return;
                last = String(n);
                runCmd(C, c.command, n, 'ribbon');
            };
            var parse = function () { return parseFloat(String(input.value).replace(',', '.')); };
            var bump = function (k) { var n = parse(); if (!isFinite(n)) n = Number(last) || (c.min || 0); commit(n + k * step); };
            up.addEventListener('click', function () { bump(1); });
            dn.addEventListener('click', function () { bump(-1); });
            input.addEventListener('change', function () { commit(parse()); });
            input.addEventListener('focus', function () { input.select(); });
            input.addEventListener('keydown', function (e)
            {
                if (e.key === 'Enter') { e.preventDefault(); commit(parse()); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); bump(1); }
                else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); bump(-1); }
                else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); input.value = last; input.blur(); }
            });
            if (c.min !== undefined) input.setAttribute('aria-valuemin', c.min);
            if (c.max !== undefined) input.setAttribute('aria-valuemax', c.max);
            C.setLevel = function (lvl) { C.level = lvl; if (lab) lab.hidden = lvl >= 2; };
            C.update = function ()
            {
                var st = stateOf(C);
                input.disabled = up.disabled = dn.disabled = !st.enabled;
                wrap.classList.toggle('is-disabled', !st.enabled);
                var label = labelOf(C);
                input.setAttribute('aria-label', label);
                if (lab && lab.textContent !== label) lab.textContent = label;
                if (unit) unit.textContent = val(c.unit, ctxFor(C)) || '';
                if (d.activeElement !== input)
                {
                    var v = st.value == null ? '' : String(st.value);
                    input.value = v; last = v;
                    if (v !== '') input.setAttribute('aria-valuenow', v);
                }
                return setVis(C, st.visible);
            };
            C.targets = function () { return [{ el: box, key: c.keytip, C: C, act: function () { input.focus(); input.select(); } }]; };
        };

        // --- gallery ---------------------------------------------------------------------------
        BUILD.gallery = function (C)
        {
            var c = C.c;
            var big = c.itemSize === 'large';
            var cols = Math.max(1, c.columns || (big ? 4 : 6));
            var rows = Math.max(1, c.rows || (big ? 1 : 3));
            var inline = c.inline !== false;
            var row = 0, visCols = cols;
            var items = function () { return val(c.items, ctxFor(C)) || []; };
            var itemArg = function (x) { return x.arg !== undefined ? x.arg : x.id; };
            var itemChecked = function (x)
            {
                if (x.checked !== undefined) return !!val(x.checked, ctxFor(C));
                return c.command ? commands.state(c.command, itemArg(x)).checked : false;
            };
            var mkItem = function (x, inPop)
            {
                var lab = x.label || x.id || '';
                var b = h('button', { class: 'ox-gal-item' + (big ? ' is-large' : ''), type: 'button', role: 'option', 'aria-selected': 'false', 'aria-label': lab, tabindex: '-1', 'data-ox-id': C.id + ':' + (x.id || lab) },
                    x.preview ? h('span', { class: 'ox-gal-preview', html: String(x.preview) }) : (x.icon ? icon(x.icon, big ? 32 : 20) : null),
                    big || !x.icon && !x.preview ? h('span', { class: 'ox-gal-label' }, lab) : null);
                tipOf.set(b, function () { return { title: lab, description: x.description || '' }; });
                b.addEventListener('click', function () { if (inPop && popH) popH.close(); runCmd(C, c.command, itemArg(x), inPop === 'key' ? 'keytip' : 'ribbon'); });
                b._x = x;
                return b;
            };
            var view = h('div', { class: 'ox-gal-view', role: 'listbox', 'aria-orientation': 'horizontal' });
            var upB = h('button', { class: 'ox-gal-nav', type: 'button', tabindex: '-1', 'aria-label': 'Fila anterior' }, icon('chev-arriba', 12));
            var dnB = h('button', { class: 'ox-gal-nav', type: 'button', tabindex: '-1', 'aria-label': 'Fila siguiente' }, icon('chev-abajo', 12));
            var moreB = h('button', { class: 'ox-gal-nav ox-gal-more', type: 'button', tabindex: '-1', 'aria-label': 'Más', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }, h('span', { class: 'ox-gal-more-glyph' }));
            tipOf.set(moreB, function () { return { title: 'Más', description: labelOf(C) }; });
            var nav = h('div', { class: 'ox-gal-navs' }, upB, dnB, moreB);
            var strip_ = h('div', { class: 'ox-gal-inline' }, view, nav);
            var dropB = mkButton(C, 'ox-rb-btn ox-rb-menu ox-gal-dropbtn', { 'aria-haspopup': 'listbox', 'aria-expanded': 'false' });
            var wrap = h('div', { class: 'ox-rb-gallery' + (big ? ' is-large' : ''), style: { '--cols': cols, '--rows': rows } }, strip_, dropB);
            C.el = wrap; C.focusEl = null;
            var nodes = [];
            var sig = '';
            var rebuild = function ()
            {
                var list = items();
                var s = list.map(function (x) { return (x.id || '') + '|' + (x.label || ''); }).join('\n');
                if (s === sig) return; sig = s;
                nodes = list.map(function (x) { return mkItem(x, false); });
                view.replaceChildren.apply(view, nodes);
                showRow();
            };
            var maxRow = function () { return Math.max(0, Math.ceil(nodes.length / visCols) - rows); };
            var showRow = function ()
            {
                row = Math.max(0, Math.min(row, maxRow()));
                var a = row * visCols, z = a + rows * visCols;
                nodes.forEach(function (n, i) { n.hidden = i < a || i >= z; n.tabIndex = -1; });
                var f = nodes.slice(a, z).find(function (n) { return n.classList.contains('is-checked'); }) || nodes[a];
                if (f) f.tabIndex = 0;
                upB.disabled = row <= 0 || wrap._dis;
                dnB.disabled = row >= maxRow() || wrap._dis;
                wrap.style.setProperty('--vcols', visCols);
            };
            upB.addEventListener('click', function () { row--; showRow(); });
            dnB.addEventListener('click', function () { row++; showRow(); });
            var popH = null;
            var openDrop = function (anchor, viaKey)
            {
                if (popH) { popH.close(); return; }
                var pop = h('div', { class: 'ox-menu ox-gal-pop' + (viaKey ? ' ox-kt-show' : ''), role: 'listbox', 'aria-label': labelOf(C), style: { '--cols': cols } });
                var grid = h('div', { class: 'ox-gal-grid' + (big ? ' is-large' : '') });
                var list = items(), used = {};
                var pnodes = list.map(function (x)
                {
                    var b = mkItem(x, viaKey ? 'key' : true);
                    var chk = itemChecked(x);
                    b.classList.toggle('is-checked', chk); b.setAttribute('aria-selected', String(chk));
                    var k = x.keytip ? strip(x.keytip) : null;
                    if (!k) { var lb = strip(x.label || x.id); for (var i = 0; i < lb.length && !k; i++) if (/[A-Z0-9]/.test(lb[i]) && !used[lb[i]]) k = lb[i]; }
                    if (k) { used[k] = 1; b.dataset.keytip = k; }
                    grid.append(b);
                    return b;
                });
                pop.append(grid);
                pop.addEventListener('keydown', function (e)
                {
                    var i = pnodes.indexOf(d.activeElement);
                    var n = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
                    if (n) { e.preventDefault(); var j = i < 0 ? 0 : Math.max(0, Math.min(pnodes.length - 1, i + n)); pnodes[j] && pnodes[j].focus(); return; }
                    if (e.key === 'Home') { e.preventDefault(); pnodes[0] && pnodes[0].focus(); return; }
                    if (e.key === 'End') { e.preventDefault(); pnodes.length && pnodes[pnodes.length - 1].focus(); return; }
                    if (e.key.length === 1 && !e.ctrlKey && !e.altKey)
                    {
                        var hit = pnodes.find(function (b) { return b.dataset.keytip === strip(e.key); });
                        if (hit) { e.preventDefault(); hit.click(); }
                    }
                });
                popH = openPopup(pop, anchor === dropB ? dropB : strip_, { onClose: function () { popH = null; moreB.setAttribute('aria-expanded', 'false'); } });
                if (anchor !== dropB) { pop.style.minWidth = strip_.offsetWidth + 'px'; api.place(pop, strip_, { place: 'point', container: api.regions.overlay }); }
                moreB.setAttribute('aria-expanded', 'true');
                setTimeout(function () { var f = pnodes.find(function (b) { return b.classList.contains('is-checked'); }) || pnodes[0]; if (f) f.focus(); }, 0);
            };
            moreB.addEventListener('click', function () { openDrop(strip_, false); });
            dropB.addEventListener('click', function () { openDrop(dropB, false); });
            dropB.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); openDrop(dropB, false); } });
            view.addEventListener('keydown', function (e)
            {
                var vis = nodes.filter(function (n) { return !n.hidden; });
                var i = vis.indexOf(d.activeElement);
                if (i < 0) return;
                if (e.key === 'ArrowRight' && i < vis.length - 1) { e.preventDefault(); e.stopPropagation(); vis[i + 1].focus(); }
                else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); e.stopPropagation(); vis[i - 1].focus(); }
                else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); if (row < maxRow()) { row++; showRow(); (nodes[row * visCols] || {}).focus && nodes[row * visCols].focus(); } else openDrop(strip_, false); }
                else if (e.key === 'ArrowUp' && row > 0) { e.preventDefault(); e.stopPropagation(); row--; showRow(); nodes[row * visCols].focus(); }
            });
            var mode = 'inline';
            C.setLevel = function (lvl)
            {
                C.level = lvl;
                mode = !inline || lvl >= 2 ? 'drop' : 'inline';
                visCols = lvl >= 1 ? Math.max(2, cols - 2) : cols;
                if (visCols > cols) visCols = cols;
                wrap.classList.toggle('is-drop', mode === 'drop');
                strip_.hidden = mode === 'drop';
                dropB.hidden = mode !== 'drop';
                var sz = !inline ? sizeFor(C, lvl) : (lvl >= 3 ? 'medium' : 'large');
                C.size = sz;
                setSizeClass(dropB, sz);
                paintButton(C, dropB, sz, true);
                if (dropB._ic && !iconOf(C)) setIcon(dropB._ic, 'chispa');
                showRow();
            };
            C.slot = function () { return mode === 'inline' || C.size === 'large' ? 'tall' : 'row'; };
            C.update = function ()
            {
                rebuild();
                var st = stateOf(C);
                wrap._dis = !st.enabled;
                nodes.forEach(function (n) { var chk = itemChecked(n._x); n.classList.toggle('is-checked', chk); n.setAttribute('aria-selected', String(chk)); n.disabled = !st.enabled; });
                moreB.disabled = !st.enabled; dropB.disabled = !st.enabled;
                view.setAttribute('aria-label', labelOf(C));
                showRow();
                return setVis(C, st.visible);
            };
            C.targets = function ()
            {
                var el = mode === 'drop' ? dropB : strip_;
                return [{ el: el, key: c.keytip, C: C, act: function () { openDrop(mode === 'drop' ? dropB : strip_, true); } }];
            };
            rebuild();
            C.setLevel(0);
        };

        // --- label / separator / custom -------------------------------------------------------
        BUILD.label = function (C)
        {
            var c = C.c, el = h('span', { class: 'ox-rb-text' });
            C.el = el;
            C.update = function () { el.textContent = val(c.label, ctxFor(C)) || ''; return setVis(C, c.visible === undefined ? true : !!val(c.visible, ctxFor(C))); };
        };
        BUILD.separator = function (C)
        {
            C.el = h('div', { class: 'ox-rb-sep', role: 'separator', 'aria-orientation': 'vertical' });
            C.update = function () { return false; };
            C.slot = function () { return 'sep'; };
        };
        BUILD.custom = function (C)
        {
            var c = C.c, el = h('div', { class: 'ox-rb-custom' });
            C.el = el;
            if (c.width) el.style.width = c.width + 'px';
            try { if (isFn(c.render)) c.render(el, ctxFor(C)); }
            catch (e) { console.error('[ox] control custom', e); }
            C.update = function () { return setVis(C, c.visible === undefined ? true : !!val(c.visible, ctxFor(C))); };
            C.slot = function () { return c.size === 'large' || !c.size ? 'tall' : 'row'; };
            C.targets = function ()
            {
                if (!c.keytip) return [];
                return [{ el: el, key: c.keytip, C: C, act: function () { api.focusFirstIn(el); } }];
            };
        };

        // --- stack -----------------------------------------------------------------------------
        BUILD.stack = function (C)
        {
            var c = C.c, row = c.direction !== 'column';
            var el = h('div', { class: row ? 'ox-rb-row' : 'ox-rb-stackcol', role: 'group' });
            if (c.label) el.setAttribute('aria-label', c.label);
            C.el = el;
            C.children = (c.controls || []).map(function (x) { return buildControl(x, { inRow: row, tab: C.tab, group: C.group }); });
            C.children.forEach(function (k) { el.append(k.el); });
            C.setLevel = function (lvl) { C.level = lvl; C.children.forEach(function (k) { k.setLevel(lvl); }); };
            C.slot = function () { return row ? 'row' : 'tall'; };
            C.update = function ()
            {
                var ch = false;
                C.children.forEach(function (k) { if (k.update()) ch = true; });
                var anyVis = C.children.some(function (k) { return !k.el.hidden && k.type !== 'separator'; });
                if (setVis(C, anyVis && (c.visible === undefined || !!val(c.visible, ctxFor(C))))) ch = true;
                return ch;
            };
            C.targets = function () { var out = []; C.children.forEach(function (k) { if (!k.el.hidden) out = out.concat(k.targets()); }); return out; };
        };

        // ================================================================== grupos
        function buildGroup(g, T, idx)
        {
            var G = { g: g, T: T, idx: idx, level: 0, ctrls: [], prio: g.priority !== undefined ? Number(g.priority) : idx, id: g.id || api.uid('grp') };
            var body = h('div', { class: 'ox-rgroup-body' });
            var labTxt = h('span', { class: 'ox-rgroup-text' }, g.label || '');
            var label = h('div', { class: 'ox-rgroup-label', 'aria-hidden': 'true' }, labTxt);
            var el = h('div', { class: 'ox-rgroup', role: 'group', 'aria-label': g.label || '', 'data-ox-id': 'group-' + G.id }, body, label);
            G.el = el; G.body = body; G.labelEl = label;
            if (g.launcher)
            {
                var L = g.launcher;
                G.launcher = h('button', { class: 'ox-rgroup-launcher', type: 'button', 'aria-label': L.label || g.label, 'data-ox-id': 'launcher-' + G.id }, h('span', { class: 'ox-launcher-glyph', 'aria-hidden': 'true' }));
                var LC = { c: L, id: 'launcher-' + G.id, type: 'launcher', el: G.launcher };
                tipOf.set(G.launcher, function () { return { title: L.label || g.label, description: L.description || '' }; });
                G.launcher.addEventListener('click', function () { runCmd(LC, L.command, L.arg, 'ribbon'); });
                G.launcherC = LC;
                label.append(G.launcher);
                el.classList.add('has-launcher');
            }
            // Botón del grupo plegado.
            var cb = h('button', { class: 'ox-rb ox-rb-btn ox-sz-large ox-rgroup-collapsed', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'data-ox-id': 'group-btn-' + G.id, hidden: true },
                icon(g.collapseIcon || (g.controls && g.controls[0] && (g.controls[0].icon || cmdMeta(g.controls[0].command).icon)) || 'mas', 32),
                h('span', { class: 'ox-rb-label' }, g.label || '', h('span', { class: 'ox-caret', 'aria-hidden': 'true' })));
            cb.setAttribute('aria-label', g.label || '');
            tipOf.set(cb, function () { return { title: g.label || '', description: '' }; });
            cb.addEventListener('click', function (e) { openFlyout(G, e.detail === 0); });
            cb.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); openFlyout(G, true); } });
            G.collapsedBtn = cb;
            el.append(cb);
            G.ctrls = (g.controls || []).map(function (c) { return buildControl(c, { tab: T, group: G }); });
            G.setLevel = function (lvl)
            {
                if (flyout && flyout.G === G) flyout.close();
                G.level = lvl;
                var col = lvl >= 3;
                el.classList.toggle('is-collapsed', col);
                cb.hidden = !col;
                body.hidden = col; label.hidden = col;
                if (!col) { G.ctrls.forEach(function (C) { C.setLevel(lvl); }); pack(G); }
            };
            G.update = function ()
            {
                var ch = false;
                G.ctrls.forEach(function (C) { if (C.update()) ch = true; });
                if (G.launcher)
                {
                    var L = g.launcher, ex = L.command ? commands.has(L.command) : false;
                    G.launcher.disabled = !(ex && (L.enabled !== undefined ? !!val(L.enabled, api.ctx()) : commands.state(L.command, L.arg).enabled));
                }
                var vis = (g.visible === undefined || !!val(g.visible, api.ctx())) && G.ctrls.some(function (C) { return !C.el.hidden; });
                if (el.hidden === vis) { el.hidden = !vis; ch = true; }
                return ch;
            };
            pack(G);
            return G;
        }
        /** Acomoda los controles del grupo: los altos solos, los de una fila en columnas de hasta 3. */
        function pack(G)
        {
            var body = G.body;
            var cols = [];
            var col = null, n = 0;
            var frag = d.createDocumentFragment();
            G.ctrls.forEach(function (C)
            {
                var s = C.slot();
                if (C.el.hidden) { frag.append(C.el); return; }
                if (s === 'tall' || s === 'sep') { col = null; frag.append(C.el); return; }
                if (!col || n >= ROWS) { col = h('div', { class: 'ox-rb-col' }); cols.push(col); frag.append(col); n = 0; }
                col.append(C.el); n++;
            });
            body.replaceChildren(frag);
        }

        // ------------------------------------------------------------------ grupo plegado (flotante)
        var flyout = null;
        function openFlyout(G, focus, viaKey)
        {
            if (flyout) { var same = flyout.G === G; flyout.close(); if (same) return; }
            api.closeAllPopups();
            hideTip();
            var body = G.body, label = G.labelEl;
            var pop = h('div', { class: 'ox-rgroup-flyout', role: 'group', 'aria-label': G.g.label || '' });
            var inner = h('div', { class: 'ox-rgroup ox-rgroup-pop' }, body, label);
            pop.append(inner);
            body.hidden = false; label.hidden = false;
            G.ctrls.forEach(function (C) { C.setLevel(0); });
            pack(G);
            api.place(pop, G.collapsedBtn, { place: 'below', container: api.regions.overlay });
            G.collapsedBtn.classList.add('is-open');
            G.collapsedBtn.setAttribute('aria-expanded', 'true');
            var onDown = function (e)
            {
                var path = e.composedPath ? e.composedPath() : [e.target];
                if (path.indexOf(pop) >= 0 || path.indexOf(G.collapsedBtn) >= 0) return;
                if (path.some(function (x) { return x && x.classList && (x.classList.contains('ox-menu') || x.classList.contains('ox-rb-pop')); })) return;
                fl.close();
            };
            var onKey = function (e)
            {
                if (e.key !== 'Escape' || KT.open) return;
                if (api.regions.overlay.querySelector('.ox-menu')) return;
                e.preventDefault(); e.stopPropagation(); fl.close(); G.collapsedBtn.focus();
            };
            d.addEventListener('pointerdown', onDown, true);
            d.addEventListener('keydown', onKey, true);
            w.addEventListener('blur', onBlurFly);
            function onBlurFly() { fl.close(); }
            var fl = flyout = {
                G: G, el: pop,
                close: function ()
                {
                    if (fl.closed) return; fl.closed = true;
                    d.removeEventListener('pointerdown', onDown, true);
                    d.removeEventListener('keydown', onKey, true);
                    w.removeEventListener('blur', onBlurFly);
                    G.el.insertBefore(label, G.collapsedBtn);
                    G.el.insertBefore(body, label);
                    G.ctrls.forEach(function (C) { C.setLevel(G.level); });
                    body.hidden = label.hidden = G.level >= 3;
                    pack(G);
                    pop.remove();
                    G.collapsedBtn.classList.remove('is-open');
                    G.collapsedBtn.setAttribute('aria-expanded', 'false');
                    if (flyout === fl) flyout = null;
                }
            };
            pop.addEventListener('keydown', panelKeys);
            if (focus) setTimeout(function () { var f = focusables(pop)[0]; if (f) f.focus(); }, 0);
            if (viaKey) ktOpen('group', G);
            return fl;
        }

        // ================================================================== pestañas
        function buildTab(t, set)
        {
            var T = { t: t, id: t.id || api.uid('tab'), set: set || null, groups: [], visible: true };
            var bid = api.uid('oxtab');
            var pid = api.uid('oxpanel');
            T.btn = h('button', { class: 'ox-tab', type: 'button', role: 'tab', id: bid, 'aria-selected': 'false', 'aria-controls': pid, tabindex: '-1', 'data-ox-id': 'tab-' + T.id }, h('span', { class: 'ox-tab-text', 'data-text': t.label || '' }, t.label || T.id));
            T.btn.addEventListener('click', function () { onTabClick(T); });
            T.btn.addEventListener('dblclick', function () { setCollapsed(!collapsed); });
            var bar = h('div', { class: 'ox-rgroups', role: 'toolbar', 'aria-label': t.label || T.id });
            T.panel = h('div', { class: 'ox-tabpanel', role: 'tabpanel', id: pid, 'aria-labelledby': bid, 'data-ox-id': 'panel-' + T.id, hidden: true }, bar);
            T.bar = bar;
            if (set) T.panel.classList.add('ox-ctx-' + (set.s.color || 'azul'));
            T.groups = (t.groups || []).map(function (g, i) { return buildGroup(g, T, i); });
            T.groups.forEach(function (G) { bar.append(G.el); });
            T.panel.addEventListener('keydown', panelKeys);
            panelHost.append(T.panel);
            tabs.push(T);
            return T;
        }
        function buildAll()
        {
            // Limpia lo anterior.
            allControls.forEach(function (C) { C.dead = true; });
            allControls = []; controls = {}; tabs = []; sets = [];
            tablist.replaceChildren(); panelHost.replaceChildren();
            ribbonDef.tabs.forEach(function (t) { var T = buildTab(t, null); tablist.append(T.btn); });
            ribbonDef.contextual.forEach(function (s)
            {
                var S = { s: s, id: s.id || api.uid('ctx'), tabs: [], visible: false };
                var lab = h('div', { class: 'ox-ctxset-label', 'aria-hidden': 'true' }, s.label || '');
                var row = h('div', { class: 'ox-ctxset-tabs' });
                S.el = h('div', { class: 'ox-ctxset ox-ctx-' + (s.color || 'azul'), role: 'presentation', 'data-ox-id': 'ctxset-' + S.id, hidden: true }, lab, row);
                (s.tabs || []).forEach(function (t)
                {
                    var T = buildTab(t, S);
                    T.btn.classList.add('ox-tab-contextual');
                    T.btn.setAttribute('aria-description', s.label || '');
                    row.append(T.btn);
                    S.tabs.push(T);
                });
                tablist.append(S.el);
                sets.push(S);
            });
            var first = tabs.find(function (T) { return !T.set && tabVisible(T); });
            var keep = activeId && tabs.find(function (T) { return T.id === activeId; });
            activeId = null;
            refreshTabs();
            setActive(keep && keep.visible ? keep.id : (first ? first.id : null), true);
            built = true;
        }
        function tabVisible(T)
        {
            if (T.set)
            {
                var wn = T.set.s.when;
                var on = wn === undefined ? true : (typeof wn === 'string' ? app.context.get(wn) : !!val(wn, api.ctx()));
                if (!on) return false;
            }
            return T.t.visible === undefined ? true : !!val(T.t.visible, api.ctx());
        }
        function refreshTabs()
        {
            tabs.forEach(function (T) { T.visible = tabVisible(T); T.btn.hidden = !T.visible || !!T.over; });
            sets.forEach(function (S) { S.visible = S.tabs.some(function (T) { return T.visible; }); S.el.hidden = !S.visible; });
            var A = activeTab();
            if (activeId && (!A || !A.visible))
            {
                var first = tabs.find(function (T) { return !T.set && T.visible; }) || tabs.find(function (T) { return T.visible; });
                setActive(first ? first.id : null);
            }
        }
        /**
         * Pestañas que no caben: pasan a «Más», de la última hacia atrás. La activa siempre queda a la vista.
         * Las contextuales no se pliegan.
         */
        function layoutTabs()
        {
            if (!tabrow.clientWidth) return;
            var list = tabs.filter(function (T) { return T.visible && !T.set; });
            tabs.forEach(function (T) { T.over = false; T.btn.hidden = !T.visible; });
            moreBtn.hidden = true;
            var fits = function () { return tablist.scrollWidth <= tablist.clientWidth + 1; };
            if (!fits())
            {
                moreBtn.hidden = false;
                for (var i = list.length - 1; i >= 0 && !fits(); i--)
                {
                    if (list[i].id === activeId) continue;
                    list[i].over = true; list[i].btn.hidden = true;
                }
            }
        }
        function overTabs() { return tabs.filter(function (T) { return T.over && T.visible; }); }
        function openMore(byKey)
        {
            var hd = api.openMenu(overTabs().map(function (T) { return { label: T.t.label, run: function () { onTabClick(T); T.btn.focus(); } }; }), moreBtn,
                { focusFirst: !!byKey, onClose: function () { moreBtn.setAttribute('aria-expanded', 'false'); } });
            moreBtn.setAttribute('aria-expanded', 'true');
            return hd;
        }
        moreBtn.addEventListener('click', function (e) { openMore(e.detail === 0); });
        function activeTab() { return tabs.find(function (T) { return T.id === activeId; }) || null; }
        function setActive(id, silent)
        {
            var prev = activeId;
            var T = tabs.find(function (x) { return x.id === id; });
            if (id && !T) { api.warn('pestaña desconocida: ' + id); return false; }
            if (flyout) flyout.close();
            activeId = T ? T.id : null;
            tabs.forEach(function (x)
            {
                var on = x === T;
                x.btn.classList.toggle('is-active', on);
                x.btn.setAttribute('aria-selected', on ? 'true' : 'false');
                x.btn.tabIndex = on ? 0 : -1;
                x.panel.hidden = !on;
            });
            ribbonEl.dataset.activeTab = activeId || '';
            if (T && T.over) layoutTabs();
            if (prev !== activeId)
            {
                scheduleLayout(true);
                api.invalidate();
                if (!silent) api.emit('tabchange', { tab: activeId, previous: prev });
            }
            return true;
        }
        function onTabClick(T)
        {
            if (collapsed)
            {
                if (popped && activeId === T.id) { setPopped(false); return; }
                setActive(T.id);
                setPopped(true);
            }
            else setActive(T.id);
        }

        // ------------------------------------------------------------------ Archivo
        fileBtn.addEventListener('click', function ()
        {
            if (!commands.has('ox.backstage')) return;
            if (popped) setPopped(false);
            commands.run('ox.backstage', undefined, { source: 'ribbon', control: { id: 'tab-file', type: 'file', el: fileBtn, def: null } });
        });
        tipOf.set(fileBtn, function () { return def.backstage && def.backstage.title ? { title: def.backstage.title, shortcut: 'Alt+F' } : { title: 'Archivo', description: 'Abrir, guardar, imprimir, opciones y más.', shortcut: 'Alt+F' }; });

        // ------------------------------------------------------------------ contraer y emergente
        pinBtn.addEventListener('click', function ()
        {
            if (collapsed && popped) { setCollapsed(false); return; }
            setCollapsed(!collapsed);
        });
        tipOf.set(pinBtn, function ()
        {
            if (collapsed && popped) return { title: 'Fijar la cinta', description: 'Mantener la cinta siempre visible.', shortcut: 'Ctrl+F1' };
            if (collapsed) return { title: 'Mostrar la cinta', description: 'Mostrar las pestañas y los comandos.', shortcut: 'Ctrl+F1' };
            return { title: 'Contraer la cinta', description: 'Mostrar solo los nombres de las pestañas. También con doble clic en una pestaña.', shortcut: 'Ctrl+F1' };
        });
        function paintPin()
        {
            pinBtn.replaceChildren(icon(collapsed ? (popped ? 'pin' : 'chev-abajo') : 'chev-arriba', 16));
            var t = collapsed ? (popped ? 'Fijar la cinta' : 'Mostrar la cinta') : 'Contraer la cinta';
            pinBtn.setAttribute('aria-label', t);
            pinBtn.setAttribute('aria-pressed', collapsed ? 'false' : 'true');
        }
        function setCollapsed(v)
        {
            v = !!v;
            if (popped) setPopped(false);
            collapsed = v;
            api.store.set('ribbon.collapsed', v);
            ribbonEl.classList.toggle('is-collapsed', v);
            tablist.classList.toggle('no-active', v);
            paintPin();
            if (!v) scheduleLayout(true);
            api.invalidate();
        }
        var undoPop = null;
        function setPopped(v)
        {
            if (popped === !!v) return;
            popped = !!v;
            ribbonEl.classList.toggle('is-popped', popped);
            tablist.classList.toggle('no-active', collapsed && !popped);
            if (undoPop) { undoPop(); undoPop = null; }
            if (popped)
            {
                var onDown = function (e)
                {
                    var path = e.composedPath ? e.composedPath() : [e.target];
                    if (path.indexOf(card) >= 0 || path.indexOf(tabrow) >= 0) return;
                    if (path.some(function (x) { return x && x.classList && (x.classList.contains('ox-menu') || x.classList.contains('ox-rb-pop') || x.classList.contains('ox-rgroup-flyout')); })) return;
                    setPopped(false);
                };
                var onKey = function (e)
                {
                    if (e.key !== 'Escape' || KT.open || flyout) return;
                    if (api.regions.overlay.querySelector('.ox-menu')) return;
                    e.preventDefault(); setPopped(false);
                    var A = activeTab(); if (A) A.btn.focus();
                };
                setTimeout(function () { if (!popped) return; d.addEventListener('pointerdown', onDown, true); d.addEventListener('keydown', onKey, true); }, 0);
                undoPop = function () { d.removeEventListener('pointerdown', onDown, true); d.removeEventListener('keydown', onKey, true); };
                layoutNow();
            }
            paintPin();
        }
        var ribbonVisible = function () { return !card.hidden && (!collapsed || popped); };

        // ================================================================== disposición adaptable
        var layoutQueued = false;
        function scheduleLayout()
        {
            if (layoutQueued) return;
            layoutQueued = true;
            w.requestAnimationFrame(function () { layoutQueued = false; layoutNow(); });
        }
        function layoutNow()
        {
            layoutTabs();
            var T = activeTab();
            if (!T || !ribbonVisible()) return;
            if (flyout) flyout.close();
            var groups = T.groups.filter(function (G) { return !G.el.hidden; });
            panelHost.classList.remove('is-overflow');
            groups.forEach(function (G) { G.setLevel(0); });
            var fits = function () { return panelHost.scrollWidth <= panelHost.clientWidth + 1; };
            if (fits()) return;
            var order = groups.slice().sort(function (a, b) { return (b.prio - a.prio) || (b.idx - a.idx); });
            for (var lvl = 1; lvl <= 3; lvl++)
            {
                for (var i = 0; i < order.length; i++)
                {
                    var G = order[i];
                    if (G.level >= lvl) continue;
                    G.setLevel(lvl);
                    if (fits()) { restore(order); return; }
                }
            }
            panelHost.classList.add('is-overflow');
        }
        /** Tras encajar, devuelve tamaño a los grupos más importantes mientras siga cabiendo (aprovecha el sobrante). */
        function restore(order)
        {
            var fits = function () { return panelHost.scrollWidth <= panelHost.clientWidth + 1; };
            for (var i = order.length - 1; i >= 0; i--)
            {
                var G = order[i];
                while (G.level > 0)
                {
                    var was = G.level;
                    G.setLevel(was - 1);
                    if (!fits()) { G.setLevel(was); break; }
                }
            }
        }
        if (w.ResizeObserver)
        {
            var lastW = 0;
            var ro = new ResizeObserver(function () { var wd = panelHost.clientWidth; if (wd !== lastW) { lastW = wd; scheduleLayout(); } });
            ro.observe(panelHost);
            var lastR = 0;
            var roTabs = new ResizeObserver(function () { var wd = tabrow.clientWidth; if (wd !== lastR) { lastR = wd; layoutTabs(); } });
            roTabs.observe(tabrow);
            api.cleanup.push(function () { roTabs.disconnect(); });
            api.cleanup.push(function () { ro.disconnect(); });
        }
        else { w.addEventListener('resize', scheduleLayout); api.cleanup.push(function () { w.removeEventListener('resize', scheduleLayout); }); }
        app.on('themechange', function () { scheduleLayout(); });
        if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { scheduleLayout(); });

        // ================================================================== acceso rápido
        var qatItems = [];
        function qatList() { return def.quickAccess || []; }
        function buildQat()
        {
            qatEl.replaceChildren();
            qatItems = [];
            var list = qatList();
            list.forEach(function (q)
            {
                if (!q) return;
                if (typeof q === 'string') q = { command: q };
                var c = { command: q.command, arg: q.arg, icon: q.icon, label: q.label, id: q.id };
                var C = { c: c, id: q.id || (q.command + argKey(q.arg)), type: 'qat', dead: false };
                var ic = icon(null, 16);
                var b = h('button', { class: 'ox-qat-btn', type: 'button', 'data-ox-id': 'qat-' + C.id }, ic);
                C.el = b;
                tipOf.set(b, function () { return tipData(C); });
                b.addEventListener('click', function () { runCmd(C, c.command, c.arg, 'qat'); });
                C.update = function ()
                {
                    var st = stateOf(C);
                    b.disabled = !st.enabled;
                    b.classList.toggle('is-checked', st.checked);
                    setIcon(ic, iconOf(C) || 'mas');
                    b.setAttribute('aria-label', labelOf(C));
                    b.hidden = qatPrefs.hide.indexOf(C.id) >= 0;
                };
                qatItems.push(C);
                qatEl.append(b);
                if (booted) C.update();
            });
            var cust = h('button', { class: 'ox-qat-btn ox-qat-custom', type: 'button', 'aria-haspopup': 'menu', 'aria-label': 'Personalizar barra de herramientas de acceso rápido', 'data-ox-id': 'qat-customize' }, icon('chev-abajo', 12));
            tipOf.set(cust, function () { return { title: 'Personalizar barra de herramientas de acceso rápido' }; });
            cust.addEventListener('click', function ()
            {
                var items = [{ type: 'header', label: 'Personalizar barra de herramientas de acceso rápido' }];
                qatItems.forEach(function (C)
                {
                    items.push({ id: 'qat-show-' + C.id, label: labelOf(C), checked: qatPrefs.hide.indexOf(C.id) < 0, run: function ()
                    {
                        var i = qatPrefs.hide.indexOf(C.id);
                        if (i >= 0) qatPrefs.hide.splice(i, 1); else qatPrefs.hide.push(C.id);
                        saveQat(); C.update();
                    } });
                });
                items.push('-');
                items.push({ id: 'qat-below', label: qatPrefs.below ? 'Mostrar encima de la cinta' : 'Mostrar debajo de la cinta', run: function () { qatPrefs.below = !qatPrefs.below; saveQat(); placeQat(); } });
                openItems({ c: {}, id: 'qat-customize', type: 'qat', el: cust }, items, cust, false);
            });
            qatEl.append(cust);
            qatEl.hidden = !list.length;
            placeQat();
        }
        function saveQat() { api.store.set('qat', { hide: qatPrefs.hide.slice(), below: !!qatPrefs.below }); }
        function placeQat()
        {
            var below = !!qatPrefs.below && qatList().length > 0;
            if (below) qatBelow.append(qatEl);
            else leftEl.insertBefore(qatEl, markEl.nextSibling);
            qatBelow.hidden = !below;
            ribbonEl.classList.toggle('qat-below', below);
        }

        // ================================================================== refresco
        function refresh()
        {
            if (!built || !booted) return;
            var t = val(def.title, api.ctx());
            t = t == null ? '' : String(t);
            if (titleEl.textContent !== t) titleEl.textContent = t;
            if (t && !def.embedded && d.title !== t) d.title = t;
            var hasBs = commands.has('ox.backstage');
            fileBtn.disabled = !hasBs;
            refreshTabs();
            qatItems.forEach(function (C) { C.update(); });
            titleEndCtls.forEach(function (C) { C.update(); });
            var relayout = false;
            tabs.forEach(function (T)
            {
                T.groups.forEach(function (G) { if (G.update() && T.id === activeId) relayout = true; });
            });
            if (relayout) scheduleLayout();
        }
        api.onRefresh(refresh);

        // ================================================================== descripción emergente (tooltip)
        var tipEl = h('div', { class: 'ox-tooltip', role: 'tooltip', hidden: true });
        var tipTimer = null, tipFor = null;
        function findTip(el)
        {
            while (el && el !== d.body)
            {
                if (tipOf.has(el)) return el;
                el = el.parentElement;
            }
            return null;
        }
        function showTip(el)
        {
            var f = tipOf.get(el);
            if (!f || !el.isConnected || KT.open) return;
            var o = f() || {};
            if (!o.title && !o.description) return;
            // replaceChildren convierte null en el texto «null»: solo se pasan nodos.
            var partes = [h('div', { class: 'ox-tooltip-title' }, o.title || '', o.shortcut ? h('span', { class: 'ox-tooltip-sc' }, ' (' + o.shortcut + ')') : null)];
            if (o.description) partes.push(h('div', { class: 'ox-tooltip-desc' }, o.description));
            tipEl.replaceChildren.apply(tipEl, partes);
            tipEl.hidden = false;
            var inRibbon = card.contains(el) && !el.closest('.ox-rgroup-flyout');
            api.place(tipEl, inRibbon && !popped ? { getBoundingClientRect: function () { var r = el.getBoundingClientRect(), rc = card.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: rc.bottom + 2, width: r.width, height: 0 }; } } : el,
                { place: 'below', gap: 6, container: api.regions.overlay });
        }
        function hideTip() { clearTimeout(tipTimer); tipTimer = null; tipFor = null; tipEl.hidden = true; }
        function onOver(e)
        {
            var el = findTip(e.target);
            if (el === tipFor) return;
            hideTip();
            if (!el) return;
            tipFor = el;
            tipTimer = setTimeout(function () { showTip(el); }, TIP_DELAY);
        }
        api.regions.overlay.append(tipEl);
        top.addEventListener('pointerover', onOver);
        top.addEventListener('pointerleave', hideTip);
        api.regions.overlay.addEventListener('pointerover', function (e) { if (e.target.closest && e.target.closest('.ox-rgroup-flyout')) onOver(e); else if (e.target !== tipEl) hideTip(); });
        d.addEventListener('pointerdown', hideTip, true);
        d.addEventListener('keydown', hideTip, true);
        api.cleanup.push(function () { d.removeEventListener('pointerdown', hideTip, true); d.removeEventListener('keydown', hideTip, true); tipEl.remove(); });

        // ================================================================== teclado
        function focusables(root)
        {
            return Array.prototype.slice.call(root.querySelectorAll('button, input, select, [tabindex="0"]')).filter(function (el)
            {
                if (el.disabled || el.tabIndex < 0) return false;
                if (el.closest('[hidden]')) return false;
                return el.offsetParent !== null || el.getClientRects().length > 0;
            });
        }
        function panelKeys(e)
        {
            if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
            var t = e.target;
            var typing = api.isTyping(t);
            var k = e.key;
            if (k === 'Escape')
            {
                if (typing) return;
                e.preventDefault();
                if (flyout && flyout.el.contains(t)) { var gb = flyout.G.collapsedBtn; flyout.close(); gb.focus(); return; }
                var A = activeTab(); if (A) A.btn.focus();
                if (popped) setPopped(false);
                return;
            }
            if (typing && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown')) return;
            var dir = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[k];
            if (!dir) return;
            if (k === 'ArrowDown' && t.getAttribute && t.getAttribute('aria-haspopup')) { e.preventDefault(); t.click(); return; }
            var root = e.currentTarget;
            var list = focusables(root);
            var i = list.indexOf(t);
            if (i < 0) return;
            e.preventDefault();
            var j = i + dir;
            if (j < 0) j = list.length - 1;
            if (j >= list.length) j = 0;
            list[j].focus();
        }
        tabrow.addEventListener('keydown', function (e)
        {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            var vis = [fileBtn].concat(tabs.filter(function (T) { return T.visible && !T.over; }).map(function (T) { return T.btn; }), moreBtn.hidden ? [] : [moreBtn]).filter(function (b) { return !b.disabled; });
            var i = vis.indexOf(e.target);
            if (i < 0) return;
            var go = function (j) { var b = vis[(j + vis.length) % vis.length]; b.focus(); var T = tabs.find(function (x) { return x.btn === b; }); if (T && !collapsed) setActive(T.id); };
            if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
            else if (e.key === 'Home') { e.preventDefault(); go(0); }
            else if (e.key === 'End') { e.preventDefault(); go(vis.length - 1); }
            else if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey && e.target !== fileBtn))
            {
                var T = tabs.find(function (x) { return x.btn === e.target; });
                if (!T) return;
                if (collapsed && !popped) { setActive(T.id); setPopped(true); }
                var f = focusables(T.panel)[0];
                if (f) { e.preventDefault(); f.focus(); }
            }
            else if ((e.key === 'Enter' || e.key === ' ') && e.target !== fileBtn) { e.preventDefault(); e.target.click(); }
        });
        api.addFocusRegion({
            name: 'ribbon', order: 10,
            el: function () { return ribbonEl; },
            focus: function () { var A = activeTab(); if (A && !A.btn.hidden) A.btn.focus(); else api.focusFirstIn(tabrow); }
        });

        // ================================================================== KeyTips
        var KT = { open: false, level: null, G: null, buf: '', items: [], layer: null, timer: null };
        var ktLayer = h('div', { class: 'ox-keytips', 'aria-hidden': 'true', 'data-ox-id': 'keytips', hidden: true });
        api.regions.overlay.append(ktLayer);
        api.cleanup.push(function () { ktLayer.remove(); });

        function assignKeys(items, reserved)
        {
            var used = {};
            (reserved || []).forEach(function (k) { used[k] = 1; });
            items.forEach(function (it) { if (it.key) { it.key = strip(it.key); used[it.key] = 1; } });
            var conflicts = function (k)
            {
                for (var u in used) if (u === k || u.indexOf(k) === 0 || k.indexOf(u) === 0) return true;
                return false;
            };
            items.forEach(function (it)
            {
                if (it.key) return;
                var lab = strip(it.label || '').replace(/[^A-Z0-9 ]/g, '');
                var words = lab.split(/\s+/).filter(Boolean);
                var cands = [];
                if (words[0]) cands.push(words[0][0]);
                if (words.length > 1) cands.push(words[0][0] + words[1][0]);
                var flat = words.join('');
                for (var i = 1; i < flat.length; i++) cands.push(flat[0] + flat[i]);
                for (var a = 0; a < flat.length; a++) cands.push(flat[a]);
                'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (x) { cands.push((flat[0] || 'Z') + x); });
                'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (x) { cands.push('Y' + x); });
                var k = cands.find(function (c2) { return /^[A-Z0-9]{1,2}$/.test(c2) && !conflicts(c2); });
                if (k) { it.key = k; used[k] = 1; }
            });
            return items.filter(function (it) { return it.key; });
        }
        function rootTargets()
        {
            var out = [];
            if (!fileBtn.hidden) out.push({ el: fileBtn, key: 'F', disabled: fileBtn.disabled, act: function () { ktClose(); commands.run('ox.backstage', undefined, { source: 'keytip', control: { id: 'tab-file', type: 'file', el: fileBtn, def: null } }); } });
            tabs.forEach(function (T)
            {
                if (!T.visible || T.over) return;
                out.push({ el: T.btn, key: T.t.keytip, label: T.t.label, tab: true, act: function () { goTab(T); } });
            });
            if (!moreBtn.hidden) out.push({ el: moreBtn, label: 'Más', act: function () { ktClose(); openMore(true); } });
            var n = 0;
            qatItems.forEach(function (C)
            {
                if (C.el.hidden || !qatEl.isConnected) return;
                n++;
                var key = n <= 9 ? String(n) : ('0' + String.fromCharCode(64 + n - 9));
                out.push({ el: C.el, key: key, disabled: C.el.disabled, act: function () { ktClose(); runCmd(C, C.c.command, C.c.arg, 'keytip'); } });
            });
            if (searchInput && !out.some(function (x) { return strip(x.key || '') === 'Q'; })) out.push({ el: searchEl, key: 'Q', act: function () { ktClose(); searchInput.focus(); searchInput.select(); } });
            return assignKeys(out, ['F'].concat(searchInput ? ['Q'] : []));
        }
        function goTab(T)
        {
            setActive(T.id);
            if (collapsed) setPopped(true);
            layoutNow();
            ktOpen('tab');
        }
        function groupTargets(G, inFly)
        {
            var out = [];
            if (G.level >= 3 && !inFly)
            {
                out.push({ el: G.collapsedBtn, key: G.g.keytip, label: G.g.label, act: function () { ktHide(); openFlyout(G, false, true); } });
                return out;
            }
            G.ctrls.forEach(function (C)
            {
                if (C.el.hidden) return;
                C.targets().forEach(function (x)
                {
                    if (!x.C) x.C = C;
                    x.label = x.label || labelOf(x.C);
                    x.disabled = isDisabled(x.el);
                    var act = x.act;
                    x.act = function () { if (!/^(combo|select|spin|custom)$/.test(x.C.type)) ktClose(); else ktClose(true); act(); };
                    out.push(x);
                });
            });
            if (G.launcher)
            {
                var L = G.g.launcher;
                out.push({ el: G.launcher, key: L.keytip, label: L.label || G.g.label, disabled: G.launcher.disabled, act: function () { ktClose(); runCmd(G.launcherC, L.command, L.arg, 'keytip'); } });
            }
            return out;
        }
        function isDisabled(el)
        {
            if (el.disabled) return true;
            var f = el.querySelector && el.querySelector('button:not(:disabled), input:not(:disabled), select:not(:disabled)');
            return el.tagName !== 'BUTTON' && el.tagName !== 'SELECT' && !f;
        }
        function tabTargets()
        {
            var T = activeTab();
            if (!T) return [];
            var out = [];
            T.groups.forEach(function (G) { if (!G.el.hidden) out = out.concat(groupTargets(G, false)); });
            return assignKeys(out);
        }
        function ktOpen(level, G)
        {
            if (!ribbonEl.isConnected) return;
            clearTimeout(KT.timer);
            hideTip();
            KT.level = level; KT.G = G || null; KT.buf = '';
            if (level === 'root') KT.items = rootTargets();
            else if (level === 'tab') KT.items = tabTargets();
            else KT.items = assignKeys(groupTargets(G, true));
            renderKeytips();
            if (!KT.open)
            {
                KT.open = true;
                ribbonEl.classList.add('is-keytips');
                d.addEventListener('keydown', ktKey, true);
                d.addEventListener('pointerdown', ktDown, true);
                w.addEventListener('blur', ktBlur);
                w.addEventListener('resize', ktBlur);
                api.emit('keytips', { open: true, level: level });
            }
        }
        function ktHide() { ktLayer.replaceChildren(); ktLayer.hidden = true; }
        function ktClose(keepFocus)
        {
            clearTimeout(KT.timer);
            ktHide();
            if (!KT.open) return;
            KT.open = false; KT.items = []; KT.buf = '';
            ribbonEl.classList.remove('is-keytips');
            d.removeEventListener('keydown', ktKey, true);
            d.removeEventListener('pointerdown', ktDown, true);
            w.removeEventListener('blur', ktBlur);
            w.removeEventListener('resize', ktBlur);
            api.emit('keytips', { open: false });
        }
        function ktBlur() { ktClose(); }
        function ktDown(e)
        {
            ktClose();
        }
        function renderKeytips()
        {
            ktLayer.replaceChildren();
            ktLayer.hidden = false;
            KT.items.forEach(function (it)
            {
                var r = it.el.getBoundingClientRect();
                if (!r.width && !r.height) return;
                var g = h('div', { class: 'ox-keytip' + (it.disabled ? ' is-disabled' : ''), 'data-key': it.key, 'data-for': (it.el.getAttribute && it.el.getAttribute('data-ox-id')) || '' }, it.key);
                var x, y;
                var large = it.el.classList && (it.el.classList.contains('ox-sz-large') || it.el.classList.contains('ox-gal-inline'));
                if (it.tab || it.el === fileBtn) { x = r.left + r.width / 2; y = r.bottom - 2; }
                else if (it.el.closest && it.el.closest('.ox-qat')) { x = r.left + r.width / 2; y = r.bottom; }
                else if (large) { x = r.left + r.width / 2; y = r.bottom + 1; }
                else if (it.el.classList && it.el.classList.contains('ox-rgroup-launcher')) { x = r.left + r.width / 2; y = r.bottom; }
                else if (it.el.classList && it.el.classList.contains('ox-sz-small')) { x = r.left + r.width / 2; y = r.bottom - 1; }
                else { x = r.left + Math.min(12, r.width / 2); y = r.bottom - 1; }
                g.style.left = Math.round(x) + 'px';
                g.style.top = Math.round(y) + 'px';
                it.globe = g;
                ktLayer.append(g);
            });
            filterGlobes();
        }
        function filterGlobes()
        {
            KT.items.forEach(function (it)
            {
                if (!it.globe) return;
                var m = it.key.indexOf(KT.buf) === 0;
                it.globe.hidden = !m;
                if (m && KT.buf) it.globe.replaceChildren(h('span', { class: 'ox-keytip-typed' }, it.key.slice(0, KT.buf.length)), it.key.slice(KT.buf.length));
                else it.globe.textContent = it.key;
            });
        }
        function fire(it)
        {
            clearTimeout(KT.timer);
            KT.buf = '';
            if (it.disabled) { filterGlobes(); return; }
            it.act();
        }
        function ktKey(e)
        {
            if (!KT.open) return;
            var k = e.key;
            if (k === 'Shift' || k === 'Control' || k === 'Meta' || k === 'CapsLock') return;
            if (k === 'Alt' || k === 'F10') { e.preventDefault(); e.stopPropagation(); ktClose(); altArmed = false; suppressAltUp = true; return; }
            if (k === 'Escape')
            {
                e.preventDefault(); e.stopPropagation();
                if (KT.buf) { KT.buf = ''; clearTimeout(KT.timer); filterGlobes(); return; }
                if (KT.level === 'group') { if (flyout) flyout.close(); ktOpen('tab'); }
                else if (KT.level === 'tab') { if (popped) setPopped(false); ktOpen('root'); }
                else ktClose();
                return;
            }
            if (k === 'Backspace') { e.preventDefault(); e.stopPropagation(); KT.buf = KT.buf.slice(0, -1); filterGlobes(); return; }
            if (k === 'Enter' && KT.buf)
            {
                e.preventDefault(); e.stopPropagation();
                var ex = KT.items.find(function (x) { return x.key === KT.buf; });
                if (ex) fire(ex);
                return;
            }
            if (e.ctrlKey || e.metaKey || (e.altKey && k !== 'Alt')) { ktClose(); return; }
            var ch = null;
            if (e.code && /^Key[A-Z]$/.test(e.code)) ch = e.code.slice(3);
            else if (e.code && /^(Digit|Numpad)\d$/.test(e.code)) ch = e.code.slice(-1);
            else if (k && k.length === 1 && /[a-zñ0-9]/i.test(k)) ch = strip(k);
            if (!ch) { ktClose(); return; }
            e.preventDefault(); e.stopPropagation();
            var buf = KT.buf + ch;
            var cands = KT.items.filter(function (x) { return x.key.indexOf(buf) === 0; });
            if (!cands.length) return;   // tecla sin destino: se ignora (Office suena)
            KT.buf = buf;
            var exact = cands.find(function (x) { return x.key === buf; });
            clearTimeout(KT.timer);
            if (exact && cands.length === 1) { fire(exact); return; }
            filterGlobes();
            if (exact) KT.timer = setTimeout(function () { if (KT.open && KT.buf === buf) fire(exact); }, 900);
        }

        // Alt suelto / F10 / Alt+letra.
        var altArmed = false, suppressAltUp = false;
        function canKeytips()
        {
            if (!ribbonEl.isConnected || card.hidden) return false;
            if (app.context.get('backstage.open')) return false;
            if (d.querySelector('[aria-modal="true"]:not([hidden])')) return false;
            return true;
        }
        function onKeyDownCap(e)
        {
            if (e.key === 'Alt') { altArmed = !e.ctrlKey && !e.shiftKey && !e.metaKey && !KT.open; return; }
            altArmed = false;
            // Alt+Q: a la búsqueda (contrato §11); tiene precedencia sobre un keymap de la app.
            if (searchInput && e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && e.code === 'KeyQ' && !KT.open)
            {
                e.preventDefault(); e.stopPropagation(); searchInput.focus(); searchInput.select(); return;
            }
            if (e.key === 'F10' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !KT.open)
            {
                if (!canKeytips()) return;
                e.preventDefault(); e.stopPropagation();
                api.closeAllPopups();
                ktOpen('root');
            }
        }
        function onKeyUpCap(e)
        {
            if (e.key !== 'Alt') return;
            if (suppressAltUp) { suppressAltUp = false; e.preventDefault(); return; }
            if (!altArmed) return;
            altArmed = false;
            e.preventDefault();
            if (KT.open) { ktClose(); return; }
            if (!canKeytips()) return;
            api.closeAllPopups();
            ktOpen('root');
        }
        function onKeyDownAlt(e)
        {
            if (e.defaultPrevented || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || KT.open) return;
            if (!e.code || !/^Key[A-Z]$/.test(e.code)) return;
            var L = e.code.slice(3);
            if (!canKeytips()) return;
            if (L === 'F')
            {
                if (commands.has('ox.backstage')) { e.preventDefault(); e.stopPropagation(); commands.run('ox.backstage', undefined, { source: 'keytip', control: { id: 'tab-file', type: 'file', el: fileBtn, def: null } }); }
                return;
            }
            var roots = rootTargets();
            var hit = roots.find(function (x) { return x.tab && x.key === L; });
            if (!hit) return;
            e.preventDefault(); e.stopPropagation();   // que no llegue a la edit-table (empezaría a editar con la letra)
            api.closeAllPopups();
            hit.act();
        }
        function onPointerAny() { altArmed = false; }
        d.addEventListener('keydown', onKeyDownCap, true);
        d.addEventListener('keyup', onKeyUpCap, true);
        // Alt+letra en captura: edit-table detiene la propagación de las teclas con el foco en ella. Los atajos del
        // núcleo (keymap de la app) escuchan antes en captura y, si atienden la tecla, la marcan defaultPrevented.
        d.addEventListener('keydown', onKeyDownAlt, true);
        d.addEventListener('pointerdown', onPointerAny, true);
        api.cleanup.push(function ()
        {
            ktClose();
            d.removeEventListener('keydown', onKeyDownCap, true);
            d.removeEventListener('keyup', onKeyUpCap, true);
            d.removeEventListener('keydown', onKeyDownAlt, true);
            d.removeEventListener('pointerdown', onPointerAny, true);
            if (undoPop) undoPop();
            if (flyout) flyout.close();
        });

        // ================================================================== comandos de la biblioteca
        commands.register('ox.ribbon.toggle', {
            label: 'Contraer la cinta', icon: 'cinta', shortcut: 'Ctrl+F1', whileTyping: true,
            description: 'Muestra solo los nombres de las pestañas para dejar más espacio al documento.',
            run: function () { setCollapsed(!collapsed); },
            checked: function () { return collapsed; }
        });
        commands.register('ox.keytips', {
            label: 'Mostrar KeyTips', icon: 'teclado', shortcut: undefined,
            description: 'Muestra las letras para usar la cinta con el teclado (también con Alt o F10).',
            run: function () { if (canKeytips()) setTimeout(function () { ktOpen('root'); }, 0); }
        });

        // ================================================================== API pública
        app.ribbon = {
            activate: function (id)
            {
                var T = tabs.find(function (x) { return x.id === id; });
                if (!T) { api.warn('pestaña desconocida: ' + id); return false; }
                refreshTabs();
                if (!T.visible) { api.warn('la pestaña no está visible: ' + id); return false; }
                return setActive(id);
            },
            get active() { return activeId; },
            collapse: function (v) { setCollapsed(v === undefined ? true : !!v); },
            get collapsed() { return collapsed; },
            get: function (id)
            {
                var l = controls[id];
                if (!l || !l.length) return null;
                var hit = l.find(function (C) { return C.tab && C.tab.id === activeId && !C.dead; }) || l.find(function (C) { return !C.dead; });
                return hit ? hit.el : null;
            },
            update: function (id, changes)
            {
                var l = (controls[id] || []).filter(function (C) { return !C.dead; });
                if (!l.length) { api.warn('control desconocido: ' + id); return false; }
                l.forEach(function (C)
                {
                    Object.assign(C.c, changes || {});
                    var G = C.group;
                    var parentList = null, idx = -1;
                    if (G) { idx = G.ctrls.indexOf(C); parentList = G.ctrls; }
                    if (idx < 0 && G) G.ctrls.forEach(function (S) { var j = S.children ? S.children.indexOf(C) : -1; if (j >= 0) { idx = j; parentList = S.children; } });
                    var N = buildControl(C.c, { inRow: C.inRow, tab: C.tab, group: G });
                    C.dead = true;
                    allControls.splice(allControls.indexOf(C), 1);
                    controls[id] = controls[id].filter(function (x) { return x !== C; });
                    if (parentList && idx >= 0) parentList[idx] = N;
                    if (C.el.parentNode) C.el.replaceWith(N.el);
                    N.setLevel(C.level);
                    N.update();
                });
                scheduleLayout();
                return true;
            },
            setTabs: function (r)
            {
                ribbonDef = normRibbon(r);
                tabrow.hidden = card.hidden = !ribbonDef.tabs.length && !ribbonDef.contextual.length;
                buildAll();
                refresh();
                scheduleLayout();
            },
            refresh: function () { api.invalidate(); scheduleLayout(); },
            keytips: function (open) { if (open === false) ktClose(); else ktOpen('root'); },
            get el() { return ribbonEl; }
        };
        app.quickAccess = {
            set: function (list) { def.quickAccess = list || []; buildQat(); api.invalidate(); },
            get list() { return qatList().slice(); }
        };

        // ================================================================== arranque
        ribbonEl.classList.toggle('is-collapsed', collapsed);
        tablist.classList.toggle('no-active', collapsed);
        paintPin();
        // Los comandos de def.commands se registran después de instalar las partes: se dibuja en ready.
        api.ready(function ()
        {
            buildTitleEnd();
            buildQat();
            buildAll();
            layoutNow();
            // El primer cálculo de estado va después de que createApp devuelve (las funciones de la app suelen usar `app`).
            queueMicrotask(function () { booted = true; refresh(); scheduleLayout(); });
        });
    });
})();
