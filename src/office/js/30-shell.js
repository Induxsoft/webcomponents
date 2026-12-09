/*
 * InduxsoftOffice · parte «shell» (30): área principal (paneles acoplables, pestañas de documentos y área de trabajo),
 * Archivo (backstage), barra de estado, diálogos y la ayuda de atajos.
 * Contrato: docs/office/contrato-0.1.md §5.3, §7, §8, §9, §10, §11, §14, §15, §16 bis, §17.
 * Basado en la interfaz del Códice web (backstage, diálogo, barra de estado y distribución de paneles), generalizado.
 */
(function ()
{
    'use strict';
    if (!window.InduxsoftOffice) return;
    var w = window, d = document;

    /** el contiene a «a», aunque «a» esté dentro de un shadow (deepActive cruza el de edit-table). */
    function dentro(el, a)
    {
        while (a)
        {
            if (el.contains(a)) return true;
            var r = a.getRootNode ? a.getRootNode() : null;
            a = r && r.host ? r.host : null;
        }
        return false;
    }
    /** La edit-table que contiene a «a» (cruzando su shadow), o null. */
    function tablaDe(a)
    {
        while (a)
        {
            if (a.closest) { var t = a.closest('edit-table'); if (t) return t; }
            var r = a.getRootNode ? a.getRootNode() : null;
            a = r && r.host ? r.host : null;
        }
        return null;
    }

    InduxsoftOffice._module('shell', 30, function install(app, def, api)
    {
        var h = api.h, icon = api.icon, val = api.val, isFn = api.isFn;
        var cleanup = api.cleanup;
        function listen(target, type, fn, opt) { target.addEventListener(type, fn, opt); cleanup.push(function () { target.removeEventListener(type, fn, opt); }); }
        function appTitle() { var t = val(def.title); return t ? String(t) : 'Aplicación'; }
        function setInert(el, on) { if (!el) return; if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); }
        function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

        // =====================================================================================================
        // 1. Distribución del área principal
        // =====================================================================================================
        var main = api.regions.main;
        var stripL = h('div', { class: 'ox-strips ox-strips-left', role: 'toolbar', 'aria-label': 'Paneles cerrados a la izquierda', hidden: true });
        var stripR = h('div', { class: 'ox-strips ox-strips-right', role: 'toolbar', 'aria-label': 'Paneles cerrados a la derecha', hidden: true });
        var stripB = h('div', { class: 'ox-strips ox-strips-bottom', role: 'toolbar', 'aria-label': 'Paneles cerrados abajo', hidden: true });
        var colL = h('div', { class: 'ox-pane-col ox-pane-col-left' });
        var colR = h('div', { class: 'ox-pane-col ox-pane-col-right' });
        var colB = h('div', { class: 'ox-pane-col ox-pane-col-bottom' });
        var center = h('div', { class: 'ox-center' });
        var row = h('div', { class: 'ox-shell-row' }, stripL, colL, center, colR, stripR);
        var shell = h('div', { class: 'ox-shell' }, row, colB, stripB);
        main.append(shell);

        // =====================================================================================================
        // 2. Paneles (§9)
        // =====================================================================================================
        var panes = [];          // objetos internos
        var paneById = {};
        var paneStore = api.store.get('panes', {}) || {};
        function savePanes()
        {
            var o = {};
            panes.forEach(function (p) { o[p.id] = { visible: p.visible, size: p.size }; });
            api.store.set('panes', o);
        }
        var SIDES = { left: 1, right: 1, bottom: 1 };
        (def.panes || []).forEach(function (pd)
        {
            if (!pd || !pd.id) { api.warn('panel sin id'); return; }
            var side = SIDES[pd.side] ? pd.side : 'left';
            var horiz = side === 'bottom';
            var saved = paneStore[pd.id] || {};
            var min = horiz ? (pd.minHeight || 80) : (pd.minWidth || 160);
            var p = {
                id: pd.id, def: pd, side: side, min: min,
                size: typeof saved.size === 'number' ? saved.size : (horiz ? (pd.height || 200) : (pd.width || 260)),
                visible: typeof saved.visible === 'boolean' ? saved.visible : pd.visible !== false
            };
            var titleId = api.uid('ox-pane-t');
            var close = h('button', { class: 'ox-pane-close', type: 'button', title: 'Cerrar panel', 'aria-label': 'Cerrar ' + (pd.title || pd.id) }, icon('cerrar', 16));
            close.addEventListener('click', function () { hidePane(p.id, true); });
            p.body = h('div', { class: 'ox-pane-body' });
            p.root = h('section', { class: 'ox-pane ox-pane-' + side, 'aria-labelledby': titleId, 'data-ox-pane': p.id },
                h('div', { class: 'ox-pane-head' }, h('span', { class: 'ox-pane-title', id: titleId }, pd.title || pd.id), close),
                p.body);
            p.split = h('div', {
                class: 'ox-splitter ox-splitter-' + side, role: 'separator', tabindex: '0',
                'aria-orientation': horiz ? 'horizontal' : 'vertical', 'aria-label': 'Cambiar el tamaño de ' + (pd.title || pd.id),
                'aria-valuemin': String(min)
            });
            p.strip = h('button', { class: 'ox-strip', type: 'button', title: 'Mostrar ' + (pd.title || pd.id), 'data-ox-pane': p.id },
                icon(side === 'left' ? 'panel-izq' : side === 'right' ? 'panel-der' : 'panel-inferior', 16), h('span', { class: 'ox-strip-text' }, pd.title || pd.id));
            p.strip.addEventListener('click', function () { showPane(p.id, true); });
            initSplitter(p);
            if (side === 'left') { colL.append(p.root, p.split); stripL.append(p.strip); }
            else if (side === 'right') { colR.append(p.split, p.root); stripR.append(p.strip); }
            else { colB.append(p.split, p.root); stripB.append(p.strip); }
            if (pd.content)
            {
                try
                {
                    if (isFn(pd.content)) pd.content(p.body, api.ctx());
                    else if (pd.content instanceof Node) p.body.append(pd.content);
                    else p.body.textContent = String(pd.content);
                }
                catch (e) { console.error('[ox] contenido del panel ' + p.id, e); }
            }
            panes.push(p); paneById[p.id] = p;
            api.addFocusRegion({ name: 'pane:' + p.id, order: side === 'left' ? 20 : side === 'right' ? 40 : 50, el: function () { return p.visible ? p.root : null; } });
        });
        function maxSize(p)
        {
            var r = main.getBoundingClientRect();
            return Math.max(p.min, Math.round(p.side === 'bottom' ? r.height * 0.7 : r.width * 0.6));
        }
        function applyPane(p)
        {
            p.root.hidden = !p.visible;
            p.split.hidden = !p.visible;
            p.strip.hidden = p.visible;
            if (p.side === 'bottom') p.root.style.height = p.size + 'px'; else p.root.style.width = p.size + 'px';
            p.split.setAttribute('aria-valuenow', String(Math.round(p.size)));
        }
        function layoutStrips()
        {
            [[stripL, 'left'], [stripR, 'right'], [stripB, 'bottom']].forEach(function (x)
            {
                x[0].hidden = !panes.some(function (p) { return p.side === x[1] && !p.visible; });
            });
            colL.hidden = !panes.some(function (p) { return p.side === 'left' && p.visible; });
            colR.hidden = !panes.some(function (p) { return p.side === 'right' && p.visible; });
            colB.hidden = !panes.some(function (p) { return p.side === 'bottom' && p.visible; });
        }
        function paneChanged(p)
        {
            applyPane(p); layoutStrips(); savePanes();
            api.emit('panechange', { id: p.id, visible: p.visible, size: p.size });
            api.invalidate();
        }
        function showPane(id, focus)
        {
            var p = paneById[id]; if (!p) { api.warn('panel desconocido: ' + id); return; }
            if (!p.visible) { p.visible = true; paneChanged(p); }
            if (focus) setTimeout(function () { api.focusFirstIn(p.root); }, 0);
        }
        function hidePane(id, fromUser)
        {
            var p = paneById[id]; if (!p) { api.warn('panel desconocido: ' + id); return; }
            if (!p.visible) return;
            var hadFocus = dentro(p.root, api.deepActive());
            p.visible = false; paneChanged(p);
            if (fromUser || hadFocus) setTimeout(function () { if (p.strip.offsetParent) p.strip.focus(); }, 0);
        }
        function initSplitter(p)
        {
            var horiz = p.side === 'bottom';
            // Signo: cuánto crece el panel al mover el puntero hacia +x/+y.
            var sign = p.side === 'left' ? 1 : -1;
            function resize(n, save)
            {
                p.size = Math.round(clamp(n, p.min, maxSize(p)));
                applyPane(p);
                if (save) { savePanes(); api.emit('panechange', { id: p.id, visible: p.visible, size: p.size }); }
            }
            p.split.addEventListener('pointerdown', function (e)
            {
                if (e.button !== 0) return;
                e.preventDefault();
                var start = horiz ? e.clientY : e.clientX, startSize = p.size;
                p.split.setPointerCapture(e.pointerId);
                p.split.classList.add('is-dragging');
                d.documentElement.classList.add(horiz ? 'ox-resizing-v' : 'ox-resizing-h');
                function move(ev) { var cur = horiz ? ev.clientY : ev.clientX; resize(startSize + (cur - start) * sign, false); }
                function up()
                {
                    p.split.removeEventListener('pointermove', move); p.split.removeEventListener('pointerup', up); p.split.removeEventListener('pointercancel', up);
                    p.split.classList.remove('is-dragging');
                    d.documentElement.classList.remove('ox-resizing-v', 'ox-resizing-h');
                    resize(p.size, true);
                }
                p.split.addEventListener('pointermove', move);
                p.split.addEventListener('pointerup', up);
                p.split.addEventListener('pointercancel', up);
            });
            p.split.addEventListener('keydown', function (e)
            {
                var step = e.shiftKey ? 50 : 10, delta = 0;
                if (horiz) { if (e.key === 'ArrowUp') delta = step; else if (e.key === 'ArrowDown') delta = -step; }
                else
                {
                    if (e.key === 'ArrowRight') delta = step * sign;
                    else if (e.key === 'ArrowLeft') delta = -step * sign;
                }
                if (e.key === 'Home') { e.preventDefault(); resize(p.min, true); return; }
                if (e.key === 'End') { e.preventDefault(); resize(maxSize(p), true); return; }
                if (!delta) return;
                e.preventDefault(); e.stopPropagation();
                resize(p.size + delta, true);
            });
            p.split.addEventListener('dblclick', function () { resize(p.side === 'bottom' ? (p.def.height || 200) : (p.def.width || 260), true); });
        }
        panes.forEach(applyPane);
        layoutStrips();

        app.panes = {
            show: function (id) { showPane(id, false); },
            hide: function (id) { hidePane(id, false); },
            toggle: function (id) { var p = paneById[id]; if (!p) { api.warn('panel desconocido: ' + id); return; } if (p.visible) hidePane(id); else showPane(id); },
            get: function (id)
            {
                var p = paneById[id]; if (!p) return null;
                return { id: p.id, el: p.body, root: p.root, side: p.side, title: p.def.title, get visible() { return p.visible; }, get size() { return p.size; } };
            },
            list: function () { return panes.map(function (p) { return p.id; }); },
            isVisible: function (id) { var p = paneById[id]; return !!(p && p.visible); }
        };
        app.commands.register('ox.pane', {
            label: 'Panel', icon: 'panel-izq',
            run: function (id) { app.panes.toggle(id); },
            enabled: function (id) { return !!paneById[id]; },
            checked: function (id) { var p = paneById[id]; return !!(p && p.visible); }
        });

        // =====================================================================================================
        // 3. Documentos y área de trabajo (§10)
        // =====================================================================================================
        var docDef = def.documents || {};
        var useTabs = docDef.tabs !== false;
        var docs = [];                 // internos, en orden de pestaña
        var docById = {};
        var activeDoc = null;
        var tabList = h('div', { class: 'ox-doctabs-list', role: 'tablist', 'aria-label': 'Documentos abiertos' });
        var moreBtn = h('button', { class: 'ox-doctabs-btn ox-doctabs-more', type: 'button', title: 'Más documentos', 'aria-label': 'Más documentos', 'aria-haspopup': 'menu', hidden: true }, icon('chev-abajo', 16));
        var newBtn = docDef.newCommand ? h('button', { class: 'ox-doctabs-btn ox-doctabs-new', type: 'button', title: 'Nuevo', 'aria-label': 'Nuevo documento' }, icon('agregar', 16)) : null;
        var tabsBar = h('div', { class: 'ox-doctabs' + (useTabs ? '' : ' is-off'), hidden: !useTabs }, tabList, moreBtn, newBtn);
        var docArea = h('div', { class: 'ox-docarea' });
        var emptyEl = h('div', { class: 'ox-doc-empty', hidden: true });
        if (useTabs) docArea.append(emptyEl);
        center.append(tabsBar, docArea);
        if (newBtn)
        {
            newBtn.addEventListener('click', function () { app.commands.run(docDef.newCommand, undefined, { source: 'api' }); });
            api.onRefresh(function () { var st = app.commands.state(docDef.newCommand); newBtn.disabled = !st.exists || !st.enabled; var m = app.commands.meta(docDef.newCommand); newBtn.title = (m.label || 'Nuevo') + (m.shortcut ? ' (' + m.shortcut + ')' : ''); });
        }
        moreBtn.addEventListener('click', function ()
        {
            api.openMenu(docs.map(function (dc)
            {
                return { label: (dc.dirty ? '• ' : '') + dc.title, icon: dc.icon || 'documento', checked: dc === activeDoc, run: function () { activate(dc.id, true); } };
            }), moreBtn, { align: 'right', focusFirst: true });
        });
        function renderEmpty()
        {
            emptyEl.replaceChildren();
            if (isFn(docDef.empty)) { try { docDef.empty(emptyEl); } catch (e) { console.error('[ox] documents.empty', e); } return; }
            var box = h('div', { class: 'ox-doc-empty-box' }, icon('documentos', 48), h('p', {}, docDef.empty ? String(docDef.empty) : 'Abra o cree un documento'));
            if (docDef.newCommand)
            {
                var m = app.commands.meta(docDef.newCommand);
                var b = h('button', { class: 'ox-button ox-button-primary', type: 'button' }, icon('agregar', 16), m.label || 'Nuevo');
                b.addEventListener('click', function () { app.commands.run(docDef.newCommand); });
                box.append(b);
            }
            emptyEl.append(box);
        }
        var emptyRendered = false;
        function updateEmpty()
        {
            if (!useTabs) return;
            var none = !docs.length;
            if (none && !emptyRendered) { renderEmpty(); emptyRendered = true; }
            if (!none) emptyRendered = false;
            emptyEl.hidden = !none;
        }
        function publicDoc(dc) { return dc ? dc.pub : null; }
        function makeTab(dc)
        {
            var closeB = h('button', { class: 'ox-doctab-close', type: 'button', tabindex: '-1', title: 'Cerrar (Ctrl+F4)', 'aria-label': 'Cerrar ' + dc.title }, icon('cerrar', 12));
            var t = h('div', {
                class: 'ox-doctab', role: 'tab', tabindex: '-1', id: api.uid('ox-doctab'), 'aria-selected': 'false', 'aria-controls': dc.el.id,
                'data-ox-doc': dc.id, title: dc.title
            },
                h('span', { class: 'ox-doctab-icon' }, icon(dc.icon || 'documento', 16)),
                h('span', { class: 'ox-doctab-title' }, dc.title),
                h('span', { class: 'ox-doctab-dirty', 'aria-hidden': 'true', title: 'Cambios sin guardar' }),
                closeB);
            dc.el.setAttribute('aria-labelledby', t.id);
            closeB.hidden = dc.closable === false;
            closeB.addEventListener('click', function (e) { e.stopPropagation(); closeDoc(dc.id, 'user'); });
            t.addEventListener('mousedown', function (e) { if (e.button === 1) e.preventDefault(); });
            t.addEventListener('auxclick', function (e) { if (e.button === 1 && dc.closable !== false) { e.preventDefault(); closeDoc(dc.id, 'user'); } });
            t.addEventListener('click', function () { activate(dc.id, true); });
            t.addEventListener('contextmenu', function (e)
            {
                app.contextMenu(e, [
                    { label: 'Cerrar', icon: 'cerrar', shortcut: 'Ctrl+F4', enabled: dc.closable !== false, run: function () { closeDoc(dc.id, 'user'); } },
                    { label: 'Cerrar los demás', enabled: docs.length > 1, run: function () { closeMany(docs.filter(function (x) { return x !== dc; })); } },
                    { label: 'Cerrar todos', run: function () { closeMany(docs.slice()); } }
                ]);
            });
            return t;
        }
        tabList.addEventListener('keydown', function (e)
        {
            if (!docs.length) return;
            var i = docs.indexOf(activeDoc), j = -1;
            if (e.key === 'ArrowRight') j = (i + 1) % docs.length;
            else if (e.key === 'ArrowLeft') j = (i - 1 + docs.length) % docs.length;
            else if (e.key === 'Home') j = 0;
            else if (e.key === 'End') j = docs.length - 1;
            else if (e.key === 'Delete' && activeDoc && activeDoc.closable !== false) { e.preventDefault(); closeDoc(activeDoc.id, 'user'); return; }
            if (j < 0) return;
            e.preventDefault();
            activate(docs[j].id, false);
            docs[j].tab.focus();
        });
        tabList.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tabList.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
        function updateOverflow()
        {
            if (!useTabs) return;
            moreBtn.hidden = !(docs.length > 1 && tabList.scrollWidth > tabList.clientWidth + 1);
        }
        if (w.ResizeObserver)
        {
            var ro = new ResizeObserver(function () { updateOverflow(); });
            ro.observe(tabList);
            cleanup.push(function () { ro.disconnect(); });
        }
        function syncDocContexts()
        {
            app.context.set('document.active', !!activeDoc);
            app.context.set('document.dirty', !!(activeDoc && activeDoc.dirty));
        }
        function addDoc(o)
        {
            o = o || {};
            var id = o.id || api.uid('doc');
            var dc = docById[id];
            if (dc)
            {
                updateDoc(id, o);
                if (o.activate) activate(id);
                return dc.pub;
            }
            dc = { id: id, title: o.title || 'Documento', icon: o.icon || 'documento', closable: o.closable !== false, data: o.data, dirty: !!o.dirty };
            dc.el = h('div', { class: 'ox-doc', role: useTabs ? 'tabpanel' : null, id: api.uid('ox-doc'), 'data-ox-doc': id, hidden: true });
            if (o.content)
            {
                try
                {
                    if (o.content instanceof Node) dc.el.append(o.content);
                    else if (isFn(o.content)) o.content(dc.el, api.ctx());
                    else dc.el.textContent = String(o.content);
                }
                catch (e) { console.error('[ox] contenido del documento ' + id, e); }
            }
            dc.pub = {
                get id() { return dc.id; }, get title() { return dc.title; }, get icon() { return dc.icon; },
                get dirty() { return dc.dirty; }, get closable() { return dc.closable; }, get el() { return dc.el; },
                get data() { return dc.data; }, set data(v) { dc.data = v; }
            };
            docArea.append(dc.el);
            if (useTabs) { dc.tab = makeTab(dc); tabList.append(dc.tab); }
            docs.push(dc); docById[id] = dc;
            updateDirtyUi(dc);
            updateEmpty();
            if (!activeDoc || o.activate) activate(id); else updateOverflow();
            api.invalidate();
            return dc.pub;
        }
        function updateDoc(id, o)
        {
            var dc = docById[id]; if (!dc) return;
            if (o.title !== undefined) dc.title = String(o.title);
            if (o.icon !== undefined) dc.icon = o.icon;
            if (o.closable !== undefined) dc.closable = o.closable !== false;
            if (o.data !== undefined) dc.data = o.data;
            if (dc.tab)
            {
                dc.tab.querySelector('.ox-doctab-title').textContent = dc.title;
                dc.tab.title = dc.title;
                var ic = dc.tab.querySelector('.ox-doctab-icon'); ic.replaceChildren(icon(dc.icon || 'documento', 16));
                dc.tab.querySelector('.ox-doctab-close').hidden = !dc.closable;
            }
            if (o.dirty !== undefined) setDirty(id, o.dirty);
            updateOverflow();
        }
        function activate(id, focusTab)
        {
            var dc = docById[id];
            if (!dc) { api.warn('documento desconocido: ' + id); return null; }
            var prev = activeDoc;
            if (prev === dc) { if (focusTab && dc.tab) dc.tab.focus(); return dc.pub; }
            activeDoc = dc;
            docs.forEach(function (x)
            {
                var on = x === dc;
                x.el.hidden = !on;
                if (x.tab) { x.tab.classList.toggle('is-active', on); x.tab.setAttribute('aria-selected', String(on)); x.tab.tabIndex = on ? 0 : -1; }
            });
            if (dc.tab)
            {
                // Dentro de la tira: solo desplazamiento horizontal.
                var tl = dc.tab.offsetLeft, tr = tl + dc.tab.offsetWidth;
                if (tl < tabList.scrollLeft) tabList.scrollLeft = tl - 8;
                else if (tr > tabList.scrollLeft + tabList.clientWidth) tabList.scrollLeft = tr - tabList.clientWidth + 8;
                if (focusTab) dc.tab.focus();
            }
            updateOverflow();
            syncDocContexts();
            api.emit('documentactivate', { id: dc.id, previous: prev ? prev.id : null });
            api.invalidate();
            return dc.pub;
        }
        function updateDirtyUi(dc)
        {
            if (dc.tab)
            {
                dc.tab.classList.toggle('is-dirty', dc.dirty);
                dc.tab.setAttribute('aria-label', dc.title + (dc.dirty ? ' (cambios sin guardar)' : ''));
            }
        }
        function setDirty(id, v)
        {
            var dc = docById[id]; if (!dc) return;
            v = !!v;
            if (dc.dirty === v) return;
            dc.dirty = v;
            updateDirtyUi(dc);
            if (dc === activeDoc) app.context.set('document.dirty', v);
            api.invalidate();
        }
        function anyDirty() { return docs.some(function (x) { return x.dirty; }); }
        /** Pregunta «Guardar / No guardar / Cancelar» y ejecuta file.save. Devuelve true si se puede seguir. */
        function askSave(dc)
        {
            if (dc) activate(dc.id);
            var name = dc ? '«' + dc.title + '»' : 'los documentos';
            return dialog({
                title: appTitle(), icon: null, width: 'sm',
                content: h('p', { class: 'ox-dlg-text' }, '¿Desea guardar los cambios de ' + name + '?'),
                buttons: [{ id: 'save', label: 'Guardar', primary: true }, { id: 'discard', label: 'No guardar' }, { id: 'cancel', label: 'Cancelar', cancel: true }]
            }).then(function (r)
            {
                if (r === 'cancel') return false;
                if (r === 'discard') return true;
                if (!app.commands.has('file.save')) return true;
                return app.commands.run('file.save', undefined, { source: 'api' }).then(function () { return !(dc ? dc.dirty : false); });
            });
        }
        function closeDoc(id, reason)
        {
            var dc = docById[id];
            if (!dc) return Promise.resolve(false);
            reason = reason || 'api';
            if (!api.emit('documentclosing', { id: id, reason: reason }, true)) return Promise.resolve(false);
            var go = (dc.dirty && docDef.guardOnClose && reason === 'user') ? askSave(dc) : Promise.resolve(true);
            return go.then(function (ok)
            {
                if (!ok || !docById[id]) return false;
                var i = docs.indexOf(dc);
                docs.splice(i, 1); delete docById[id];
                if (dc.tab) dc.tab.remove();
                dc.el.remove();
                var hadFocus = false;
                if (activeDoc === dc)
                {
                    activeDoc = null;
                    var next = docs[i] || docs[i - 1];
                    if (next) activate(next.id, reason === 'user' && useTabs);
                    else { syncDocContexts(); api.emit('documentactivate', { id: null, previous: id }); hadFocus = true; }
                }
                updateEmpty();
                updateOverflow();
                api.emit('documentclosed', { id: id });
                if (hadFocus && newBtn) newBtn.focus();
                api.invalidate();
                return true;
            });
        }
        function closeMany(list)
        {
            var p = Promise.resolve(true);
            list.forEach(function (dc) { p = p.then(function (ok) { return ok === false ? false : closeDoc(dc.id, 'user'); }); });
            return p;
        }
        app.documents = {
            add: addDoc,
            activate: function (id) { return activate(id, false); },
            setDirty: setDirty,
            update: updateDoc,
            close: function (id, o) { return closeDoc(id, (o && o.reason) || 'api'); },
            get: function (id) { var dc = docById[id]; return dc ? dc.pub : null; },
            list: function () { return docs.map(publicDoc); },
            get active() { return publicDoc(activeDoc); },
            get dirty() { return anyDirty(); }
        };
        Object.defineProperty(app, 'workspace', { configurable: true, get: function () { return useTabs ? (activeDoc ? activeDoc.el : docArea) : docArea; } });
        updateEmpty();
        syncDocContexts();
        app.commands.register({
            'ox.document.next': { label: 'Documento siguiente', icon: 'pestana', shortcut: 'Ctrl+Tab', whileTyping: true, enabled: function () { return docs.length > 1; },
                run: function () { var i = docs.indexOf(activeDoc); activate(docs[(i + 1) % docs.length].id, useTabs && dentro(tabList, api.deepActive())); } },
            'ox.document.prev': { label: 'Documento anterior', shortcut: 'Ctrl+Shift+Tab', whileTyping: true, enabled: function () { return docs.length > 1; },
                run: function () { var i = docs.indexOf(activeDoc); activate(docs[(i - 1 + docs.length) % docs.length].id, useTabs && dentro(tabList, api.deepActive())); } },
            'ox.document.close': { label: 'Cerrar documento', icon: 'cerrar', shortcut: 'Ctrl+F4', whileTyping: true, enabled: function () { return !!(activeDoc && activeDoc.closable !== false); },
                run: function (id) { var t = id && docById[id] ? id : (activeDoc && activeDoc.id); return t ? closeDoc(t, 'user') : false; } }
        });
        api.addFocusRegion({
            name: 'document', order: 30, el: function () { return center; },
            focus: function ()
            {
                var box = activeDoc ? activeDoc.el : (useTabs ? center : docArea);
                if (tryFocusIn(box)) return;
                if (activeDoc && activeDoc.tab) { activeDoc.tab.focus(); return; }
                if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '-1');
                box.focus();
            }
        });

        /** Enfoca el primer elemento que de verdad acepte el foco (edit-table primero). */
        function tryFocusIn(box)
        {
            var sel = 'edit-table, [tabindex]:not([tabindex="-1"]), button:not([disabled]), [href], input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])';
            var list = box.querySelectorAll(sel);
            for (var i = 0; i < list.length && i < 50; i++)
            {
                var el = list[i];
                if (el.offsetParent === null) continue;
                try { el.focus({ preventScroll: false }); } catch (e) { continue; }
                var a = api.deepActive();
                if (a && a !== d.body && (box.contains(a) || (a.getRootNode && a.getRootNode().host && box.contains(a.getRootNode().host)))) return true;
            }
            return false;
        }

        // ---- Cierre de la ventana con cambios sin guardar (§10, §17) ----
        if (docDef.guardOnClose)
        {
            var ad = w.appdesk;
            if (ad && isFn(ad.on))
            {
                var asking = false;
                var onClosing = function (e)
                {
                    if (!anyDirty() || asking) { if (asking && e && e.preventDefault) e.preventDefault(); return; }
                    if (e && e.preventDefault) e.preventDefault();
                    asking = true;
                    var dirtyDocs = docs.filter(function (x) { return x.dirty; });
                    var p = Promise.resolve(true);
                    dirtyDocs.forEach(function (dc) { p = p.then(function (ok) { return ok ? askSave(dc) : false; }); });
                    p.then(function (ok)
                    {
                        asking = false;
                        if (!ok) return;
                        try { if (ad.windows && ad.windows.close) ad.windows.close(null, { force: true }); else w.close(); } catch (er) { console.error('[ox] appdesk.windows.close', er); }
                    }, function () { asking = false; });
                };
                ad.on('windows.closing', onClosing);
                cleanup.push(function () { try { if (isFn(ad.off)) ad.off('windows.closing', onClosing); } catch (e) { } });
            }
            else
            {
                listen(w, 'beforeunload', function (e) { if (anyDirty()) { e.preventDefault(); e.returnValue = ''; return ''; } });
            }
        }

        // =====================================================================================================
        // 4. Diálogos (§16 bis)
        // =====================================================================================================
        var dlgStack = [];       // { el, modal, scope, finish, primary, cancel }
        var zTop = 1;
        var WIDTHS = { sm: 360, md: 520, lg: 760 };
        var KIND_ICON = { info: 'informacion', ok: 'exito', warn: 'advertencia', error: 'error', question: 'ayuda' };
        function topModal() { for (var i = dlgStack.length - 1; i >= 0; i--) if (dlgStack[i].modal) return dlgStack[i]; return null; }
        api.setModalCheck(function () { var m = topModal(); return m ? m.scope : null; });
        function focusables(el)
        {
            return Array.prototype.filter.call(el.querySelectorAll('button, [href], input, select, textarea, edit-table, [tabindex]:not([tabindex="-1"])'), function (x)
            {
                return !x.disabled && x.tabIndex >= 0 && x.offsetParent !== null && !x.closest('[hidden]');
            });
        }
        function dialog(o)
        {
            o = o || {};
            var rec = null;
            var promise = new Promise(function (resolve)
            {
                var modal = o.modal !== false;
                var titleId = api.uid('ox-dlg-t');
                var prevFocus = api.deepActive();
                var width = typeof o.width === 'number' ? o.width : (WIDTHS[o.width] || 480);
                var btnDefs = Array.isArray(o.buttons) ? o.buttons : [{ id: 'ok', label: 'Aceptar', primary: true }];
                var closeX = h('button', { class: 'ox-dlg-hbtn ox-dlg-close', type: 'button', title: 'Cerrar (Esc)', 'aria-label': 'Cerrar' }, icon('cerrar', 16));
                var minB = modal ? null : h('button', { class: 'ox-dlg-hbtn ox-dlg-min', type: 'button', title: 'Minimizar a la barra de estado', 'aria-label': 'Minimizar' }, icon('quitar', 16));
                var header = h('div', { class: 'ox-dlg-header' },
                    o.icon ? h('span', { class: 'ox-dlg-icon' }, icon(o.icon, 20)) : null,
                    h('h2', { class: 'ox-dlg-title', id: titleId }, o.title || appTitle()), minB, closeX);
                var body = h('div', { class: 'ox-dlg-body' });
                var footer = h('div', { class: 'ox-dlg-footer' });
                var el = h('div', {
                    class: 'ox-dialog' + (modal ? ' is-modal' : ' is-modeless') + (o.className ? ' ' + o.className : ''), role: o.role || 'dialog',
                    'aria-modal': modal ? 'true' : null, 'aria-labelledby': titleId, tabindex: '-1', style: { width: width + 'px' }
                }, header, body, footer);
                var backdrop = modal ? h('div', { class: 'ox-dlg-backdrop' }, el) : null;
                var done = false, chip = null;
                var dlg = {
                    el: el, body: body,
                    close: function (id) { finish(id === undefined ? 'cancel' : id); },
                    setTitle: function (t) { header.querySelector('.ox-dlg-title').textContent = t; },
                    button: function (id) { return footer.querySelector('[data-ox-id="' + id + '"]'); },
                    get modal() { return modal; }
                };
                var btnEls = [];
                btnDefs.forEach(function (b)
                {
                    var be = h('button', {
                        class: 'ox-button' + (b.primary ? (b.danger ? ' ox-button-danger' : ' ox-button-primary') : (b.danger ? ' ox-button-danger-outline' : '')),
                        type: 'button', 'data-ox-id': b.id, disabled: b.enabled === false
                    }, b.icon ? icon(b.icon, 16) : null, b.label || b.id);
                    be.addEventListener('click', function () { press(b); });
                    btnEls.push({ def: b, el: be });
                    footer.append(be);
                });
                footer.hidden = !btnDefs.length;
                try
                {
                    var c = o.content;
                    if (c instanceof Node) body.append(c);
                    else if (isFn(c)) { var r = c(body, dlg); if (r instanceof Node) body.append(r); }
                    else if (c !== undefined && c !== null)
                    {
                        var s = String(c);
                        if (/^\s*</.test(s)) body.innerHTML = s;      // HTML propio de la app
                        else body.append(h('p', { class: 'ox-dlg-text' }, s));
                    }
                }
                catch (e) { console.error('[ox] contenido del diálogo', e); }

                var busy = false;
                function press(b)
                {
                    if (busy) return;
                    var r;
                    try { r = isFn(o.onButton) ? o.onButton(b.id, dlg) : true; }
                    catch (e) { console.error('[ox] onButton', e); r = false; }
                    if (r && isFn(r.then))
                    {
                        busy = true;
                        r.then(function (v) { busy = false; if (v !== false) finish(b.id); }, function (e) { busy = false; console.error('[ox] onButton', e); });
                        return;
                    }
                    if (r !== false) finish(b.id);
                }
                function finish(id)
                {
                    if (done) return; done = true;
                    (backdrop || el).remove();
                    if (chip) chip.remove();
                    var k = dlgStack.indexOf(rec); if (k >= 0) dlgStack.splice(k, 1);
                    if (prevFocus && prevFocus.isConnected && prevFocus.focus && !prevFocus.closest('[inert]')) { try { prevFocus.focus({ preventScroll: true }); } catch (e) { } }
                    api.invalidate();
                    resolve(id);
                }
                var primary = btnEls.find(function (x) { return x.def.primary; });
                var cancelB = btnEls.find(function (x) { return x.def.cancel; });
                rec = {
                    el: el, modal: modal, scope: api.uid('ox-dialog'),
                    finish: finish,
                    enter: function () { if (primary && !primary.el.disabled) press(primary.def); },
                    escape: function () { finish('cancel'); }
                };
                closeX.addEventListener('click', function () { finish('cancel'); });

                // Minimizar (no modal) a la barra de estado.
                if (minB) minB.addEventListener('click', function ()
                {
                    el.hidden = true;
                    chip = h('button', { class: 'ox-sb-chip', type: 'button', title: 'Restaurar «' + (o.title || '') + '»' }, o.icon ? icon(o.icon, 16) : icon('ventana', 16), h('span', {}, o.title || 'Diálogo'));
                    chip.addEventListener('click', function () { el.hidden = false; chip.remove(); chip = null; api.focusFirstIn(el); });
                    sbMinArea.append(chip);
                    sbMinArea.hidden = false;
                    if (prevFocus && prevFocus.isConnected && prevFocus.focus) try { prevFocus.focus(); } catch (e) { }
                });

                // Arrastrar por el título.
                header.addEventListener('pointerdown', function (e)
                {
                    if (e.button !== 0 || e.target.closest('button')) return;
                    var r = el.getBoundingClientRect();
                    var dx = e.clientX - r.left, dy = e.clientY - r.top;
                    el.style.position = 'fixed'; el.style.margin = '0';
                    el.style.left = r.left + 'px'; el.style.top = r.top + 'px';
                    el.classList.add('is-dragged');
                    header.setPointerCapture(e.pointerId);
                    function move(ev)
                    {
                        var x = clamp(ev.clientX - dx, 40 - r.width, w.innerWidth - 40);
                        var y = clamp(ev.clientY - dy, 0, w.innerHeight - 40);
                        el.style.left = x + 'px'; el.style.top = y + 'px';
                    }
                    function up() { header.removeEventListener('pointermove', move); header.removeEventListener('pointerup', up); header.removeEventListener('pointercancel', up); }
                    header.addEventListener('pointermove', move);
                    header.addEventListener('pointerup', up);
                    header.addEventListener('pointercancel', up);
                });
                // Traer al frente el no modal que se toca.
                if (!modal) el.addEventListener('pointerdown', function ()
                {
                    var k = dlgStack.indexOf(rec);
                    if (k >= 0 && k !== dlgStack.length - 1) { dlgStack.splice(k, 1); dlgStack.push(rec); }
                    zTop += 1; el.style.zIndex = String(zTop);   // sin mover el nodo (no rompe el clic)
                }, true);

                api.closeAllPopups();
                // Los modales siempre por encima de cualquier no modal (aunque el no modal se haya traído al frente).
                zTop += 1;
                (backdrop || el).style.zIndex = String(modal ? 100000 + zTop : zTop);
                api.regions.overlay.append(backdrop || el);
                if (!modal)
                {
                    // Posición inicial: centrado arriba, desplazado si hay otros.
                    var n = dlgStack.filter(function (x) { return !x.modal; }).length;
                    var r0 = el.getBoundingClientRect();
                    el.style.left = Math.max(8, Math.round((w.innerWidth - r0.width) / 2) + n * 24) + 'px';
                    el.style.top = Math.max(8, Math.round(w.innerHeight * 0.18) + n * 24) + 'px';
                }
                dlgStack.push(rec);
                function focoInicial()
                {
                    if (done) return;
                    var f = body.querySelector('[autofocus], input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
                    if (!f) f = primary ? primary.el : (btnEls[0] && btnEls[0].el);
                    (f || el).focus();
                    if (f && f.select && f.tagName === 'INPUT') try { f.select(); } catch (e) { }
                }
                // Modal: el foco entra de inmediato, para que una tecla oprimida justo después (Intro, Esc) no la reciba
                // el documento de atrás (p. ej. la edit-table que pidió la confirmación). Se repite tras el dibujo por si
                // el contenido enfoca algo propio.
                if (modal) focoInicial();
                setTimeout(function () { if (!dentro(el, api.deepActive())) focoInicial(); }, 0);
            });
            promise.close = function (id) { if (rec) rec.finish(id === undefined ? 'cancel' : id); };
            Object.defineProperty(promise, 'el', { get: function () { return rec ? rec.el : null; } });
            return promise;
        }
        // Teclado de los diálogos: Esc, Intro y atrapar el foco (captura, antes que los atajos globales).
        listen(d, 'keydown', function (e)
        {
            if (!dlgStack.length || e.defaultPrevented) return;
            var a = api.deepActive();
            var top = topModal();
            var target = top;
            if (!top)
            {
                // No modal: solo si el foco está dentro.
                for (var i = dlgStack.length - 1; i >= 0; i--) if (dentro(dlgStack[i].el, a)) { target = dlgStack[i]; break; }
                if (!target) return;
            }
            // Un menú abierto (p. ej. un combo dentro del diálogo) atiende su propio Esc.
            if (api.regions.overlay.querySelector('.ox-menu')) return;
            if (e.key === 'Escape')
            {
                var et = tablaDe(a);
                if (et && et.Editing) return;   // Esc cancela primero la edición de la celda (como Excel)
                e.preventDefault(); e.stopPropagation(); target.escape(); return;
            }
            if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.shiftKey)
            {
                var tag = a && a.tagName;
                if (tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A' || (a && a.isContentEditable) || tablaDe(a)) return;
                if (tag === 'SELECT') return;
                if (!dentro(target.el, a) && a !== d.body) return;
                e.preventDefault(); e.stopPropagation();
                target.enter();
                return;
            }
            if (e.key === 'Tab' && top)
            {
                var f = focusables(top.el);
                if (!f.length) { e.preventDefault(); top.el.focus(); return; }
                var first = f[0], last = f[f.length - 1];
                var inside = dentro(top.el, a);
                if (!inside) { e.preventDefault(); first.focus(); }
                else if (e.shiftKey && (a === first || a === top.el)) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
            }
        }, true);
        listen(d, 'focusin', function (e)
        {
            var top = topModal();
            if (!top) return;
            var t = e.target;
            if (top.el.contains(t)) return;
            if (t && t.closest && (t.closest('.ox-menu') || t.closest('.ox-dialog'))) return;
            var f = focusables(top.el);
            (f[0] || top.el).focus();
        });

        function kindBody(msg, kind)
        {
            var k = KIND_ICON[kind] ? kind : null;
            return h('div', { class: 'ox-msg' + (k ? ' ox-msg-' + k : '') },
                k ? h('span', { class: 'ox-msg-icon' }, icon(KIND_ICON[k], 32)) : null,
                h('p', { class: 'ox-msg-text' }, msg == null ? '' : String(msg)));
        }
        var KIND_TITLE = { info: 'Información', ok: 'Listo', warn: 'Advertencia', error: 'Error' };
        app.dialog = dialog;
        app.alert = function (msg, o)
        {
            o = o || {};
            var kind = o.kind || 'info';
            return dialog({ title: o.title || KIND_TITLE[kind] || appTitle(), width: o.width || 'sm', className: 'ox-dialog-msg', role: 'alertdialog',
                content: kindBody(msg, kind), buttons: [{ id: 'ok', label: o.okLabel || 'Aceptar', primary: true, cancel: true }] }).then(function () { return undefined; });
        };
        app.confirm = function (msg, o)
        {
            o = o || {};
            var kind = o.kind || (o.danger ? 'warn' : 'question');
            return dialog({ title: o.title || 'Confirmar', width: o.width || 'sm', className: 'ox-dialog-msg', role: 'alertdialog',
                content: kindBody(msg, kind),
                buttons: [{ id: 'ok', label: o.okLabel || 'Aceptar', primary: true, danger: !!o.danger },
                    { id: 'cancel', label: o.cancelLabel || 'Cancelar', cancel: true }] }).then(function (r) { return r === 'ok'; });
        };
        app.prompt = function (msg, o)
        {
            o = o || {};
            var input = o.multiline
                ? h('textarea', { class: 'ox-textarea', rows: '4', placeholder: o.placeholder || null })
                : h('input', { class: 'ox-input', type: o.type || 'text', placeholder: o.placeholder || null, spellcheck: 'false' });
            input.value = o.value == null ? '' : String(o.value);
            var lblId = api.uid('ox-prompt');
            var showLabel = !!o.title;
            if (!showLabel) input.setAttribute('aria-label', String(msg));
            else input.setAttribute('aria-labelledby', lblId);
            var content = h('div', { class: 'ox-form' },
                showLabel ? h('label', { class: 'ox-prompt-label', id: lblId }, String(msg)) : null, input,
                o.description ? h('p', { class: 'ox-muted ox-prompt-desc' }, o.description) : null);
            return dialog({ title: o.title || String(msg), width: o.width || 'sm', content: content,
                buttons: [{ id: 'ok', label: o.okLabel || 'Aceptar', primary: true }, { id: 'cancel', label: o.cancelLabel || 'Cancelar', cancel: true }],
                onButton: function (id) { return id !== 'ok' || !isFn(o.validate) || o.validate(input.value) !== false; } })
                .then(function (r) { return r === 'ok' ? input.value : null; });
        };

        // =====================================================================================================
        // 5. Barra de estado (§8)
        // =====================================================================================================
        var sbDef = def.statusbar || {};
        var sbLeft = h('div', { class: 'ox-sb-group ox-sb-left' });
        var sbRight = h('div', { class: 'ox-sb-group ox-sb-right' });
        var sbMsg = h('div', { class: 'ox-sb-msg', role: 'status', 'aria-live': 'polite', hidden: true });
        var sbMinArea = h('div', { class: 'ox-sb-min', hidden: true });
        var sbRoot = h('footer', { class: 'ox-statusbar', 'aria-label': 'Barra de estado', tabindex: '-1' }, sbLeft, sbMsg, sbMinArea, h('div', { class: 'ox-sb-fill' }), sbRight);
        api.regions.status.append(sbRoot);
        var sbItems = [];   // { id, item, side, el, upd, dynamic }
        var sbById = {};
        var sbHidden = (api.store.get('statusbar', {}) || {}).hidden || [];
        var TYPE_LABEL = { zoom: 'Zoom', progress: 'Progreso', 'table-summary': 'Resumen de la selección (Promedio, Recuento, Suma)', custom: 'Elemento' };
        function sbLabel(it)
        {
            if (it.label) return it.label;
            if (it.type && it.type !== 'text' && TYPE_LABEL[it.type]) return TYPE_LABEL[it.type];
            var t = typeof it.text === 'string' ? it.text : val(it.text, api.ctx());
            return t ? String(t) : it.id;
        }
        function sbVisible(rec)
        {
            if (sbHidden.indexOf(rec.id) >= 0) return false;
            if (rec.item.visible !== undefined && !val(rec.item.visible, api.ctx())) return false;
            return true;
        }
        function buildText(rec)
        {
            var it = rec.item;
            var el = rec.el;
            var isBtn = !!it.command;
            var inner = h(isBtn ? 'button' : 'span', { class: 'ox-sb-text' + (isBtn ? ' ox-sb-btn' : ''), type: isBtn ? 'button' : null });
            el.append(inner);
            if (isBtn) inner.addEventListener('click', function () { app.commands.run(rec.item.command, rec.item.arg, { source: 'statusbar' }); });
            var lastKey = null;
            return {
                update: function ()
                {
                    var it2 = rec.item;
                    var txt = val(it2.text, api.ctx());
                    // Solo se redibuja si cambió (redibujar en cada refresco rompe el clic: focusin → invalidate).
                    var key = (it2.icon || '') + '|' + (txt == null ? '' : String(txt));
                    if (key !== lastKey)
                    {
                        lastKey = key;
                        inner.replaceChildren();
                        if (it2.icon) inner.append(icon(it2.icon, 16));
                        if (txt != null && txt !== '') inner.append(h('span', { class: 'ox-sb-label' }, String(txt)));
                    }
                    var tip = it2.tooltip || (it2.command ? (app.commands.meta(it2.command).label || '') : '');
                    if (tip) inner.title = typeof tip === 'object' ? (tip.title || '') : String(tip); else inner.removeAttribute('title');
                    if (isBtn) { var st = app.commands.state(it2.command, it2.arg); inner.disabled = !st.exists || !st.enabled; if (!txt) inner.setAttribute('aria-label', tip || it2.id); }
                }
            };
        }
        function buildProgress(rec)
        {
            var lab = h('span', { class: 'ox-sb-label' });
            var bar = h('span', { class: 'ox-sb-progress-fill' });
            var track = h('span', { class: 'ox-sb-ptrack', role: 'progressbar', 'aria-valuemin': '0' }, bar);
            rec.el.append(lab, track);
            return {
                update: function ()
                {
                    var it = rec.item;
                    var label = val(it.label, api.ctx()) || val(it.text, api.ctx()) || '';
                    lab.textContent = label;
                    lab.hidden = !label;
                    track.setAttribute('aria-label', label || 'Progreso');
                    var max = Number(it.max) || 100;
                    var v = it.value;
                    if (v === null || v === undefined || isNaN(Number(v)))
                    {
                        track.classList.add('is-indeterminate');
                        bar.style.width = '';
                        track.removeAttribute('aria-valuenow');
                    }
                    else
                    {
                        track.classList.remove('is-indeterminate');
                        var pct = clamp(Number(v) / max * 100, 0, 100);
                        bar.style.width = pct + '%';
                        track.setAttribute('aria-valuemax', String(max));
                        track.setAttribute('aria-valuenow', String(Number(v)));
                        track.title = Math.round(pct) + ' %';
                    }
                }
            };
        }
        function zoomValue(it)
        {
            if (typeof it.value === 'number') return it.value;
            if (it.command) { var st = app.commands.state(it.command); if (typeof st.value === 'number') return st.value; if (st.value != null && !isNaN(Number(st.value))) return Number(st.value); }
            return 100;
        }
        function buildZoom(rec)
        {
            var minus = h('button', { class: 'ox-sb-btn ox-sb-zbtn', type: 'button', title: 'Alejar', 'aria-label': 'Alejar' }, icon('quitar', 16));
            var plus = h('button', { class: 'ox-sb-btn ox-sb-zbtn', type: 'button', title: 'Acercar', 'aria-label': 'Acercar' }, icon('agregar', 16));
            var slider = h('input', { class: 'ox-sb-slider', type: 'range', 'aria-label': 'Zoom' });
            var pct = h('button', { class: 'ox-sb-btn ox-sb-pct', type: 'button', title: 'Nivel de zoom (clic: 100 %)' }, '100 %');
            rec.el.append(minus, slider, plus, pct);
            function lim() { var it = rec.item; return { min: Number(it.min) || 10, max: Number(it.max) || 400, step: Number(it.step) || 10 }; }
            function setZ(v)
            {
                var L = lim();
                v = Math.round(clamp(v, L.min, L.max));
                var it = rec.item;
                if (v === zoomValue(it)) return;
                it.value = v;
                upd.update();
                if (it.command) app.commands.run(it.command, v, { source: 'statusbar' });
                api.emit('statuschange', { id: rec.id, value: v });
            }
            minus.addEventListener('click', function () { var L = lim(); setZ(zoomValue(rec.item) - L.step); });
            plus.addEventListener('click', function () { var L = lim(); setZ(zoomValue(rec.item) + L.step); });
            pct.addEventListener('click', function () { setZ(100); });
            slider.addEventListener('input', function () { setZ(Number(slider.value)); });
            var upd = {
                update: function ()
                {
                    var L = lim(), v = zoomValue(rec.item);
                    slider.min = String(L.min); slider.max = String(L.max); slider.step = '1';
                    if (d.activeElement !== slider) slider.value = String(v);
                    // Relleno de la pista hasta el valor (como Office).
                    slider.style.setProperty('--ox-pct', ((v - L.min) / (L.max - L.min) * 100) + '%');
                    pct.textContent = Math.round(v) + ' %';
                    minus.disabled = v <= L.min; plus.disabled = v >= L.max;
                }
            };
            return upd;
        }
        function buildCustom(rec)
        {
            var r;
            try { r = isFn(rec.item.render) ? rec.item.render(rec.el, api.ctx()) : null; } catch (e) { console.error('[ox] barra de estado ' + rec.id, e); }
            return r && isFn(r.update) ? r : null;
        }
        function buildItem(rec)
        {
            rec.el.replaceChildren();
            rec.pending = false;
            var t = rec.item.type || 'text';
            var u = null;
            try
            {
                if (t === 'text') u = buildText(rec);
                else if (t === 'progress') u = buildProgress(rec);
                else if (t === 'zoom') u = buildZoom(rec);
                else if (t === 'custom') u = buildCustom(rec);
                else if (isFn(api.statusTypes[t])) { var r = api.statusTypes[t](rec.el, rec.item, app, api); u = r && isFn(r.update) ? r : null; }
                else rec.pending = true;
            }
            catch (e) { console.error('[ox] barra de estado ' + rec.id, e); }
            rec.upd = u;
            rec.el.classList.toggle('is-empty', rec.pending);
            updateItem(rec);
        }
        function updateItem(rec)
        {
            var vis = sbVisible(rec) && !rec.pending;
            rec.el.hidden = !vis;
            if (vis && rec.upd) { try { rec.upd.update(); } catch (e) { console.error('[ox] barra de estado ' + rec.id, e); } }
        }
        function addSbItem(it, side, dynamic, before)
        {
            if (!it) return null;
            if (typeof it === 'string') it = { id: it, type: 'text', text: it };
            it = Object.assign({}, it);
            if (!it.id) it.id = api.uid('sb');
            if (sbById[it.id]) { api.warn('elemento repetido en la barra de estado: ' + it.id); return sbById[it.id]; }
            var rec = { id: it.id, item: it, side: side, dynamic: !!dynamic };
            rec.el = h('div', { class: 'ox-sb-item ox-sb-t-' + (it.type || 'text'), 'data-ox-id': it.id });
            var host = side === 'right' ? sbRight : sbLeft;
            if (before && before.parentNode === host) host.insertBefore(rec.el, before); else host.append(rec.el);
            sbItems.push(rec); sbById[it.id] = rec;
            buildItem(rec);
            return rec;
        }
        (sbDef.left || []).forEach(function (it) { addSbItem(it, 'left'); });
        (sbDef.right || []).forEach(function (it) { addSbItem(it, 'right'); });
        api.ready(function () { sbItems.forEach(function (rec) { if (rec.pending) buildItem(rec); }); });
        api.onRefresh(function () { sbItems.forEach(updateItem); });

        var msgTimer = null;
        var MSG_ICON = { info: 'informacion', ok: 'exito', warn: 'advertencia', error: 'error' };
        app.statusbar = {
            set: function (id, changes)
            {
                var rec = sbById[id];
                if (!rec)
                {
                    if (changes && changes.type) { var nv = Object.assign({ id: id }, changes); addSbItem(nv, changes.side === 'right' ? 'right' : 'left', true); return; }
                    api.warn('elemento de barra de estado desconocido: ' + id); return;
                }
                var rebuild = changes && ((changes.type && changes.type !== rec.item.type) || 'command' in changes || 'render' in changes);
                Object.assign(rec.item, changes || {});
                if (rebuild) buildItem(rec); else updateItem(rec);
            },
            get: function (id) { var rec = sbById[id]; return rec ? rec.el : null; },
            message: function (text, o)
            {
                o = o || {};
                clearTimeout(msgTimer);
                if (text === null || text === undefined || text === '') { sbMsg.hidden = true; sbMsg.replaceChildren(); return; }
                var kind = MSG_ICON[o.kind] ? o.kind : 'info';
                sbMsg.className = 'ox-sb-msg ox-sb-msg-' + kind;
                sbMsg.replaceChildren(icon(MSG_ICON[kind], 16), h('span', { class: 'ox-sb-label' }, String(text)));
                sbMsg.title = String(text);
                sbMsg.hidden = false;
                var t = o.timeout === undefined ? (kind === 'error' ? 8000 : 5000) : o.timeout;
                if (t > 0) msgTimer = setTimeout(function () { sbMsg.hidden = true; sbMsg.replaceChildren(); }, t);
                if (o.notify && w.appdesk && isFn(w.appdesk.notify))
                {
                    try { w.appdesk.notify({ title: o.title || appTitle(), body: String(text), url: o.url }); } catch (e) { console.error('[ox] appdesk.notify', e); }
                }
            },
            progress: function (id, o)
            {
                var rec = sbById[id];
                if (o === null || o === false)
                {
                    if (!rec) return;
                    if (rec.dynamic) { rec.el.remove(); sbItems.splice(sbItems.indexOf(rec), 1); delete sbById[id]; }
                    else { rec.item.value = null; rec.el.hidden = true; rec.item.visible = false; }
                    return;
                }
                o = o || {};
                if (!rec) { rec = addSbItem({ id: id, type: 'progress', label: o.label, value: o.value, max: o.max }, 'left', true, null); return; }
                if (rec.item.type !== 'progress') { api.warn('el elemento ' + id + ' no es de tipo progress'); return; }
                if (!rec.dynamic && rec.item.visible === false) delete rec.item.visible;
                ['value', 'max', 'label'].forEach(function (k) { if (k in o) rec.item[k] = o[k]; });
                updateItem(rec);
            },
            get el() { return sbRoot; }
        };
        // Personalizar barra de estado (clic derecho).
        sbRoot.addEventListener('contextmenu', function (e)
        {
            if (e.target.closest('input, textarea')) return;
            var items = [{ type: 'header', label: 'Personalizar barra de estado' }];
            sbItems.filter(function (r) { return !r.dynamic && !r.pending; }).forEach(function (rec)
            {
                items.push({
                    label: sbLabel(rec.item), checked: sbHidden.indexOf(rec.id) < 0, arg: rec.id,
                    run: function (id)
                    {
                        var k = sbHidden.indexOf(id);
                        if (k >= 0) sbHidden.splice(k, 1); else sbHidden.push(id);
                        api.store.set('statusbar', { hidden: sbHidden });
                        updateItem(sbById[id]);
                    }
                });
            });
            app.contextMenu(e, items, { className: 'ox-sb-menu' });
        });
        api.addFocusRegion({ name: 'statusbar', order: 60, el: function () { return sbRoot; } });
        app.on('error', function (e)
        {
            var err = e.error || (e.detail && e.detail.error);
            var lbl = e.id ? (app.commands.meta(e.id).label || e.id) : '';
            app.statusbar.message((lbl ? lbl + ': ' : '') + (err && err.message ? err.message : String(err || 'Error')), { kind: 'error' });
        });

        // =====================================================================================================
        // 6. Archivo / backstage (§7)
        // =====================================================================================================
        var bsDef = def.backstage || null;
        var bsItems = bsDef && Array.isArray(bsDef.items) ? bsDef.items : [];
        if (!bsItems.length) bsItems = [{ id: 'opciones', label: 'Opciones', icon: 'configuracion', page: { type: 'options' }, position: 'bottom' }];
        var bsTitle = (bsDef && bsDef.title) || 'Archivo';
        var bsBack = h('button', { class: 'ox-bs-back', type: 'button', title: 'Volver (Esc)', 'aria-label': 'Volver' }, icon('atras', 20));
        var bsNavTop = h('div', { class: 'ox-bs-navgroup' });
        var bsNavBottom = h('div', { class: 'ox-bs-navgroup ox-bs-navbottom' });
        var bsNav = h('nav', { class: 'ox-bs-nav', 'aria-label': bsTitle }, bsBack, h('div', { class: 'ox-bs-apptitle' }, bsTitle), bsNavTop, bsNavBottom);
        var bsContent = h('div', { class: 'ox-bs-content', role: 'region', 'aria-live': 'polite' });
        var bsRoot = h('div', { class: 'ox-backstage', role: 'dialog', 'aria-modal': 'true', 'aria-label': bsTitle, hidden: true }, bsNav, h('div', { class: 'ox-bs-main' }, bsContent));
        app.el.append(bsRoot);
        var bsButtons = [];   // { it, el }
        var bsCurrent = null, bsOpen = false, bsPrevFocus = null;
        bsItems.forEach(function (it)
        {
            var host = it && it.position === 'bottom' ? bsNavBottom : bsNavTop;
            if (it === '-' || (it && it.type === 'separator')) { host.append(h('div', { class: 'ox-bs-sep', role: 'separator' })); return; }
            if (!it) return;
            var meta = it.command ? app.commands.meta(it.command) : {};
            var b = h('button', { class: 'ox-bs-item', type: 'button', 'data-ox-id': it.id || it.command, 'aria-current': null },
                h('span', { class: 'ox-bs-item-icon' }, (it.icon || meta.icon) ? icon(it.icon || meta.icon, 20) : null),
                h('span', { class: 'ox-bs-item-label' }, it.label || meta.label || it.id));
            b.addEventListener('click', function ()
            {
                if (it.page) { selectPage(it.id); return; }
                if (it.command) { closeBackstage(true); app.commands.run(it.command, it.arg, { source: 'menu' }); return; }
                if (isFn(it.run)) { closeBackstage(true); it.run(it.arg); }
            });
            bsButtons.push({ it: it, el: b });
            host.append(b);
        });
        function bsRefresh()
        {
            if (!bsOpen) return;
            bsButtons.forEach(function (x)
            {
                var it = x.it;
                x.el.hidden = it.visible !== undefined && !val(it.visible, api.ctx());
                if (it.command && !it.page) { var st = app.commands.state(it.command, it.arg); x.el.disabled = !st.exists || !st.enabled; }
                else if (it.enabled !== undefined) x.el.disabled = !val(it.enabled, api.ctx());
            });
        }
        api.onRefresh(bsRefresh);
        bsNav.addEventListener('keydown', function (e)
        {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
            var list = [bsBack].concat(bsButtons.map(function (x) { return x.el; })).filter(function (x) { return !x.disabled && !x.hidden; });
            var i = list.indexOf(d.activeElement);
            var j = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : e.key === 'ArrowDown' ? (i + 1) % list.length : (i <= 0 ? list.length - 1 : i - 1);
            e.preventDefault();
            list[j].focus();
        });
        bsBack.addEventListener('click', function () { closeBackstage(); });
        function pageTitle(t) { return h('h1', { class: 'ox-bs-title' }, t); }
        function runAndClose(cmd, arg)
        {
            closeBackstage(true);
            if (cmd) app.commands.run(cmd, arg, { source: 'menu' });
        }
        function listRows(items, cls)
        {
            var list = h('div', { class: 'ox-bs-list' + (cls ? ' ' + cls : ''), role: 'list' });
            (items || []).forEach(function (r)
            {
                if (!r) return;
                var st = r.command ? app.commands.state(r.command, r.arg) : { exists: true, enabled: true };
                var row = h('button', { class: 'ox-bs-row', type: 'button', role: 'listitem', disabled: r.command ? (!st.exists || !st.enabled) : !isFn(r.run), title: r.description || r.label },
                    h('span', { class: 'ox-bs-row-icon' }, icon(r.icon || 'documento', 24)),
                    h('span', { class: 'ox-bs-row-text' }, h('span', { class: 'ox-bs-row-label' }, r.label || ''), r.description ? h('span', { class: 'ox-bs-row-desc' }, r.description) : null),
                    r.detail ? h('span', { class: 'ox-bs-row-detail' }, r.detail) : null);
                row.addEventListener('click', function () { if (r.command) runAndClose(r.command, r.arg); else { closeBackstage(true); r.run(r.arg); } });
                list.append(row);
            });
            if (!list.children.length) list.append(h('p', { class: 'ox-bs-none' }, 'No hay elementos.'));
            return list;
        }
        function greeting() { var hr = new Date().getHours(); return hr < 12 ? 'Buenos días' : hr < 19 ? 'Buenas tardes' : 'Buenas noches'; }
        function renderHome(el, it, pg)
        {
            el.append(h('h1', { class: 'ox-bs-title ox-bs-greeting' }, val(pg.greeting, api.ctx()) || greeting()));
            var templates = val(pg.templates, api.ctx());
            if (!templates && docDef.newCommand) templates = [{ label: 'Documento en blanco', icon: 'archivo-nuevo', command: docDef.newCommand }];
            if (templates && templates.length)
            {
                var tiles = h('div', { class: 'ox-bs-tiles', role: 'list' });
                templates.forEach(function (t)
                {
                    var st = t.command ? app.commands.state(t.command, t.arg) : { exists: true, enabled: true };
                    var tile = h('button', { class: 'ox-bs-tile', type: 'button', role: 'listitem', disabled: t.command ? (!st.exists || !st.enabled) : !isFn(t.run) },
                        h('span', { class: 'ox-bs-tile-thumb' }, t.image ? h('img', { src: t.image, alt: '' }) : icon(t.icon || 'archivo-nuevo', 32)),
                        h('span', { class: 'ox-bs-tile-label' }, t.label || ''),
                        t.description ? h('span', { class: 'ox-bs-tile-desc' }, t.description) : null);
                    tile.addEventListener('click', function () { if (t.command) runAndClose(t.command, t.arg); else { closeBackstage(true); t.run(t.arg); } });
                    tiles.append(tile);
                });
                el.append(h('section', { class: 'ox-bs-section' }, h('h2', { class: 'ox-bs-sub' }, pg.templatesTitle || 'Nuevo'), tiles));
            }
            var recent = val(pg.recent, api.ctx());
            if (recent)
            {
                var sec = h('section', { class: 'ox-bs-section' }, h('h2', { class: 'ox-bs-sub' }, pg.recentTitle || 'Recientes'));
                var fill = function (list) { sec.append(listRows(list, 'ox-bs-recent')); };
                if (isFn(recent.then)) recent.then(fill, function () { fill([]); }); else fill(recent);
                el.append(sec);
            }
            if (isFn(pg.render)) pg.render(el, api.ctx());
        }
        function renderList(el, it, pg)
        {
            el.append(pageTitle(pg.title || it.label));
            var items = val(pg.items, api.ctx());
            if (items && isFn(items.then)) { var ph = h('p', { class: 'ox-bs-none' }, 'Cargando…'); el.append(ph); items.then(function (l) { ph.replaceWith(listRows(l)); }); }
            else el.append(listRows(items));
        }
        function renderInfo(el, it, pg)
        {
            el.append(pageTitle(pg.title || it.label || 'Información'));
            if (isFn(pg.render)) { var box = h('div', { class: 'ox-bs-card' }); el.append(box); pg.render(box, api.ctx()); dedupTitle(el.querySelector('.ox-bs-title'), box); return; }
            var dc = activeDoc;
            el.append(h('div', { class: 'ox-bs-card ox-bs-facts' },
                fact('Aplicación', appTitle()),
                fact('Documento', dc ? dc.title : '(ninguno)'),
                fact('Estado', dc ? (dc.dirty ? 'Con cambios sin guardar' : 'Guardado') : '—'),
                fact('Biblioteca', 'InduxsoftOffice ' + InduxsoftOffice.version)));
        }
        function fact(l, v) { return h('div', { class: 'ox-bs-fact' }, h('span', { class: 'ox-bs-fact-label' }, l), h('span', { class: 'ox-bs-fact-value' }, v)); }
        function optSection(title, desc)
        {
            var body = h('div', { class: 'ox-bs-opt-body' });
            var sec = h('section', { class: 'ox-bs-opt' }, h('h2', { class: 'ox-bs-sub' }, title), desc ? h('p', { class: 'ox-muted ox-bs-opt-desc' }, desc) : null, body);
            return { el: sec, body: body };
        }
        function renderOptions(el, it, pg)
        {
            el.append(pageTitle(pg.title || it.label || 'Opciones'));
            var ap = optSection('Apariencia', 'Personalice el aspecto de ' + appTitle() + '.');
            var selId = api.uid('ox-opt');
            var sel = h('select', { class: 'ox-select ox-bs-opt-select', id: selId },
                h('option', { value: 'auto' }, 'Usar la configuración del sistema'),
                h('option', { value: 'claro' }, 'Claro'),
                h('option', { value: 'oscuro' }, 'Oscuro'));
            sel.value = app.theme;
            sel.addEventListener('change', function () { app.commands.run('ox.theme', sel.value, { source: 'menu' }); });
            var chk = h('input', { type: 'checkbox', class: 'ox-check', 'data-ox-id': 'opt-touch' });
            chk.checked = d.documentElement.getAttribute('data-ox-density') === 'tactil';
            chk.addEventListener('change', function () { app.commands.run('ox.density', chk.checked ? 'tactil' : 'normal', { source: 'menu' }); });
            ap.body.append(
                h('div', { class: 'ox-bs-opt-row' }, h('label', { for: selId, class: 'ox-bs-opt-label' }, 'Tema'), sel),
                h('div', { class: 'ox-bs-opt-row' }, h('span', { class: 'ox-bs-opt-label' }, 'Modo táctil'),
                    h('label', { class: 'ox-check-label' }, chk, h('span', {}, 'Optimizar para toque (botones y espacios más grandes)'))));
            var off = app.on('themechange', function () { sel.value = app.theme; chk.checked = d.documentElement.getAttribute('data-ox-density') === 'tactil'; });
            bsPageCleanup.push(off);
            el.append(ap.el);
            // Secciones de la app (0.2): page.sections = [{ title, description, render(el, ctx) }].
            (pg.sections || []).forEach(function (s)
            {
                if (!s) return;
                var sx = optSection(s.title || '', s.description);
                try { if (isFn(s.render)) s.render(sx.body, api.ctx()); } catch (e) { console.error('[ox] opciones', e); }
                el.append(sx.el);
            });
            if (isFn(pg.render)) pg.render(el, api.ctx());
        }
        function renderCustom(el, it, pg)
        {
            var t = pg.title !== undefined ? pg.title : it.label;
            var ttl = t ? pageTitle(t) : null;
            if (ttl) el.append(ttl);
            var box = h('div', { class: 'ox-bs-custom' });
            el.append(box);
            if (isFn(pg.render)) pg.render(box, api.ctx());
            dedupTitle(ttl, box);
        }
        // Si la página de la app ya trae su propio título igual (h1/h2 al principio), no se repite el nuestro.
        function dedupTitle(ttl, box)
        {
            if (!ttl || !box) return;
            var first = box.firstElementChild;
            while (first && !/^H[12]$/.test(first.tagName) && !first.textContent.trim()) first = first.nextElementSibling;
            if (first && /^H[12]$/.test(first.tagName) && first.textContent.trim().toLowerCase() === ttl.textContent.trim().toLowerCase()) ttl.remove();
        }
        var bsPageCleanup = [];
        function selectPage(id)
        {
            var x = bsButtons.find(function (b) { return b.it.page && b.it.id === id && !b.el.hidden; }) || bsButtons.find(function (b) { return b.it.page && !b.el.hidden; });
            if (!x) return null;
            bsPageCleanup.forEach(function (f) { try { f(); } catch (e) { } }); bsPageCleanup = [];
            bsCurrent = x.it.id;
            bsButtons.forEach(function (b) { var on = b === x; b.el.classList.toggle('is-active', on); if (on) b.el.setAttribute('aria-current', 'page'); else b.el.removeAttribute('aria-current'); });
            var pg = x.it.page || {};
            var t = pg.type || 'custom';
            var page = h('div', { class: 'ox-bs-page ox-bs-page-' + t, 'data-ox-page': x.it.id });
            bsContent.replaceChildren(page);
            bsContent.setAttribute('aria-label', x.it.label || x.it.id);
            bsContent.scrollTop = 0;
            try
            {
                if (t === 'home') renderHome(page, x.it, pg);
                else if (t === 'list') renderList(page, x.it, pg);
                else if (t === 'info') renderInfo(page, x.it, pg);
                else if (t === 'options') renderOptions(page, x.it, pg);
                else renderCustom(page, x.it, pg);
            }
            catch (e) { console.error('[ox] página de Archivo ' + x.it.id, e); }
            if (bsOpen) api.emit('backstage', { open: true, page: bsCurrent });
            return x;
        }
        function openBackstage(pageId)
        {
            var wasOpen = bsOpen;
            if (!wasOpen)
            {
                api.closeAllPopups();
                bsPrevFocus = api.deepActive();
                bsOpen = true;
                bsRoot.hidden = false;
                setInert(api.regions.top, true); setInert(api.regions.main, true); setInert(api.regions.status, true);
                bsRefresh();
            }
            var first = bsButtons.find(function (b) { return b.it.page; });
            var x = selectPage(pageId || (wasOpen ? bsCurrent : null) || (first && first.it.id));
            if (!wasOpen)
            {
                app.context.set('backstage.open', true);
                if (!x) api.emit('backstage', { open: true, page: null });
                setTimeout(function () { var f = x ? x.el : bsBack; if (bsOpen) f.focus(); }, 0);
            }
            else if (x) x.el.focus();
        }
        function closeBackstage(noRestore)
        {
            if (!bsOpen) return;
            bsOpen = false;
            bsPageCleanup.forEach(function (f) { try { f(); } catch (e) { } }); bsPageCleanup = [];
            bsRoot.hidden = true;
            setInert(api.regions.top, false); setInert(api.regions.main, false); setInert(api.regions.status, false);
            app.context.set('backstage.open', false);
            api.emit('backstage', { open: false, page: bsCurrent });
            if (!noRestore || !d.activeElement || d.activeElement === d.body || bsRoot.contains(d.activeElement))
            {
                var pf = bsPrevFocus;
                if (pf && pf.isConnected && pf.focus) try { pf.focus({ preventScroll: true }); } catch (e) { }
            }
            bsPrevFocus = null;
        }
        listen(d, 'keydown', function (e)
        {
            if (!bsOpen || e.key !== 'Escape' || e.defaultPrevented) return;
            if (dlgStack.length) return;
            if (api.regions.overlay.querySelector('.ox-menu')) return;
            var a = api.deepActive();
            if (a && a !== d.body && !dentro(bsRoot, a)) return;
            e.preventDefault();
            closeBackstage();
        });
        app.backstage = {
            open: function (pageId) { openBackstage(pageId); },
            close: function () { closeBackstage(); },
            get isOpen() { return bsOpen; },
            get page() { return bsOpen ? bsCurrent : null; },
            get el() { return bsRoot; }
        };
        app.commands.register('ox.backstage', {
            label: bsTitle, icon: 'documento', shortcut: 'Alt+F', whileTyping: true,
            run: function (pageId) { openBackstage(typeof pageId === 'string' ? pageId : undefined); },
            checked: function () { return bsOpen; }
        });

        // =====================================================================================================
        // 7. Ayuda: atajos de teclado (ox.help.shortcuts, Ctrl+/)
        // =====================================================================================================
        var KEY_SHOW = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Delete: 'Supr', Plus: '+', Minus: '-', Slash: '/',
            Escape: 'Esc', Enter: 'Intro', Home: 'Inicio', End: 'Fin', PageUp: 'RePág', PageDown: 'AvPág', Space: 'Espacio', Backspace: 'Retroceso' };
        function showCombo(c)
        {
            var parts = String(c).split('+');
            var key = parts.pop();
            if (key === '' && parts.length) { parts.pop(); key = '+'; }
            parts.push(KEY_SHOW[key] || key);
            return parts;
        }
        var GROUPS = { file: 'Archivo', edit: 'Edición', view: 'Vista', table: 'Tabla', app: 'Aplicación', ox: 'Interfaz' };
        function groupOf(cmd)
        {
            var p = String(cmd).split('.')[0];
            if (GROUPS[p]) return GROUPS[p];
            return 'Aplicación';
        }
        function shortcutsDialog()
        {
            var list = api.shortcuts.list();
            var byCmd = {}, order = [];
            list.forEach(function (s)
            {
                var k = s.command;
                if (!byCmd[k]) { byCmd[k] = { command: k, label: s.label, combos: [] }; order.push(k); }
                if (byCmd[k].combos.indexOf(s.combo) < 0) byCmd[k].combos.push(s.combo);
            });
            var rows = order.map(function (k) { return byCmd[k]; });
            var groupNames = ['Archivo', 'Edición', 'Vista', 'Tabla', 'Aplicación', 'Interfaz'];
            var search = h('input', { class: 'ox-input ox-sc-search', type: 'search', placeholder: 'Buscar un atajo o comando', 'aria-label': 'Buscar atajos', spellcheck: 'false' });
            var table = h('div', { class: 'ox-sc-list' });
            var count = h('p', { class: 'ox-muted ox-sc-count' });
            function draw()
            {
                var q = search.value.trim().toLowerCase();
                table.replaceChildren();
                var n = 0;
                groupNames.forEach(function (g)
                {
                    var rs = rows.filter(function (r) { return groupOf(r.command) === g; }).filter(function (r)
                    {
                        if (!q) return true;
                        return (r.label + ' ' + r.command + ' ' + r.combos.join(' ') + ' ' + r.combos.map(function (c) { return showCombo(c).join('+'); }).join(' ')).toLowerCase().indexOf(q) >= 0;
                    });
                    if (!rs.length) return;
                    rs.sort(function (a, b) { return String(a.label).localeCompare(String(b.label), 'es'); });
                    var tb = h('table', { class: 'ox-sc-table' }, h('caption', {}, g));
                    var tbody = h('tbody');
                    rs.forEach(function (r)
                    {
                        n++;
                        tbody.append(h('tr', {},
                            h('td', { class: 'ox-sc-label' }, r.label),
                            h('td', { class: 'ox-sc-keys' }, r.combos.map(function (c, i)
                            {
                                var ks = showCombo(c).map(function (p, j) { return [j ? h('span', { class: 'ox-sc-plus' }, '+') : null, h('kbd', { class: 'ox-kbd' }, p)]; });
                                return [i ? h('span', { class: 'ox-sc-or' }, ' o ') : null, h('span', { class: 'ox-sc-combo' }, ks)];
                            }))));
                    });
                    tb.append(tbody);
                    table.append(tb);
                });
                if (!n) table.append(h('p', { class: 'ox-bs-none' }, 'No se encontraron atajos.'));
                count.textContent = n + (n === 1 ? ' atajo' : ' atajos');
            }
            search.addEventListener('input', draw);
            draw();
            return dialog({
                title: 'Atajos de teclado', icon: 'teclado', width: 'lg', className: 'ox-dialog-shortcuts',
                content: h('div', { class: 'ox-sc' }, h('div', { class: 'ox-sc-head' }, search, count), table),
                buttons: [{ id: 'close', label: 'Cerrar', primary: true, cancel: true }]
            });
        }
        app.commands.register('ox.help.shortcuts', { label: 'Atajos de teclado', icon: 'teclado', shortcut: 'Ctrl+/', whileTyping: true, run: function () { return shortcutsDialog(); } });

    });
})();
