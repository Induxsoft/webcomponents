// Pruebas de edit-table 2.0.0-beta.6: eventos DOM estándar con addEventListener y row-drag="external".
//   NODE_PATH=$(npm root -g) node tests/office/editable-e/run.mjs [--filtro texto] [--verbose]
// Abre tests/office/editable-e/index.html (file://) con el shadow de edit-table forzado a 'open' solo para poder
// inspeccionarlo (igual que el banco de tests/). Sale con 1 si alguna prueba falla.
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const aqui = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const filtro = args.includes('--filtro') ? args[args.indexOf('--filtro') + 1] : '';
const verbose = args.includes('--verbose');

const b = await chromium.launch();
let ok = 0, mal = 0;

async function abrir() {
  const ctx = await b.newContext({ viewport: { width: 1200, height: 900 }, locale: 'es-MX' });
  const p = await ctx.newPage();
  p.__consola = [];
  p.__errores = [];
  p.on('console', (m) => { p.__consola.push(m.type() + ': ' + m.text()); if (verbose) console.log('   [consola]', m.type(), m.text()); });
  p.on('pageerror', (e) => p.__errores.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    const o = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (i) { return o.call(this, Object.assign({}, i, { mode: 'open' })); };
    // Ayudas de prueba
    window.__tr = (id, i) => document.getElementById(id).shadowRoot.querySelector('tbody').rows[i];
    window.__dt = () => new DataTransfer();
    window.__drag = (el, tipo, dt, x) => {
      const r = el.getBoundingClientRect();
      const e = new DragEvent(tipo, { bubbles: true, composed: true, cancelable: true, dataTransfer: dt ?? new DataTransfer(), clientX: x ?? (r.left + 5), clientY: r.top + r.height / 2 });
      el.dispatchEvent(e);
      return e;
    };
    window.__rds = [];
    window.__oirRds = (id) => document.getElementById(id).addEventListener('rowdragstart', (e) => window.__rds.push({ id, indices: e.detail.indices.slice(), codigos: e.detail.rows.map(r => r.codigo), dt: !!e.detail.dataTransfer, orig: e.detail.originalEvent?.type, cancelable: e.cancelable, composed: e.composed }));
  });
  await p.goto('file://' + path.join(aqui, 'index.html'));
  await p.waitForSelector('html[data-listo]', { state: 'attached' });
  await p.waitForTimeout(150);
  return p;
}

const igual = (a, e, msg = '') => { const A = JSON.stringify(a), E = JSON.stringify(e); if (A !== E) throw new Error(`${msg} se esperaba ${E} y se obtuvo ${A}`); };

async function t(nombre, fn) {
  if (filtro && !nombre.includes(filtro)) return;
  const p = await abrir();
  try {
    await fn(p);
    const errs = p.__errores.concat(p.__consola.filter(m => m.startsWith('error:')));
    if (errs.length) throw new Error('errores de consola: ' + errs.join(' | '));
    ok++; console.log('  ok   ' + nombre);
  } catch (e) { mal++; console.log('  MAL  ' + nombre + '\n       ' + e.message); }
  finally { await p.context().close(); }
}

// ---------------- A. addEventListener ----------------
await t('A1 versión y features', async (p) => {
  igual(await p.evaluate(() => [EditTable.version, EditTable.features.includes('rowDrag')]), ['2.0.0-beta.6', true]);
});

