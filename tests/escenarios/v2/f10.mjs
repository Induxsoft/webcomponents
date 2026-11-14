// F10: celdas de una línea (cell-overflow), zona de agrupar automática (group-panel-mode), rowopen, píldoras en las
// reglas (pill), RowCount y datachange.
import { html, COLS, DATOS } from './_f8comun.mjs';

const E = ['v2', 'f10'];
const R = (x) => JSON.stringify(x);
const ANCHO = '<style>edit-table{ --et-cell-max-width: 9em; }</style>';
const LARGOS = DATOS.map((d, i) => (i % 2 ? d : { ...d, nombre: d.nombre + ' de acero inoxidable con rosca fina y cabeza redonda' }));

// Eventos DOM del host (rowopen, datachange) por document: prueba bubbles + composed.
const DOMEV = `window.__dom = []; ['rowopen', 'datachange'].forEach(n => document.addEventListener(n, (e) => {
  const d = e.detail || {}; window.__dom.push([n, e.bubbles, e.composed, n === 'rowopen' ? [d.index, d.row && d.row.codigo, d.tr && d.tr.tagName] : [d.rows, d.total]]); }));`;
const sacarDom = `(window.__dom || []).splice(0)`;

// Foto extra de cell-overflow: white-space, text-overflow y title de las celdas de la fila 0 y de los th.
const EXTRA_OV = `window.__etExtra = () => { const t = ET('t1'), s = ETs('t1'); const r = s.querySelector('tbody').rows[0];
  const celdas = Array.from(r.cells).map(td => { const cc = td.querySelector('.cell-content'); const cs = cc ? getComputedStyle(cc) : null;
    return (td.getAttribute('data-cell') || '') + ': ' + (cs ? cs.whiteSpace + ' / ' + cs.textOverflow + ' / ' + cs.display : '-') + ' / title=' + (td.getAttribute('title') ?? '∅'); });
  const ths = Array.from(s.querySelectorAll('thead th')).map(th => th.getAttribute('field') + ': ' + getComputedStyle(th).whiteSpace + ' / title=' + (th.getAttribute('title') ?? '∅'));
  return { celdas, ths, CellOverflow: t.CellOverflow }; };`;

// Foto extra del panel de agrupar.
const EXTRA_GP = `window.__etExtra = () => { const t = ET('t1'), p = ETs('t1').querySelector('.et-group-panel');
  return { panel: p ? [p.className, getComputedStyle(p).display] : null, grupos: t.getGroups(), modo: t.GroupPanelMode }; };`;
const arrastrar = (h, origen, destino, soltar = true) => h.js(([o, d, soltar]) => {
  const s = ETs('t1'); const a = s.querySelector(o), b = s.querySelector(d);
  const dt = new DataTransfer();
  const ev = (el, tipo) => el.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: 1, clientY: 1 }));
  ev(a, 'dragstart');
  if (soltar) { ev(b, 'dragenter'); ev(b, 'dragover'); ev(b, 'drop'); ev(a, 'dragend'); }
}, [origen, destino, soltar]);
const soltarSin = (h, origen) => h.js((o) => { const a = ETs('t1').querySelector(o); a.dispatchEvent(new DragEvent('dragend', { bubbles: true, composed: true })); }, origen);

// Foto extra de rowopen / datachange.
const EXTRA_EV = `window.__etExtra = () => { const t = ET('t1'); return { dom: ${sacarDom}, RowCount: t.RowCount, RowOpen: t.RowOpen, editando: !!ETs('t1').querySelector('#__table_input') }; };`;

// Foto extra de las píldoras.
const EXTRA_PILL = `window.__etExtra = () => { const s = ETs('t1');
  return Array.from(s.querySelector('tbody').rows).map(tr => Array.from(tr.cells).filter(td => td.classList.contains('et-pill')).map(td => {
    const cc = td.querySelector('.cell-content'), cs = getComputedStyle(cc);
    return td.getAttribute('data-cell') + ' [' + td.className + '] ' + cs.display + ' r=' + cs.borderTopLeftRadius + ' bg=' + cs.backgroundColor + ' fg=' + cs.color; })); };`;

