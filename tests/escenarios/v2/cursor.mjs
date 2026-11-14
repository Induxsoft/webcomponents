// F9: cursor de las celdas (cell-cursor) y selección de texto (text-select).
// Por omisión: flecha en solo lectura, cruz de Excel (cell) en las editables, selección de texto sin cambios.
import { html, COLS } from './_f8comun.mjs';

const E = ['v2', 'f9', 'cursor'];
// codigo: readonly; nombre y linea: editables; cantidad: NoEditable; precio: editable.
const cols = COLS({ codigo: { readonly: 'true' }, cantidad: { type: 'NoEditable' } });
// Foto extra: cursor, user-select y clase F9 de cada celda de la fila 0, y las propiedades.
const extra = `window.__etExtra = () => { const t = ET('t1'), s = ETs('t1'); const r = s.querySelector('tbody').rows[0];
  const celdas = Array.from(r.cells).map(td => { const cs = getComputedStyle(td);
    return (td.getAttribute('data-cell') || '') + ': ' + cs.cursor + ' / ' + cs.userSelect + ' / ' + (td.getAttribute('data-cell') ? 'ok' : '-'); });
  const sel = s.querySelector('.EdiTable-Selector');
  return { celdas, selector: sel ? getComputedStyle(sel).cursor : null, CellCursor: t.CellCursor, TextSelect: t.TextSelect }; };`;
const sobreTodas = async h => { for (let c = 0; c < 5; c++) await h.pasarSobre('t1', 0, c); };

export default [
  {
    id: 'f9-cursor-omision', titulo: 'Por omisión: flecha en solo lectura (readonly, NoEditable), cruz en las editables; la selección no cambia',
    etiquetas: E, origen: 'F9', registro: 'consumer',
    html: html({ cols, script: extra }),
    pasos: [
      ['en reposo (sin pasar el puntero no hay clases ni hoja)', h => h.esperar(0)],
      ['pasar el puntero por las cinco celdas de la fila 0', sobreTodas],
      ['clic en Código (solo lectura) y pasar sobre el selector', async h => { await h.clicCelda('t1', 0, 0); await h.pasarSobre('t1', 0, 0); }],
      ['clic en Nombre (editable) y pasar sobre el selector', async h => { await h.clicCelda('t1', 0, 1); await h.pasarSobre('t1', 0, 1); }],
      ['ReadOnly = true y volver a pasar', async h => { await h.js(() => { ET('t1').ReadOnly = true; }); await sobreTodas(h); }],
    ],
  },
  {
    id: 'f9-cursor-atributos', titulo: 'cell-cursor="browser" deja el cursor de antes; text-select="readonly" y "none"; cambio en caliente por propiedad',
    etiquetas: E, origen: 'F9', registro: 'consumer',
    html: html({ cols, script: extra, attrs: { 'cell-cursor': 'browser', 'text-select': 'readonly' } }),
    pasos: [
      ['browser + readonly: pasar por las celdas', sobreTodas],
      ['text-select="none" por atributo', async h => { await h.js(() => ET('t1').setAttribute('text-select', 'none')); await sobreTodas(h); }],
      ['CellCursor = "pointer", TextSelect = "auto" por propiedad', async h => { await h.js(() => { const t = ET('t1'); t.CellCursor = 'pointer'; t.TextSelect = 'auto'; }); await sobreTodas(h); }],
      ['cell-cursor="auto" por atributo', async h => { await h.js(() => ET('t1').setAttribute('cell-cursor', 'auto')); await sobreTodas(h); }],
    ],
  },
];