await t('A2 eventos DOM estándar (focusin, focusout, focus, blur, dragstart, drop, mousedown, pointerdown, wheel, paste, contextmenu) llegan sin native-events', async (p) => {
  const r = await p.evaluate(() => {
    const t = document.getElementById('t4'); const n = {};
    const lista = ['focusin', 'focusout', 'focus', 'blur', 'dragstart', 'drop', 'mousedown', 'pointerdown', 'wheel', 'paste', 'contextmenu'];
    lista.forEach(x => t.addEventListener(x, () => n[x] = (n[x] || 0) + 1));
    const td = __tr('t4', 0).cells[0];
    lista.forEach(x => td.dispatchEvent(new Event(x, { bubbles: true, composed: true })));
    return lista.map(x => n[x] || 0);
  });
  igual(r, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
});

await t('A3 focusin real: clic en una celda dispara focusin en el host', async (p) => {
  await p.evaluate(() => { window.__fi = 0; document.getElementById('t4').addEventListener('focusin', () => window.__fi++); });
  await p.locator('#t4 >> tbody tr:nth-child(1) td >> nth=0').click();
  const n = await p.evaluate(() => window.__fi);
  if (!(n >= 1)) throw new Error('focusin no llegó: ' + n);
});

await t('A4 click, dblclick, keydown y keyup siguen ignorados sin native-events (y sin aviso)', async (p) => {
  const r = await p.evaluate(() => {
    const t = document.getElementById('t4'); window.n = 0;
    ['click', 'dblclick', 'keydown', 'keyup'].forEach(x => t.addEventListener(x, () => window.n++));
    t.click();
    ['dblclick', 'keydown', 'keyup'].forEach(x => t.dispatchEvent(new Event(x)));
    return window.n;
  });
  igual(r, 0);
  igual(p.__consola.filter(m => m.includes('[edit-table]')), []);
});

await t('A5 nombre inventado: se ignora y avisa una sola vez por nombre (console.debug)', async (p) => {
  const r = await p.evaluate(() => {
    const t = document.getElementById('t4'); window.n = 0;
    t.addEventListener('inventado', () => window.n++);
    t.addEventListener('inventado', () => window.n++);
    document.getElementById('t1').addEventListener('Inventado', () => window.n++);
    t.addEventListener('otroinventado', () => window.n++);
    t.dispatchEvent(new Event('inventado')); t.dispatchEvent(new Event('otroinventado'));
    return window.n;
  });
  igual(r, 0);
  const avisos = p.__consola.filter(m => m.includes('[edit-table] evento no reconocido'));
  igual(avisos, ['debug: [edit-table] evento no reconocido: inventado; usa native-events="true"', 'debug: [edit-table] evento no reconocido: otroinventado; usa native-events="true"']);
});

await t('A6 eventos propios (Const.Events) siguen yendo al manejo propio, no a HTMLElement', async (p) => {
  const r = await p.evaluate(() => {
    const t = document.getElementById('t4'); window.n = 0;
    const f = () => window.n++;
    t.addEventListener('EnterCell', f);
    t.addEventListener('beforepaste', f);
    t.dispatchEvent(new Event('entercell')); t.dispatchEvent(new Event('beforepaste'));
    return [t.Events.entercell === f, t.Events.beforepaste === f, window.n, Object.values(t.EdiTable.Const.Events).includes('rowdragstart')];
  });
  igual(r, [true, true, 0, false]);
});

await t('A7 rowopen, datachange y rowdragstart se registran como antes (CustomEvent del host)', async (p) => {
  const r = await p.evaluate(() => {
    const t = document.getElementById('t4'); window.n = 0;
    ['rowopen', 'datachange', 'rowdragstart'].forEach(x => t.addEventListener(x, () => window.n++));
    ['rowopen', 'datachange', 'rowdragstart'].forEach(x => t.dispatchEvent(new CustomEvent(x)));
    return window.n;
  });
  igual(r, 3);
});

// ---------------- B. row-drag="external" ----------------
await t('B1 dragstart en una fila sin selección: rowdragstart con esa fila', async (p) => {
  const r = await p.evaluate(() => {
    __oirRds('t1');
    const dt = __dt();
    const e = __drag(__tr('t1', 1).cells[1], 'dragstart', dt);
    return [window.__rds, e.defaultPrevented, JSON.parse(dt.getData('application/x-edit-table-rows') || 'null')];
  });
  igual(r, [[{ id: 't1', indices: [1], codigos: ['t1-2'], dt: true, orig: 'dragstart', cancelable: true, composed: true }], false, [1]]);
});

await t('B2 varias seleccionadas: la fila arrastrada está en la selección -> todas; fuera de la selección -> solo ella', async (p) => {
  const r = await p.evaluate(() => {
    __oirRds('t1');
    const t = document.getElementById('t1');
    t.SelectRows([0, 2, 3]);
    __drag(__tr('t1', 2).cells[1], 'dragstart'); __drag(__tr('t1', 2).cells[1], 'dragend');
    __drag(__tr('t1', 1).cells[1], 'dragstart'); __drag(__tr('t1', 1).cells[1], 'dragend');
    return window.__rds.map(x => [x.indices, x.codigos]);
  });
  igual(r, [[[0, 2, 3], ['t1-1', 't1-3', 't1-4']], [[1], ['t1-2']]]);
});

await t('B3 cancelar rowdragstart cancela el arrastre (dragstart.defaultPrevented)', async (p) => {
  const r = await p.evaluate(() => {
    document.getElementById('t1').addEventListener('rowdragstart', (e) => e.preventDefault());
    const e = __drag(__tr('t1', 0).cells[1], 'dragstart');
    return [e.defaultPrevented, __tr('t1', 0).classList.contains('et-row-dragsrc')];
  });
  igual(r, [true, false]);
});

await t('B4 clase et-row-dragsrc durante el arrastre y se quita en dragend', async (p) => {
  const r = await p.evaluate(() => {
    const t = document.getElementById('t1'); t.SelectRows([0, 1]);
    __drag(__tr('t1', 0).cells[1], 'dragstart');
    const durante = [0, 1, 2].map(i => __tr('t1', i).classList.contains('et-row-dragsrc'));
    __drag(__tr('t1', 0).cells[1], 'dragend');
    const despues = [0, 1, 2].map(i => __tr('t1', i).classList.contains('et-row-dragsrc'));
    return [durante, despues];
  });
  igual(r, [[true, true, false], [false, false, false]]);
});

await t('B5 no arrastra desde la casilla de selección ni desde controles', async (p) => {
  const r = await p.evaluate(() => {
    __oirRds('t1');
    const tr = __tr('t1', 0);
    __drag(tr.querySelector('td.et-sel-col input'), 'dragstart');
    __drag(tr.querySelector('td.et-sel-col'), 'dragstart');
    const inp = document.createElement('input'); tr.cells[1].appendChild(inp);
    __drag(inp, 'dragstart'); inp.remove();
    return window.__rds.length;
  });
  igual(r, 0);
});

await t('B6 ratón real: pointerdown pone draggable en la fila y pointerup lo quita; sin row-drag no', async (p) => {
  const c1 = p.locator('#t1 >> tbody tr:nth-child(2) td:not(.et-sel-col) >> nth=1');
  const bb = await c1.boundingBox();
  await p.mouse.move(bb.x + 10, bb.y + bb.height / 2);
  await p.mouse.down();
  const durante = await p.evaluate(() => __tr('t1', 1).getAttribute('draggable'));
  await p.mouse.up();
  const despues = await p.evaluate(() => __tr('t1', 1).getAttribute('draggable'));
  const c4 = p.locator('#t4 >> tbody tr:nth-child(1) td >> nth=1');
  const b4 = await c4.boundingBox();
  await p.mouse.move(b4.x + 10, b4.y + b4.height / 2); await p.mouse.down();
  const t4 = await p.evaluate(() => __tr('t4', 0).getAttribute('draggable'));
  await p.mouse.up();
  igual([durante, despues, t4], ['true', null, null]);
});

await t('B7 ratón real: arrastrar una fila hasta otro elemento dispara rowdragstart y drop con los datos', async (p) => {
  await p.evaluate(() => {
    __oirRds('t1');
    document.getElementById('t1').addEventListener('rowdragstart', (e) => e.detail.dataTransfer.setData('text/plain', e.detail.rows.map(r => r.codigo).join(',')));
    const d = document.getElementById('destino'); window.__soltado = null;
    d.addEventListener('dragover', (e) => e.preventDefault());
    d.addEventListener('drop', (e) => { e.preventDefault(); window.__soltado = e.dataTransfer.getData('text/plain'); });
  });
  const c1 = p.locator('#t1 >> tbody tr:nth-child(3) td:not(.et-sel-col) >> nth=1');
  await c1.dragTo(p.locator('#destino'));
  await p.waitForTimeout(100);
  const r = await p.evaluate(() => [window.__rds.map(x => x.indices), window.__soltado, __tr('t1', 2).getAttribute('draggable'), document.getElementById('t1').DataArray.map(x => x.codigo)]);
  igual(r, [[[2]], 't1-3', null, ['t1-1', 't1-2', 't1-3', 't1-4', 't1-5']]);
});

await t('B8 can-move-row manda: no hay rowdragstart y la fila se reordena como antes', async (p) => {
  const r = await p.evaluate(() => {
    __oirRds('t2');
    const t = document.getElementById('t2');
    const antes = t.DataArray.map(x => x.codigo);
    const dt = __dt();
    const src = __tr('t2', 0), dst = __tr('t2', 2);
    __drag(src, 'dragstart', dt);
    __drag(dst, 'dragenter', dt, dst.cells[0].getBoundingClientRect().left + 2);
    __drag(dst, 'dragover', dt, dst.cells[0].getBoundingClientRect().left + 2);
    __drag(dst, 'drop', dt, dst.cells[0].getBoundingClientRect().left + 2);
    __drag(src, 'dragend', dt);
    return [window.__rds.length, antes, t.DataArray.map(x => x.codigo), t.CanMoveRow, t.RowDrag];
  });
  igual(r[0], 0, 'rowdragstart con can-move-row:');
  if (JSON.stringify(r[1]) === JSON.stringify(r[2])) throw new Error('no se reordenó: ' + JSON.stringify(r[2]));
  igual([r[3], r[4]], [true, 'external']);
});

await t('B9 filas virtuales: índices de DataArray correctos fuera del principio y selección con filas no pintadas', async (p) => {
  const r = await p.evaluate(async () => {
    __oirRds('t3');
    const t = document.getElementById('t3');
    t.SelectRows([5, 1000, 1001]);
    const sc = t.shadowRoot.querySelector('table').parentElement;
    const r0 = [...t.shadowRoot.querySelector('tbody').rows].filter(x => !x.classList.contains('et-spacer'));
    const alto = r0[2].offsetTop - r0[1].offsetTop;
    sc.scrollTop = 1000 * alto - 20;
    sc.dispatchEvent(new Event('scroll'));
    await new Promise(res => setTimeout(res, 200));
    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    const tb = t.shadowRoot.querySelector('tbody');
    const fila = (cod) => [...tb.rows].find(tr => !tr.classList.contains('et-spacer') && tr.textContent.includes(cod + 'F'));
    // el texto de la fila es "t3-1001Fila 1001"
    const a = fila('t3-1001'), b = fila('t3-1004');
    if (!a || !b) return 'no se pintaron las filas: ' + [...tb.rows].filter(x => !x.classList.contains('et-spacer')).map(x => x.textContent).filter((x, i, a) => i === 0 || i === a.length - 1).join('|') + ' alto ' + tb.rows[1]?.offsetHeight;
    __drag(a.cells[1], 'dragstart'); const marcadas = [...tb.rows].filter(x => x.classList.contains('et-row-dragsrc')).length; __drag(a.cells[1], 'dragend');
    __drag(b.cells[1], 'dragstart'); __drag(b.cells[1], 'dragend');
    return [window.__rds.map(x => [x.indices, x.codigos]), marcadas, [...tb.rows].filter(x => x.classList.contains('et-row-dragsrc')).length];
  });
  igual(r, [[[[5, 1000, 1001], ['t3-6', 't3-1001', 't3-1002']], [[1003], ['t3-1004']]], 2, 0]);
});

await t('B10 propiedad RowDrag: enciende en una tabla que no traía el atributo y null la apaga', async (p) => {
  const r = await p.evaluate(() => {
    __oirRds('t4');
    const t = document.getElementById('t4');
    const ini = t.RowDrag;
    __drag(__tr('t4', 0).cells[1], 'dragstart');
    t.RowDrag = 'external';
    __drag(__tr('t4', 1).cells[1], 'dragstart'); __drag(__tr('t4', 1).cells[1], 'dragend');
    t.RowDrag = null;
    __drag(__tr('t4', 2).cells[1], 'dragstart');
    return [ini, window.__rds.map(x => x.indices), t.RowDrag];
  });
  igual(r, [null, [[1]], null]);
});

await t('B11 edición de celdas intacta con row-drag: igual que en una tabla sin row-drag', async (p) => {
  const editar = async (id) => {
    const c = p.locator(`#${id} >> tbody tr:nth-child(1) td:not(.et-sel-col) >> nth=1`);
    await c.click(); await p.waitForTimeout(120);
    await p.keyboard.press('Enter'); await p.waitForTimeout(120);
    for (const ch of 'XY') { await p.keyboard.type(ch); await p.waitForTimeout(40); }
    await p.waitForTimeout(80);
    await p.keyboard.press('Enter'); await p.waitForTimeout(120);
    return p.evaluate((i) => [document.getElementById(i).DataArray[0].nombre, __tr(i, 0).getAttribute('draggable')], id);
  };
  const r1 = await editar('t1'), r4 = await editar('t4');
  if (!String(r1[0]).includes('XY')) throw new Error('no se editó: ' + JSON.stringify(r1));
  igual(r1, r4, 't1 frente a t4:');
});

await t('B12 la casilla de selección sigue marcando con row-drag', async (p) => {
  await p.locator('#t1 >> tbody tr:nth-child(2) td.et-sel-col input').click();
  await p.locator('#t1 >> tbody tr:nth-child(4) td.et-sel-col input').click();
  igual(await p.evaluate(() => document.getElementById('t1').getSelectedRows()), [1, 3]);
});

await t('B13 árbol: con can-move-row="false" arrastra la fila del árbol (hija); con el predeterminado de show-tree manda can-move-row', async (p) => {
  const r = await p.evaluate(() => {
    __oirRds('t5'); __oirRds('t6');
    const t5 = document.getElementById('t5');
    const tb = t5.shadowRoot.querySelector('tbody');
    const hija = [...tb.rows].find(tr => tr.textContent.includes('A2'));
    __drag(hija.cells[1], 'dragstart'); __drag(hija.cells[1], 'dragend');
    const t6 = document.getElementById('t6');
    __drag(__tr('t6', 0).cells[1], 'dragstart'); __drag(__tr('t6', 0).cells[1], 'dragend');
    return [window.__rds.map(x => [x.id, x.codigos]), t5.CanMoveRow, t6.CanMoveRow];
  });
  igual(r, [[['t5', ['A2']]], false, true]);
});

await b.close();
console.log(`\n${ok} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