export default [
  {
    id: 'f10-overflow-ellipsis', titulo: 'cell-overflow="ellipsis": una línea con «…», title solo si se corta (al pasar el puntero), edición y encabezados; vuelta a wrap',
    etiquetas: [...E, 'overflow'], origen: 'F10', registro: 'consumer',
    html: html({ data: LARGOS, cols: COLS({ codigo: { readonly: 'true' } }), script: EXTRA_OV, attrs: { 'cell-overflow': 'ellipsis' }, antes: ANCHO }),
    pasos: [
      ['en reposo: sin title', h => h.esperar(0)],
      ['pasar sobre Nombre (cortado) y Código (cabe)', async h => { await h.pasarSobre('t1', 0, 1); await h.pasarSobre('t1', 0, 0); }],
      ['clic en Nombre (el selector también corta) y pasar', async h => { await h.clicCelda('t1', 0, 1); await h.pasarSobre('t1', 0, 1); }],
      ['F2: en edición la celda vuelve a como antes', h => h.tecla('F2')],
      ['Escape', h => h.tecla('Escape')],
      ['CellOverflow = "wrap" por propiedad', async h => { await h.js(() => { ET('t1').CellOverflow = 'wrap'; }); await h.pasarSobre('t1', 2, 1); }],
    ],
  },
  {
    id: 'f10-overflow-omision', titulo: 'Sin cell-overflow: no hay hoja F10 ni title al pasar; cell-overflow="ellipsis" por atributo en caliente',
    etiquetas: [...E, 'overflow'], origen: 'F10', registro: 'consumer',
    html: html({ data: LARGOS, script: EXTRA_OV, antes: ANCHO }),
    pasos: [
      ['pasar sobre Nombre', h => h.pasarSobre('t1', 0, 1)],
      ['cell-overflow="ellipsis" por atributo y pasar', async h => { await h.js(() => ET('t1').setAttribute('cell-overflow', 'ellipsis')); await h.pasarSobre('t1', 0, 1); }],
    ],
  },
  {
    id: 'f10-group-panel-auto', titulo: 'group-panel en modo auto: oculto sin agrupación, aparece al arrastrar un encabezado, se queda con grupos; group-panel-mode="always"',
    etiquetas: [...E, 'group-panel'], origen: 'F10', registro: 'consumer',
    html: html({ script: EXTRA_GP, attrs: { 'group-panel': 'true' } }),
    pasos: [
      ['en reposo: oculto', h => h.esperar(0)],
      ['dragstart de Línea (sin soltar): aparece', async h => { await arrastrar(h, 'thead th[field="linea"]', 'div.et-group-panel', false); await h.esperar(10); }],
      ['dragend sin soltar: se oculta', h => soltarSin(h, 'thead th[field="linea"]')],
      ['arrastrar Línea y soltar en el panel: agrupa y se queda', h => arrastrar(h, 'thead th[field="linea"]', 'div.et-group-panel')],
      ['GroupBy([]): se oculta', h => h.js(() => ET('t1').GroupBy([]))],
      ['group-panel-mode="always": visible sin agrupación', h => h.js(() => ET('t1').setAttribute('group-panel-mode', 'always'))],
      ['GroupPanelMode = "auto" por propiedad', h => h.js(() => { ET('t1').GroupPanelMode = 'auto'; })],
    ],
  },
  {
    id: 'f10-rowopen-solo-lectura', titulo: 'rowopen con doble clic y Enter en tabla readonly; no en filas de grupo; row-open="off" lo apaga',
    etiquetas: [...E, 'rowopen'], origen: 'F10', registro: 'consumer',
    html: html({ script: DOMEV + EXTRA_EV, attrs: { readonly: 'true' } }),
    pasos: [
      ['carga (datachange inicial)', h => h.esperar(0)],
      ['doble clic en la fila 1', h => h.dobleClicCelda('t1', 1, 1)],
      ['clic en la fila 3 y Enter', async h => { await h.clicCelda('t1', 3, 2); await h.tecla('Enter'); }],
      ['GroupBy("linea") y doble clic en una fila de grupo', async h => {
        await h.js(() => ET('t1').GroupBy(['linea']));
        const p = await h._punto(() => ETs('t1').querySelector('tbody tr.et-group-row .et-group-label'));
        await h.page.mouse.dblclick(p.x, p.y); await h.asentar(); }],
      ['GroupBy([]) y row-open="off": doble clic y Enter sin evento', async h => {
        await h.js(() => { const t = ET('t1'); t.GroupBy([]); t.setAttribute('row-open', 'off'); });
        await h.dobleClicCelda('t1', 0, 1); await h.tecla('Enter'); }],
    ],
  },
  {
    id: 'f10-rowopen-editable', titulo: 'Con columnas editables el doble clic edita y no hay rowopen; con todas NoEditable/readonly sí (sin ReadOnly)',
    etiquetas: [...E, 'rowopen'], origen: 'F10', registro: 'consumer',
    html: html({ script: DOMEV + EXTRA_EV }),
    pasos: [
      ['doble clic en Nombre (editable): edita', h => h.dobleClicCelda('t1', 0, 1)],
      ['Escape', h => h.tecla('Escape')],
      ['todas las columnas NoEditable o readonly y doble clic', async h => {
        await h.js(() => { const t = ET('t1'); t.Columns.forEach((c, i) => { if (i % 2) c.type = 'NoEditable'; else c.readonly = 'true'; }); });
        await h.dobleClicCelda('t1', 2, 1); }],
    ],
  },
  {
    id: 'f10-pill', titulo: 'rules con pill (true con clase de tono, o el tono como texto): la celda se pinta como píldora; se recalcula al editar por código',
    etiquetas: [...E, 'pill'], origen: 'F10', registro: 'consumer',
    html: html({
      cols: COLS({
        linea: { rules: R([{ op: 'eq', value: 'Eléctrico', pill: 'info' }, { op: 'eq', value: 'Plomería', pill: 'warn' }, { op: 'eq', value: 'Ferretería', class: 'et-muted', pill: true }]) },
        cantidad: { rules: R([{ op: 'lt', value: 0, pill: 'err' }, { op: 'ge', value: 5, class: 'et-ok', pill: true }]) },
      }),
      script: EXTRA_PILL, attrs: { readonly: 'true' },
    }),
    pasos: [
      ['clic en la Línea de la fila 1 (el selector dentro de la píldora)', h => h.clicCelda('t1', 1, 2)],
      ['DataArray[1].cantidad = 8 y UpdateRow(1)', h => h.js(() => { const t = ET('t1'); t.DataArray[1].cantidad = 8; t.UpdateRow(1); })],
    ],
  },
  {
    id: 'f10-rowcount-datachange', titulo: 'RowCount y datachange: carga, Filter, ClearFilter, AddRow, DeleteRow, otro DataArray',
    etiquetas: [...E, 'rowcount'], origen: 'F10', registro: 'consumer',
    html: html({ script: DOMEV + EXTRA_EV }),
    pasos: [
      ['carga', h => h.esperar(0)],
      ['Filter(linea = Eléctrico)', h => h.js(() => ET('t1').Filter(r => r.linea === 'Eléctrico'))],
      ['ClearFilter', h => h.js(() => ET('t1').ClearFilter())],
      ['InsertRow(0)', h => h.js(() => ET('t1').InsertRow(0, true))],
      ['DeleteRow(0)', h => h.js(() => ET('t1').DeleteRow(0))],
      ['editar un valor por código (sin cambio de cuenta: sin evento)', h => h.js(() => { const t = ET('t1'); t.DataArray[0].nombre = 'X'; t.UpdateRow(0); })],
      ['otro DataArray de 2 filas y redibujar', h => h.js(() => { const t = ET('t1'); t.DataArray = [{ codigo: 'Z1', nombre: 'Uno' }, { codigo: 'Z2', nombre: 'Dos' }]; t._printTreeData(); })],
    ],
  },
];
