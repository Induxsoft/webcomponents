/*
 * InduxsoftOffice · parte 40-tables: integración con <edit-table> (contrato §13).
 *
 * - app.tables { register, unregister, auto, active, list }: la tabla activa es la última edit-table que recibió el
 *   foco (focusin compuesto, cruza el shadow DOM); prende los contextos table.active y table.selection, sale en
 *   ctx.table y su cambio publica 'tablechange'.
 * - Comandos table.* (se deshabilitan sin tabla activa o si la versión de edit-table no tiene la función) y sus atajos
 *   (solo con el foco dentro de la tabla y sin editar una celda).
 * - Menú contextual por omisión de la tabla (opts.contextMenu: 'default' | false | items | (ctx) => items).
 * - Tipo 'table-summary' de la barra de estado (Promedio · Recuento · Suma, «N de M filas»).
 * - Ajuste de la paleta office-claro/office-oscuro de InduxsoftTheme para la tabla.
 */
(function ()
{
    'use strict';
    if (!window.InduxsoftOffice) return;
    var d = document, w = window;

    // Cifras de la barra de estado (orden de Excel).
    var CIFRAS = [
        { id: 'avg', label: 'Promedio' },
        { id: 'count', label: 'Recuento' },
        { id: 'numCount', label: 'Recuento numérico' },
        { id: 'min', label: 'Mínimo' },
        { id: 'max', label: 'Máximo' },
        { id: 'sum', label: 'Suma' }
    ];
    var CIFRAS_OMISION = ['avg', 'count', 'sum'];

    // Atajos que edit-table detiene dentro de su shadow (stopPropagation): se atienden en captura.
    var CAPTURA = { 'Ctrl+A': 'table.selectAll', 'Ctrl+F': 'table.find', 'Ctrl+X': 'table.cut', 'Ctrl+Insert': 'table.rowAdd', 'Ctrl+Delete': 'table.rowDelete' };

    // Ajustes de la paleta de la tabla sobre los temas office-* del núcleo (lo que el núcleo no da y toma de la base
    // claro/oscuro, que no es de Office): celda activa, filas alternas, pie de totales, campos y selección.
    var PALETA = {
        'office-claro': {
            'sel-bg': '#EBF3FC', 'sel-fg': '#242424',
            'active-bg': 'transparent', 'active-fg': '#242424', 'active-border': 'transparent',
            'header-weight': '600', 'footer-bg': '#F5F5F5', 'footer-fg': '#242424',
            'input-bg': '#FFFFFF', 'input-fg': '#242424', 'input-disabled-bg': '#F5F5F5',
            'checked-bg': '#CFE4FA', 'group-bg': '#F5F5F5', 'mark-bg': '#FFF4CE', 'mark-fg': '#242424',
            'tooltip-bg': '#242424', 'tooltip-fg': '#FFFFFF', 'chip-radius': '4px'
        },
        'office-oscuro': {
            'sel-bg': '#082338', 'sel-fg': '#FFFFFF',
            'active-bg': 'transparent', 'active-fg': '#FFFFFF', 'active-border': 'transparent',
            'header-weight': '600', 'footer-bg': '#333333', 'footer-fg': '#FFFFFF',
            'input-disabled-bg': '#333333', 'checked-bg': '#0E3A5E', 'group-bg': '#333333',
            'mark-bg': '#5C4B00', 'mark-fg': '#FFF4CE', 'tooltip-bg': '#FFFFFF', 'tooltip-fg': '#242424',
            'badge-bg': '#5C5C5C', 'chip-radius': '4px',
            'select-arrow': "url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%23D6D6D6' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M2 5l6 6 6-6'/%3e%3c/svg%3e\")"
        }
    };

    function esTabla(n) { return !!(n && n.nodeType === 1 && n.localName === 'edit-table'); }
    function tablaDe(e)
    {
        var p = e && e.composedPath ? e.composedPath() : [];
        for (var i = 0; i < p.length; i++) if (esTabla(p[i])) return p[i];
        return null;
    }
    function fn(t, n) { return !!(t && typeof t[n] === 'function'); }
    function seguro(f, dflt) { try { return f(); } catch (e) { return dflt; } }
    function sombra(t) { return t ? (t._shadow || t.shadowRoot || null) : null; }
    function tipo(c) { return String((c && c.type) || '').toLowerCase(); }

    // edit-table no es enfocable por sí misma (sin tabindex ni delegatesFocus): su teclado vive en el selector de la
    // celda, dentro del shadow. focus() sobre la tabla (F6 al documento, Tab de la app, código) enfoca su celda activa
    // o la primera celda visible, como Excel al volver a la hoja. Si no hay celdas, se comporta como siempre.
    function instalarFoco()
    {
        var C = w.customElements && w.customElements.get('edit-table');
        if (!C || C.prototype.__oxFoco) return;
        var nativo = HTMLElement.prototype.focus;
        Object.defineProperty(C.prototype, '__oxFoco', { value: true });
        Object.defineProperty(C.prototype, 'focus', {
            configurable: true, writable: true,
            value: function (o)
            {
                var t = this, s = sombra(t);
                if (s && s.activeElement) return;   // el foco ya está dentro de la tabla
                var td = null;
                if (s && typeof t.CellFocus === 'function') seguro(function ()
                {
                    var r = t.CurrentRowIndex(), c = t.CurrentColIndex();
                    var tr = r >= 0 && typeof t.GetTrByIndex === 'function' ? t.GetTrByIndex(r) : null;
                    if (tr && tr.offsetParent !== null)
                    {
                        var tds = tr.querySelectorAll('td:not(.et-sel-col)');
                        td = c >= 0 && tds[c] && !tds[c].classList.contains('hidde-col') ? tds[c] : tr.querySelector('td:not(.et-sel-col):not(.hidde-col)');
                    }
                    if (!td) td = s.querySelector('tbody tr td:not(.et-sel-col):not(.hidde-col)');
                    if (td) t.CellFocus(td);
                });
                if (!(s && s.activeElement)) nativo.call(t, o);
            }
        });
    }
    if (w.customElements)
    {
        if (w.customElements.get('edit-table')) instalarFoco();
        else w.customElements.whenDefined('edit-table').then(instalarFoco);
    }

    InduxsoftOffice._module('tables', 40, function install(app, def, api)
    {
        var regs = new Map();          // edit-table -> opciones
        var excluidas = new WeakSet(); // quitadas con unregister (también para auto)
        var enganchadas = new WeakMap();
        var auto = true;
        var activa = null;
        var vivo = true;
        var dt = def.tables;
        if (dt && typeof dt === 'object' && !Array.isArray(dt) && dt.auto === false) auto = false;

        // ------------------------------------------------------------------ registro y tabla activa
        function resolver(el) { return typeof el === 'string' ? (d.getElementById(el) || d.querySelector(el)) : el; }
        function elegible(t) { return !!t && !excluidas.has(t) && (regs.has(t) || auto); }
        function opciones(t) { return (t && regs.get(t)) || {}; }
        function visible(t) { return !!(t && t.isConnected && t.getClientRects().length); }

        function hayFiltro(t)
        {
            if (!t) return false;
            if (fn(t, '_f8Activo')) return seguro(function () { return t._f8Activo(); }, false);
            return seguro(function () { return fn(t, 'getFilteredIndices') && t.getFilteredIndices().length !== (t.DataArray || []).length; }, false);
        }
        function seleccion(t) { return fn(t, 'getSelectedRows') ? seguro(function () { return t.getSelectedRows(); }, []) : []; }
        function editando(t)
        {
            if (t && t.Editing === true) return true;
            return api.isTyping(api.deepActive());
        }
        function actualizarContextos()
        {
            app.context.set('table.active', !!activa);
            app.context.set('table.selection', !!activa && seleccion(activa).length > 0);
        }

        // Encadena un manejador de edit-table (Events admite uno solo) sin quitar el del consumidor.
        function encadenar(objs, nombre, mio)
        {
            objs.forEach(function (evs)
            {
                if (!evs || typeof evs !== 'object') return;
                var marca = evs.__oxTablas;
                if (!marca) { marca = {}; try { Object.defineProperty(evs, '__oxTablas', { value: marca, enumerable: false }); } catch (e) { return; } }
                if (marca[nombre]) return;
                var suyo = evs[nombre];
                var junto = function (args)
                {
                    var r;
                    if (typeof suyo === 'function') r = suyo.apply(this, arguments);
                    try { mio(args); } catch (e) { console.error('[ox] tablas', e); }
                    return r;
                };
                try
                {
                    Object.defineProperty(evs, nombre, { configurable: true, enumerable: true, get: function () { return junto; }, set: function (v) { suyo = v; } });
                    marca[nombre] = true;
                }
                catch (e) { }
            });
        }
        function aviso() { if (!vivo) return; actualizarContextos(); api.invalidate(); }
        function enganchar(t)
        {
            var objs = [t.Events];
            var cur = seguro(function () { return fn(t, '_getCurren') ? t._getCurren().Events : null; }, null);
            if (cur && cur !== t.Events) objs.push(cur);
            ['selectionchanged', 'filterchanged', 'searchchanged', 'groupchanged'].forEach(function (n) { encadenar(objs, n, aviso); });
            if (enganchadas.has(t)) return;
            enganchadas.set(t, true);
            ['datachange', 'click', 'keyup'].forEach(function (n) { t.addEventListener(n, aviso); });
        }
        function fijarActiva(t)
        {
            if (t === activa) return;
            var antes = activa;
            activa = t || null;
            if (activa) enganchar(activa);
            actualizarContextos();
            api.emit('tablechange', { table: activa, previous: antes });
            api.invalidate();
        }

        app.tables = {
            register: function (el, opts)
            {
                el = resolver(el);
                if (!esTabla(el)) { api.warn('tables.register: no es una edit-table'); return null; }
                regs.set(el, Object.assign({}, opts || {}));
                excluidas.delete(el);
                enganchar(el);
                api.invalidate();
                return el;
            },
            unregister: function (el)
            {
                el = resolver(el);
                if (!el) return;
                regs.delete(el);
                excluidas.add(el);
                if (activa === el) fijarActiva(null);
            },
            get auto() { return auto; },
            set auto(v) { auto = !!v; if (!auto && activa && !regs.has(activa)) fijarActiva(null); },
            get active() { return activa; },
            list: function ()
            {
                var out = [];
                regs.forEach(function (_, t) { if (!excluidas.has(t)) out.push(t); });
                if (auto) Array.prototype.forEach.call(d.querySelectorAll('edit-table'), function (t) { if (!excluidas.has(t) && out.indexOf(t) < 0) out.push(t); });
                return out;
            },
            options: function (el) { return Object.assign({}, opciones(resolver(el))); }
        };
        // def.tables (opcional): { auto, register: [ { id, …opciones } ] }
        if (dt && Array.isArray(dt.register)) api.ready(function ()
        {
            dt.register.forEach(function (x) { if (x && x.id) { var o = Object.assign({}, x); delete o.id; app.tables.register(x.id, o); } });
        });

        function onFocusIn(e)
        {
            var t = tablaDe(e);
            if (t && elegible(t)) fijarActiva(t);
        }
        d.addEventListener('focusin', onFocusIn, true);
        api.onRefresh(function ()
        {
            if (activa && (!visible(activa) || !elegible(activa))) { fijarActiva(null); return; }
            actualizarContextos();
        });

        // ------------------------------------------------------------------ utilidades de comandos
        function T(ctx) { return (ctx && ctx.table) || activa; }
        function editable(t) { return !!t && !t.ReadOnly; }
        function campoActual(t)
        {
            var c = seguro(function () { return t.CurrentColIndex(); }, -1);
            var col = c >= 0 && t.Columns ? t.Columns[c] : null;
            return col && col.field != null ? col.field : null;
        }
        function nombreArchivo(t)
        {
            var o = opciones(t);
            var n = o.exportName || t.getAttribute('export-name') || o.name || t.id || 'tabla';
            return String(n).replace(/[\\/:*?"<>|]+/g, '-').trim() || 'tabla';
        }
        function columnaEditable(t, c)
        {
            var col = t.Columns && t.Columns[c];
            if (fn(t, '_f11Editable')) return t._f11Editable(col);
            if (!col || col.field == null || col.template) return false;
            if (col.readonly && String(col.readonly).toLowerCase() !== 'false') return false;
            var ty = tipo(col);
            return ty !== 'noeditable' && ty !== 'custom' && ty !== 'badges';
        }
        function leerPortapapeles()
        {
            var cb = navigator.clipboard;
            var p = (cb && typeof cb.readText === 'function') ? seguro(function () { return cb.readText(); }, null) : null;
            var ad = window.appdesk && window.appdesk.clipboard;
            var respaldo = function () { return (ad && typeof ad.readText === 'function') ? Promise.resolve(seguro(function () { return ad.readText(); }, null)) : null; };
            if (!p) return Promise.resolve(respaldo());
            return p.then(function (x) { return x; }, function () { return respaldo(); });
        }
        function avisar(texto, kind)
        {
            if (app.statusbar && typeof app.statusbar.message === 'function') app.statusbar.message(texto, { kind: kind || 'info', timeout: 5000 });
            else api.warn(texto);
        }
        // Pegar sin la mejora de edit-table (versiones sin 'paste'): por posición, con UpdateDataMember y UpdateRow.
        function pegarRespaldo(t, texto, at)
        {
            var filas = String(texto).replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map(function (l) { return l.split('\t'); });
            var r0 = at && at.row != null ? Number(at.row) : t.CurrentRowIndex();
            var c0 = at && at.col != null ? Number(at.col) : t.CurrentColIndex();
            if (!(r0 >= 0)) r0 = 0;
            if (!(c0 >= 0)) c0 = 0;
            var vis = [];
            (t.Columns || []).forEach(function (c, i) { if (c && i >= c0 && !(t.hideColumns || []).includes(i)) vis.push(i); });
            var celdas = 0;
            filas.forEach(function (vals, k)
            {
                var r = r0 + k;
                if (r >= (t.DataArray || []).length) return;
                vals.forEach(function (v, j)
                {
                    var ci = vis[j];
                    if (ci == null || !columnaEditable(t, ci)) return;
                    t.UpdateDataMember(r, t.Columns[ci].field, v);
                    celdas++;
                });
                if (fn(t, 'UpdateRow')) t.UpdateRow(r);
            });
            return { rows: filas.length, cells: celdas, skipped: 0, added: 0 };
        }
        function pegar(t, texto, at)
        {
            if (fn(t, 'pasteText')) return t.pasteText(texto, at ? { at: at } : undefined);
            return pegarRespaldo(t, texto, at);
        }
        // Pone la celda activa en (fila de DataArray, índice de Columns), si se puede.
        function enfocarCelda(t, r, c)
        {
            if (!(r >= 0) || !(c >= 0) || !fn(t, 'CellFocus')) return;
            seguro(function ()
            {
                var tr = t.GetTrByIndex(r);
                var td = tr && tr.querySelectorAll('td:not(.et-sel-col)')[c];
                if (td && !td.classList.contains('hidde-col')) t.CellFocus(td);
            });
        }
        function ordenar(t, field, desc)
        {
            // Como Excel: la celda activa sigue en el mismo registro después de ordenar.
            var r0 = seguro(function () { return t.CurrentRowIndex(); }, -1), c0 = seguro(function () { return t.CurrentColIndex(); }, -1);
            var obj = r0 >= 0 ? (t.DataArray || [])[r0] : null;
            hacerOrden(t, field, desc);
            if (obj) enfocarCelda(t, t.DataArray.indexOf(obj), c0);
            return true;
        }
        function hacerOrden(t, field, desc)
        {
            if (fn(t, '_f3AplicarOrden'))
            {
                t._f3AplicarOrden(field, desc);
                if (fn(t, '_f3Ordenado')) t._f3Ordenado(field, desc);
            }
            else
            {
                t.Sort(t.DataArray, field, desc);
                if (fn(t, '_printRows')) t._printRows();
            }
            return true;
        }
        function grupos(t) { return fn(t, 'getGroups') ? seguro(function () { return t.getGroups() || []; }, []) : []; }
        function anclaDe(ctx, t)
        {
            var c = ctx && ctx.control;
            if (c && c.getBoundingClientRect) return c;
            var r = t.getBoundingClientRect();
            return { x: r.right - 8, y: r.top + 4 };
        }
        function selectorColumnas(t, ctx)
        {
            var a = anclaDe(ctx, t);
            if (t.ColumnChooser && fn(t, '_f3AbrirMenu'))
            {
                var r = a.getBoundingClientRect ? a.getBoundingClientRect() : { right: a.x, bottom: a.y };
                t._f3AbrirMenu(r.right, r.bottom + 2, null, true);
                return 'nativo';
            }
            var items = [{ type: 'header', label: 'Columnas visibles' }];
            (t.Columns || []).forEach(function (c)
            {
                if (!c || c.field == null || String(c.chooser || '').toLowerCase() === 'false') return;
                var vis = fn(t, 'IsColumnVisible') ? t.IsColumnVisible(c.field) : !(t.hideColumns || []).includes(t.Columns.indexOf(c));
                items.push({ id: 'col-' + c.field, label: String(c.title || c.field), checked: vis, run: function ()
                {
                    if (fn(t, 'ShowColumn')) { if (vis) t.HideColumn(c.field); else t.ShowColumn(c.field); }
                    else t.hideColumn(c.field, vis);
                    api.invalidate();
                } });
            });
            if (fn(t, 'ResetLayout')) items.push('-', { command: 'table.layout.reset' });
            api.openMenu(items, a, { place: a.getBoundingClientRect ? 'below' : 'point', align: 'right', focusFirst: true, source: 'context' });
            return 'menu';
        }
        // HTML de la tabla para imprimir (columnas visibles, filas visibles, pie de totales).
        function htmlImpresion(t)
        {
            var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
            var cols, filas = fn(t, 'getFilteredIndices') ? t.getFilteredIndices() : (t.DataArray || []).map(function (_, i) { return i; });
            var texto;
            if (fn(t, '_f4Columnas') && fn(t, '_f4Texto'))
            {
                cols = t._f4Columnas({ sinImpresion: true }).map(function (x) { return x.col; });
                texto = function (c, r) { return t._f4Texto(c, t.DataArray[r], false); };
            }
            else
            {
                cols = (t.Columns || []).filter(function (c, i) { return c && c.field != null && !(t.hideColumns || []).includes(i); });
                texto = function (c, r) { var v = (t.DataArray[r] || {})[c.field]; return v == null ? '' : v; };
            }
            var num = function (c) { var ty = tipo(c); return ty === 'number' || (ty === 'noeditable' && String(c.format) === 'true'); };
            var tot = fn(t, 'getSummaries') ? seguro(function () { return t.getSummaries() || {}; }, {}) : {};
            var hayTot = cols.some(function (c) { return tot[c.field] != null; });
            var nf = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });
            var titulo = opciones(t).name || t.getAttribute('export-name') || d.title || 'Tabla';
            var h = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + esc(titulo) + '</title><style>' +
                '@page{margin:12mm}body{font:10pt "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#000;margin:0}' +
                'h1{font-size:13pt;font-weight:600;margin:0 0 8px}table{border-collapse:collapse;width:100%}' +
                'th,td{border:1px solid #bfbfbf;padding:3px 6px;text-align:left;vertical-align:top}' +
                'thead th{background:#f2f2f2;font-weight:600}thead{display:table-header-group}tfoot td{font-weight:600;background:#f2f2f2}' +
                'tr{break-inside:avoid}.n{text-align:right;font-variant-numeric:tabular-nums}</style></head><body>' +
                '<h1>' + esc(titulo) + '</h1><table><thead><tr>' +
                cols.map(function (c) { return '<th' + (num(c) ? ' class="n"' : '') + '>' + esc(String(c.title || c.field || '').trim()) + '</th>'; }).join('') +
                '</tr></thead><tbody>' +
                filas.map(function (r) { return '<tr>' + cols.map(function (c) { return '<td' + (num(c) ? ' class="n"' : '') + '>' + esc(texto(c, r)) + '</td>'; }).join('') + '</tr>'; }).join('') +
                '</tbody>' + (hayTot ? '<tfoot><tr>' + cols.map(function (c)
                {
                    var v = tot[c.field];
                    if (v == null) return '<td></td>';
                    var s = (fn(t, '_withFormat') && t._withFormat(c, v)) ? t._aplyFormat(c, v) : (isFinite(Number(v)) ? nf.format(Number(v)) : v);
                    return '<td class="n">' + esc(s) + '</td>';
                }).join('') + '</tr></tfoot>' : '') + '</table></body></html>';
            return h;
        }
        function imprimir(t)
        {
            var html = htmlImpresion(t);
            var f = d.createElement('iframe');
            f.setAttribute('aria-hidden', 'true');
            f.setAttribute('tabindex', '-1');
            f.className = 'ox-table-print';
            f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
            d.body.appendChild(f);
            var doc = f.contentDocument;
            doc.open(); doc.write(html); doc.close();
            var quitar = function () { setTimeout(function () { f.remove(); }, 500); };
            try { f.contentWindow.addEventListener('afterprint', quitar); f.contentWindow.focus(); f.contentWindow.print(); }
            catch (e) { console.error('[ox] imprimir tabla', e); }
            setTimeout(function () { if (f.isConnected) f.remove(); }, 60000);
            return html;
        }
        function mostrarBusqueda(t, texto)
        {
            var abrio = false;
            if (!t.SearchBar) { t.SearchBar = true; abrio = true; }
            var sh = sombra(t);
            var inp = sh && sh.querySelector('.et-search-bar input');
            if (texto != null && fn(t, 'Search')) t.Search(String(texto));
            if (!inp) return false;
            if (abrio && !inp.__oxEsc)
            {
                inp.__oxEsc = true;
                // Esc con la caja vacía la cierra si la abrió la biblioteca.
                inp.addEventListener('keydown', function (e)
                {
                    if (e.key !== 'Escape' || inp.value !== '' || !inp.__oxAbierta) return;
                    setTimeout(function () { inp.__oxAbierta = false; t.SearchBar = false; var s = t.EdiTable && t.EdiTable.GetSelector && t.EdiTable.GetSelector(); if (s) s.focus(); else t.focus(); }, 0);
                }, true);
            }
            if (abrio) inp.__oxAbierta = true;
            inp.focus();
            inp.select();
            return true;
        }

        // ------------------------------------------------------------------ comandos
        var C = {
            'table.copy': {
                label: 'Copiar', icon: 'copiar', shortcut: 'Ctrl+C', description: 'Copia las filas seleccionadas (con encabezados) o la celda activa.',
                enabled: function (a, ctx) { return fn(T(ctx), 'copySelection'); },
                run: function (a, ctx) { return T(ctx).copySelection(a && typeof a === 'object' ? a : undefined); }
            },
            'table.copyWithHeaders': {
                label: 'Copiar con encabezados', icon: 'copiar',
                enabled: function (a, ctx) { return fn(T(ctx), 'copySelection'); },
                run: function (a, ctx) { return T(ctx).copySelection({ headers: true }); }
            },
            'table.cut': {
                label: 'Cortar', icon: 'cortar', shortcut: 'Ctrl+X', description: 'Copia la celda activa y la deja vacía.',
                enabled: function (a, ctx)
                {
                    var t = T(ctx);
                    if (!editable(t) || !fn(t, 'copySelection') || seleccion(t).length) return false;
                    var c = seguro(function () { return t.CurrentColIndex(); }, -1), r = seguro(function () { return t.CurrentRowIndex(); }, -1);
                    return c >= 0 && r >= 0 && columnaEditable(t, c);
                },
                run: function (a, ctx)
                {
                    var t = T(ctx), r = t.CurrentRowIndex(), c = t.CurrentColIndex();
                    return Promise.resolve(t.copySelection()).then(function (ok)
                    {
                        if (ok === false) return false;
                        if (fn(t, '_f11Pegar')) t._f11Pegar(r, c, '');
                        else { t.UpdateDataMember(r, t.Columns[c].field, ''); if (fn(t, 'UpdateRow')) t.UpdateRow(r); }
                        return true;
                    });
                }
            },
            'table.paste': {
                label: 'Pegar', icon: 'pegar', shortcut: 'Ctrl+V', description: 'Pega texto copiado de Excel o de otra tabla a partir de la celda activa.',
                enabled: function (a, ctx) { var t = T(ctx); return editable(t) && (fn(t, 'pasteText') || fn(t, 'UpdateDataMember')); },
                run: function (a, ctx)
                {
                    var t = T(ctx);
                    var texto = typeof a === 'string' ? a : (a && typeof a.text === 'string' ? a.text : null);
                    var at = a && typeof a === 'object' ? a.at : undefined;
                    var p = texto != null ? Promise.resolve(texto) : leerPortapapeles();
                    return p.then(function (x)
                    {
                        if (x == null) { avisar('No se pudo leer el portapapeles: use Ctrl+V con la tabla seleccionada.', 'warn'); return null; }
                        var r = pegar(t, x, at);
                        api.invalidate();
                        return r;
                    });
                }
            },
            'table.selectAll': {
                label: 'Seleccionar todo', icon: 'seleccionar-todo', shortcut: 'Ctrl+A',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'SelectAll') && !!(t._f4Modo || t.hasAttribute('multi-select')); },
                run: function (a, ctx) { var r = T(ctx).SelectAll(); aviso(); return r; }
            },
            'table.clearSelection': {
                label: 'Quitar selección', icon: 'cancelar',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'ClearSelection') && seleccion(t).length > 0; },
                run: function (a, ctx) { var r = T(ctx).ClearSelection(); aviso(); return r; }
            },
            'table.find': {
                label: 'Buscar', icon: 'buscar', shortcut: 'Ctrl+F', description: 'Muestra la barra de búsqueda de la tabla.',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'Search') && 'SearchBar' in t; },
                run: function (a, ctx) { return mostrarBusqueda(T(ctx), typeof a === 'string' ? a : null); }
            },
            'table.filter.byValue': {
                label: 'Filtrar por este valor', icon: 'filtrar',
                enabled: function (a, ctx) { var t = T(ctx); var f = (a && a.field) || campoActual(t); return fn(t, 'Filter') && f != null; },
                run: function (a, ctx)
                {
                    var t = T(ctx), field = (a && a.field) || campoActual(t), v;
                    if (a && 'value' in a) v = a.value;
                    else { var r = t.CurrentRowIndex(); v = r >= 0 ? (t.DataArray[r] || {})[field] : undefined; }
                    var src = t._f8Filtro && t._f8Filtro.src, f = {};
                    if (src && typeof src === 'object' && !Array.isArray(src)) for (var k in src) f[k] = src[k];
                    f[field] = (v == null || String(v).trim() === '') ? { op: 'empty' } : v;
                    var n = t.Filter(f);
                    aviso();
                    return n;
                }
            },
            'table.filter.clear': {
                label: 'Quitar filtro', icon: 'filtro-quitar',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'ClearFilter') && hayFiltro(t); },
                run: function (a, ctx)
                {
                    var t = T(ctx), n = t.ClearFilter();
                    if (hayFiltro(t) && fn(t, 'ClearSearch')) n = t.ClearSearch();
                    aviso();
                    return n;
                }
            },
            'table.sortAsc': {
                label: 'Orden ascendente', icon: 'ordenar-asc',
                enabled: function (a, ctx) { var t = T(ctx); return !!t && t._sorTable !== false && (fn(t, '_f3AplicarOrden') || fn(t, 'Sort')) && (a || campoActual(t)) != null; },
                checked: function (a, ctx) { var t = T(ctx), o = t && t._f3Orden; return !!o && o.dir === 'ASC' && o.field === (a || campoActual(t)); },
                run: function (a, ctx) { var t = T(ctx); return ordenar(t, a || campoActual(t), false); }
            },
            'table.sortDesc': {
                label: 'Orden descendente', icon: 'ordenar-desc',
                enabled: function (a, ctx) { var t = T(ctx); return !!t && t._sorTable !== false && (fn(t, '_f3AplicarOrden') || fn(t, 'Sort')) && (a || campoActual(t)) != null; },
                checked: function (a, ctx) { var t = T(ctx), o = t && t._f3Orden; return !!o && o.dir === 'DESC' && o.field === (a || campoActual(t)); },
                run: function (a, ctx) { var t = T(ctx); return ordenar(t, a || campoActual(t), true); }
            },
            'table.groupBy': {
                label: 'Agrupar', icon: 'agrupar', description: 'Agrupa por la columna; sin columna muestra el panel para arrastrar encabezados.',
                enabled: function (a, ctx)
                {
                    var t = T(ctx);
                    if (!fn(t, 'GroupBy') || t.ShowAsTree) return false;
                    if (a) return fn(t, '_f6Agrupable') ? t._f6Agrupable(a) : true;
                    return fn(t, '_f6AplicarPanel');
                },
                checked: function (a, ctx) { var t = T(ctx); if (!t) return false; return a ? grupos(t).indexOf(a) >= 0 : !!t.GroupPanel; },
                run: function (a, ctx)
                {
                    var t = T(ctx);
                    if (a)
                    {
                        var g = grupos(t);
                        if (g.indexOf(a) >= 0) return false;
                        var r = t.GroupBy(g.concat([a]));
                        aviso();
                        return r;
                    }
                    t.GroupPanel = !t.GroupPanel;
                    t._f6AplicarPanel();
                    return t.GroupPanel;
                }
            },
            'table.ungroup': {
                label: 'Desagrupar', icon: 'desagrupar',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'Ungroup') && grupos(t).length > 0; },
                run: function (a, ctx) { var r = T(ctx).Ungroup(); aviso(); return r; }
            },
            'table.columns': {
                label: 'Columnas…', icon: 'columnas', description: 'Elige qué columnas se ven.',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'hideColumn') || fn(t, 'HideColumn'); },
                run: function (a, ctx) { return selectorColumnas(T(ctx), ctx); }
            },
            'table.layout.reset': {
                label: 'Restablecer diseño', icon: 'actualizar',
                enabled: function (a, ctx) { var t = T(ctx); return fn(t, 'ResetLayout') && !!t._f3Declarado; },
                run: function (a, ctx) { var r = T(ctx).ResetLayout(); aviso(); return r; }
            },
            'table.rowAdd': {
                label: 'Insertar fila', icon: 'fila-insertar', shortcut: 'Ctrl+Insert',
                enabled: function (a, ctx) { var t = T(ctx); return editable(t) && fn(t, 'InsertRow'); },
                run: function (a, ctx)
                {
                    var t = T(ctx), i = t.CurrentRowIndex();
                    if (i >= 0) t.InsertRow(i); else t.AddRow();
                    aviso();
                    return true;
                }
            },
            'table.rowDelete': {
                label: 'Eliminar fila', icon: 'fila-eliminar', shortcut: 'Ctrl+Supr',
                enabled: function (a, ctx)
                {
                    var t = T(ctx);
                    return editable(t) && fn(t, 'DeleteRow') && (seleccion(t).length > 0 || seguro(function () { return t.CurrentRowIndex(); }, -1) >= 0);
                },
                run: function (a, ctx)
                {
                    var t = T(ctx), sel = seleccion(t), filas = sel.length ? sel.slice() : [t.CurrentRowIndex()];
                    var col = Math.max(0, seguro(function () { return t.CurrentColIndex(); }, 0));
                    var msg = filas.length === 1 ? '¿Eliminar la fila?' : '¿Eliminar ' + filas.length + ' filas?';
                    var pide = isFnSafe(app.confirm) ? Promise.resolve(app.confirm(msg, { danger: true, title: 'Eliminar filas', okLabel: 'Eliminar' })) : Promise.resolve(window.confirm(msg));
                    return pide.then(function (si)
                    {
                        if (!si) return 0;
                        var n = 0;
                        filas.sort(function (x, y) { return y - x; }).forEach(function (r) { if (t.DeleteRow(r)) n++; });
                        var quedan = (t.DataArray || []).length;
                        if (quedan) enfocarCelda(t, Math.min(filas[filas.length - 1], quedan - 1), col);
                        aviso();
                        return n;
                    });
                }
            },
            'table.export.csv': {
                label: 'CSV', icon: 'csv', description: 'Descarga las filas visibles como CSV.',
                enabled: function (a, ctx) { return fn(T(ctx), 'downloadCSV'); },
                run: function (a, ctx) { var t = T(ctx); var n = nombreArchivo(t) + '.csv'; t.downloadCSV(n, { visibleOnly: true }); return n; }
            },
            'table.export.xlsx': {
                label: 'Excel', icon: 'excel', description: 'Descarga las filas visibles como libro de Excel.',
                enabled: function (a, ctx) { var X = window.InduxsoftExcel; return !!T(ctx) && !!X && typeof X.download === 'function'; },
                run: function (a, ctx)
                {
                    var t = T(ctx), n = nombreArchivo(t) + '.xlsx', o = opciones(t);
                    window.InduxsoftExcel.download(t, n, { visibleOnly: true, sheetName: o.name || undefined });
                    return n;
                }
            },
            'table.print': {
                label: 'Imprimir tabla', icon: 'imprimir',
                enabled: function (a, ctx) { return !!T(ctx); },
                run: function (a, ctx) { return imprimir(T(ctx)); }
            }
        };
        function isFnSafe(f) { return typeof f === 'function'; }
        Object.keys(C).forEach(function (id)
        {
            var cd = C[id], sc = cd.shortcut;
            delete cd.shortcut;            // el atajo no se registra global: solo con el foco en la tabla (abajo)
            app.commands.register(id, cd);
            if (sc) cd.shortcut = sc;      // pero se muestra en menús y descripciones
        });

        // ------------------------------------------------------------------ atajos
        function cuando(id)
        {
            return function (e)
            {
                var t = tablaDe(e);
                if (!t || !elegible(t) || editando(t)) return false;
                if ((id === 'table.rowAdd' || id === 'table.rowDelete') && t.AutoDelRow === false) return false;
                if (t !== activa) fijarActiva(t);
                return true;
            };
        }
        [['Ctrl+C', 'table.copy'], ['Ctrl+V', 'table.paste'], ['Ctrl+A', 'table.selectAll'], ['Ctrl+F', 'table.find'],
         ['Ctrl+X', 'table.cut'], ['Ctrl+Insert', 'table.rowAdd'], ['Ctrl+Supr', 'table.rowDelete']].forEach(function (p)
        {
            api.shortcuts.add(p[0], p[1], undefined, { when: cuando(p[1]), source: 'tables' });
        });
        var comboDe = InduxsoftOffice._util && InduxsoftOffice._util.comboOfEvent;
        // edit-table detiene (stopPropagation) Ctrl+letra, Ctrl+Insert y Ctrl+Supr dentro de su selector; se atienden en
        // captura, antes que ella. Ctrl+C lo hace la propia tabla (copySelection) y Ctrl+V llega como evento 'paste'.
        function onKeyCapture(e)
        {
            if (!vivo || e.defaultPrevented || !comboDe) return;
            var combo = comboDe(e), id = CAPTURA[combo];
            if (!id) return;
            if (!cuando(id)(e)) return;
            if (!app.commands.state(id).enabled) return;
            e.preventDefault();
            e.stopPropagation();
            app.commands.run(id, undefined, { source: 'shortcut' });
        }
        function onPaste(e)
        {
            if (!vivo || e.defaultPrevented) return;
            var t = tablaDe(e);
            if (!t || !elegible(t) || editando(t)) return;
            var cd = e.clipboardData, texto = cd ? cd.getData('text/plain') : null;
            if (texto == null || texto === '') return;
            if (t !== activa) fijarActiva(t);
            if (!app.commands.state('table.paste').enabled) return;
            e.preventDefault();
            e.stopPropagation();
            app.commands.run('table.paste', { text: texto }, { source: 'shortcut' });
        }
        d.addEventListener('keydown', onKeyCapture, true);
        d.addEventListener('paste', onPaste, true);

        // Submenús (Ordenar ▸, Exportar ▸): el cierre por clic fuera del menú raíz (dismissOnOutside del núcleo) no
        // reconoce los submenús como parte del menú y lo cerraba todo en el pointerdown, antes del clic. Mientras el
        // núcleo no lo resuelva, un pointerdown dentro de un submenú no sigue a los escuchas de cierre.
        function onPointerMenu(e)
        {
            var p = e.composedPath ? e.composedPath() : [];
            var m = null;
            for (var i = 0; i < p.length; i++) if (p[i] && p[i].classList && p[i].classList.contains('ox-menu')) { m = p[i]; break; }
            if (!m || m.parentNode !== api.regions.overlay) return;
            var menus = api.regions.overlay.querySelectorAll(':scope > .ox-menu');
            if (menus.length > 1 && menus[0] !== m) e.stopImmediatePropagation();
        }
        d.addEventListener('pointerdown', onPointerMenu, true);

        // ------------------------------------------------------------------ menú contextual
        function itemsPorOmision(t, info)
        {
            var f = info.field, col = info.column;
            var ty = tipo(col), esNum = ty === 'number' || ty === 'date' || ty === 'datetime';
            var editableT = editable(t);
            return [
                { command: 'table.cut', label: 'Cortar', icon: 'cortar', shortcut: 'Ctrl+X', visible: editableT },
                { command: 'table.copy', label: 'Copiar', icon: 'copiar', shortcut: 'Ctrl+C' },
                { command: 'table.paste', label: 'Pegar', icon: 'pegar', shortcut: 'Ctrl+V', visible: editableT },
                { command: 'table.copyWithHeaders', label: 'Copiar con encabezados' },
                '-',
                { id: 'ordenar', label: 'Ordenar', icon: 'ordenar', items: [
                    { command: 'table.sortAsc', arg: f, label: esNum ? 'Ordenar de menor a mayor' : 'Ordenar de A a Z', icon: 'ordenar-asc' },
                    { command: 'table.sortDesc', arg: f, label: esNum ? 'Ordenar de mayor a menor' : 'Ordenar de Z a A', icon: 'ordenar-desc' }
                ], enabled: !!f && t._sorTable !== false },
                { command: 'table.filter.byValue', arg: { field: f, value: info.value }, label: 'Filtrar por este valor', icon: 'filtrar', visible: info.row >= 0 && f != null },
                { command: 'table.filter.clear', label: 'Quitar filtro', icon: 'filtro-quitar' },
                { command: 'table.groupBy', arg: f, label: 'Agrupar por esta columna', icon: 'agrupar', visible: f != null && fn(t, 'GroupBy') },
                { command: 'table.columns', label: 'Columnas…', icon: 'columnas' },
                '-',
                { command: 'table.rowAdd', label: 'Insertar fila', icon: 'fila-insertar', shortcut: 'Ctrl+Insert', visible: editableT },
                { command: 'table.rowDelete', label: 'Eliminar fila', icon: 'fila-eliminar', shortcut: 'Ctrl+Supr', visible: editableT },
                { id: 'exportar', label: 'Exportar', icon: 'exportar', items: [
                    { command: 'table.export.csv', label: 'CSV (.csv)', icon: 'csv' },
                    { command: 'table.export.xlsx', label: 'Excel (.xlsx)', icon: 'excel' }
                ] }
            ];
        }
        function limpiar(items)
        {
            // Quita separadores al principio, al final o repetidos (después de filtrar los no visibles).
            var vis = items.filter(function (it) { return it === '-' || !it || it.visible === undefined || api.val(it.visible); });
            var out = [];
            vis.forEach(function (it) { if (it === '-' && (!out.length || out[out.length - 1] === '-')) return; out.push(it); });
            while (out.length && out[out.length - 1] === '-') out.pop();
            return out;
        }
        function infoDeEvento(e, t)
        {
            var p = e.composedPath(), td = null, th = null;
            for (var i = 0; i < p.length && p[i] !== t; i++)
            {
                var n = p[i];
                if (!n || n.nodeType !== 1) continue;
                if (n.id === '__table_input' || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) return null;   // editor o barra de búsqueda: menú nativo
                if (n.classList && (n.classList.contains('et-chooser') || n.classList.contains('et-group-panel'))) return null;
                if (!td && n.tagName === 'TD') td = n;
                if (!th && n.tagName === 'TH') th = n;
            }
            var info = { table: t, row: -1, col: -1, field: null, value: undefined, column: null, cell: td || th || null };
            if (td)
            {
                info.row = seguro(function () { return t.RowIndexOfTd(td); }, -1);
                info.col = seguro(function () { return t.ColIndexOfTd(td); }, -1);
            }
            else if (th)
            {
                var f = th.getAttribute('field');
                info.col = (t.Columns || []).findIndex(function (c) { return c && c.field === f; });
            }
            info.column = info.col >= 0 ? t.Columns[info.col] : null;
            info.field = info.column && info.column.field != null ? info.column.field : null;
            if (info.row >= 0 && info.field != null) info.value = (t.DataArray[info.row] || {})[info.field];
            return info;
        }
        function onContextMenu(e)
        {
            if (!vivo || e.defaultPrevented) return;
            var t = tablaDe(e);
            if (!t || !elegible(t)) return;
            var o = opciones(t);
            if (o.contextMenu === false) return;
            if (t.Editing === true) return;
            var info = infoDeEvento(e, t);
            if (!info) return;
            // Como Excel: el clic derecho mueve la celda activa a la celda del clic.
            if (info.cell && info.cell.tagName === 'TD' && info.row >= 0 && info.col >= 0 && fn(t, 'CellFocus') && t.CurrentTd() !== info.cell)
                seguro(function () { t.CellFocus(info.cell); });
            fijarActiva(t);
            var base = itemsPorOmision(t, info), items;
            var cm = o.contextMenu;
            if (Array.isArray(cm)) items = cm;
            else if (typeof cm === 'function') items = cm(api.ctx({ source: 'context', table: t, row: info.row, col: info.col, field: info.field, value: info.value, cell: info.cell, defaultItems: base }));
            else items = base;
            if (!items || !items.length) return;
            var donde = e;
            if (!e.clientX && !e.clientY)
            {
                // Tecla de menú o Mayús+F10: junto a la celda activa.
                var ref = info.cell || seguro(function () { return t.CurrentTd(); }, null) || t;
                var rc = ref.getBoundingClientRect();
                e.preventDefault();
                donde = { x: rc.left + Math.min(24, rc.width / 2), y: rc.bottom };
            }
            app.contextMenu(donde, limpiar(items));
        }
        d.addEventListener('contextmenu', onContextMenu);
        // Mayús+F10 con el foco en la tabla: edit-table consume la tecla y el navegador no genera contextmenu.
        function onShiftF10(e)
        {
            if (!vivo || e.key !== 'F10' || !e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
            var t = activa;
            if (!t || !elegible(t) || t.Editing === true) return;
            var path = e.composedPath ? e.composedPath() : [e.target];
            if (path.indexOf(t) < 0) return;
            e.preventDefault(); e.stopPropagation();
            t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, composed: true, cancelable: true, clientX: 0, clientY: 0 }));
        }
        w.addEventListener('keydown', onShiftF10, true);
        api.cleanup.push(function () { w.removeEventListener('keydown', onShiftF10, true); });

        // ------------------------------------------------------------------ barra de estado: 'table-summary'
        var nfCache = {};
        function nf(dec)
        {
            var k = dec == null ? 'x' : dec;
            if (!nfCache[k]) nfCache[k] = new Intl.NumberFormat('es-MX', dec == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: dec, maximumFractionDigits: dec });
            return nfCache[k];
        }
        function columnasResumen(t)
        {
            var o = opciones(t), cols = t.Columns || [];
            var lista = Array.isArray(o.summary) ? o.summary : null;
            return cols.filter(function (c)
            {
                if (!c || c.field == null) return false;
                if (lista) return lista.indexOf(c.field) >= 0;
                var ty = tipo(c);
                var numerica = ty === 'number' || (ty === 'noeditable' && String(c.format) === 'true') || String(c.valueType || c['value-type'] || '').toLowerCase() === 'number';
                return numerica && (!fn(t, 'IsColumnVisible') || t.IsColumnVisible(c.field));
            });
        }
        function numero(t, v, c)
        {
            if (v == null || v === '') return null;
            if (typeof v === 'number') return isFinite(v) ? v : null;
            if (typeof v === 'boolean') return null;
            var s = String(v).trim();
            if (!s) return null;
            if (fn(t, '_f2Canonico'))
            {
                var can = seguro(function () { return t._f2Canonico(s, c); }, null);
                return can == null || can === '' ? null : Number(can);
            }
            var n = Number(s.replace(/[^0-9.\-]+/g, ''));
            return isFinite(n) && /\d/.test(s) ? n : null;
        }
        /** Cifras de la tabla activa: {filtro:{n,total}|null, modo:'sel'|'celda'|null, count, numCount, sum, avg, min, max, dec}. */
        function calcular(t)
        {
            if (!t) return null;
            var datos = t.DataArray || [], total = datos.length;
            var fi = fn(t, 'getFilteredIndices') ? seguro(function () { return t.getFilteredIndices(); }, null) : null;
            var filtro = (fi && hayFiltro(t)) ? { n: fi.length, total: total } : null;
            var cols = columnasResumen(t);
            var sel = seleccion(t), filas, usar = cols, modo = null;
            if (sel.length)
            {
                var vis = filtro ? new Set(fi) : null;
                filas = vis ? sel.filter(function (i) { return vis.has(i); }) : sel;
                modo = 'sel';
            }
            else
            {
                var r = seguro(function () { return t.CurrentRowIndex(); }, -1), c = seguro(function () { return t.CurrentColIndex(); }, -1);
                var col = c >= 0 ? (t.Columns || [])[c] : null;
                filas = [];
                if (r >= 0 && col && cols.indexOf(col) >= 0) { filas = [r]; usar = [col]; modo = 'celda'; }
            }
            var res = { filtro: filtro, modo: modo, count: modo === 'sel' ? filas.length : 0, numCount: 0, sum: 0, avg: null, min: null, max: null, dec: null };
            var decs = {};
            filas.forEach(function (i)
            {
                var o = datos[i];
                if (!o) return;
                usar.forEach(function (c)
                {
                    var n = numero(t, o[c.field], c);
                    if (n == null) return;
                    res.numCount++;
                    res.sum += n;
                    res.min = res.min == null ? n : Math.min(res.min, n);
                    res.max = res.max == null ? n : Math.max(res.max, n);
                });
            });
            usar.forEach(function (c) { decs[c.decs == null ? 'x' : String(c.decs)] = 1; });
            var ks = Object.keys(decs);
            if (ks.length === 1 && ks[0] !== 'x') res.dec = Number(ks[0]);
            if (modo === 'celda') { if (!res.numCount) res.modo = null; else res.count = 1; }
            if (res.numCount) res.avg = res.sum / res.numCount;
            res.sum = Math.round(res.sum * 1e10) / 1e10;
            res.columns = usar.map(function (c) { return String(c.title || c.field); });
            return res;
        }
        function textoCifra(id, r)
        {
            switch (id)
            {
                case 'avg': return r.avg == null ? null : nf(r.dec == null ? null : Math.max(r.dec, 2)).format(r.avg);
                case 'count': return nf(0).format(r.count);
                case 'numCount': return nf(0).format(r.numCount);
                case 'min': return r.min == null ? null : nf(r.dec).format(r.min);
                case 'max': return r.max == null ? null : nf(r.dec).format(r.max);
                case 'sum': return r.numCount ? nf(r.dec).format(r.sum) : null;
            }
            return null;
        }
        function cifrasElegidas()
        {
            var v = api.store.get('tableSummary', CIFRAS_OMISION);
            return Array.isArray(v) ? v : CIFRAS_OMISION.slice();
        }
        api.statusTypes['table-summary'] = function (el, item)
        {
            el.classList.add('ox-tsum');
            el.setAttribute('data-ox-status', 'table-summary');
            if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
            el.setAttribute('aria-label', 'Resumen de la tabla');
            var ultimo = '';
            var quitarRefresco = null;
            function update()
            {
                if (!el.isConnected && quitarRefresco && el.__oxVisto) { quitarRefresco(); quitarRefresco = null; return; }
                if (el.isConnected) el.__oxVisto = true;
                var r = calcular(activa);
                var partes = [];
                if (r && r.filtro) partes.push({ id: 'filtro', t: nf(0).format(r.filtro.n) + ' de ' + nf(0).format(r.filtro.total) + ' filas' });
                if (r && r.modo)
                {
                    var eleg = cifrasElegidas();
                    CIFRAS.forEach(function (c)
                    {
                        if (eleg.indexOf(c.id) < 0) return;
                        var v = textoCifra(c.id, r);
                        if (v != null) partes.push({ id: c.id, label: c.label, t: v });
                    });
                }
                var clave = JSON.stringify(partes);
                if (clave === ultimo) return;
                ultimo = clave;
                el.textContent = '';
                partes.forEach(function (p, i)
                {
                    if (i) el.append(api.h('span', { class: 'ox-tsum-sep', 'aria-hidden': 'true' }, '·'));
                    el.append(api.h('span', { class: 'ox-tsum-part', 'data-cifra': p.id }, p.label ? p.label + ': ' : '', p.label ? api.h('span', { class: 'ox-tsum-val' }, p.t) : p.t));
                });
                el.classList.toggle('is-empty', !partes.length);
                el.title = r && r.modo && r.columns && r.columns.length ? 'Columnas: ' + r.columns.join(', ') + ' · Clic derecho: elegir cifras' : 'Clic derecho: elegir cifras';
            }
            function menu(e)
            {
                e.preventDefault();
                e.stopPropagation();
                var eleg = cifrasElegidas();
                var donde = (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : el;
                var items = [{ type: 'header', label: 'Cifras de la tabla' }].concat(CIFRAS.map(function (c)
                {
                    return { id: 'tsum-' + c.id, label: c.label, checked: eleg.indexOf(c.id) >= 0, run: function ()
                    {
                        var a = cifrasElegidas().slice(), k = a.indexOf(c.id);
                        if (k >= 0) a.splice(k, 1); else a.push(c.id);
                        api.store.set('tableSummary', CIFRAS.map(function (x) { return x.id; }).filter(function (x) { return a.indexOf(x) >= 0; }));
                        ultimo = '';
                        update();
                    } };
                }));
                api.openMenu(items, donde, { place: donde === el ? 'below' : 'point', focusFirst: true, source: 'context' });
            }
            el.addEventListener('contextmenu', menu);
            quitarRefresco = api.onRefresh(update);
            update();
            return { update: update };
        };

        // ------------------------------------------------------------------ paleta de la tabla
        function ajustarPaleta()
        {
            var Th = window.InduxsoftTheme;
            if (!Th || typeof Th.define !== 'function' || typeof Th.theme !== 'function') return;
            Object.keys(PALETA).forEach(function (n)
            {
                var actual = seguro(function () { return Th.theme(n); }, null);
                if (!actual || actual.__oxTablas) return;
                var p = {};
                for (var k in actual) if (k !== '__oxTablas') p[k] = actual[k];
                var extra = PALETA[n];
                for (var j in extra) p[j] = extra[j];
                seguro(function () { Th.define(n, p, { base: n === 'office-oscuro' ? 'oscuro' : 'claro' }); });
            });
        }
        ajustarPaleta();

        api.cleanup.push(function ()
        {
            vivo = false;
            d.removeEventListener('focusin', onFocusIn, true);
            d.removeEventListener('keydown', onKeyCapture, true);
            d.removeEventListener('paste', onPaste, true);
            d.removeEventListener('contextmenu', onContextMenu);
            d.removeEventListener('pointerdown', onPointerMenu, true);
        });
    });
})();
