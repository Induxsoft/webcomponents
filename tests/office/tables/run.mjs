// Pruebas de la parte 40-tables de InduxsoftOffice (contrato §13) con Playwright.
//   NODE_PATH=$(npm root -g) node tests/office/tables/run.mjs [--capturas] [--filtro texto] [--verbose]
// Abre tests/office/tables/index.html (file://), con el shadow de edit-table forzado a 'open' solo para poder
// inspeccionarlo (igual que el banco de tests/). Sale con 1 si alguna prueba falla.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const aqui = path.dirname(new URL(import.meta.url).pathname);
const raiz = path.resolve(aqui, '../../..');
const args = process.argv.slice(2);
const filtro = args.includes('--filtro') ? args[args.indexOf('--filtro') + 1] : '';
const verbose = args.includes('--verbose');
const conCapturas = args.includes('--capturas');
const url = (q = '') => 'file://' + path.join(aqui, 'index.html') + (q ? '?' + q : '');

const b = await chromium.launch();
let ok = 0, mal = 0;
const fallas = [];

async function abrir(q = 'theme=claro', vp = { width: 1366, height: 768 }) {
  const ctx = await b.newContext({ viewport: vp, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'], locale: 'es-MX', timezoneId: 'America/Mexico_City' });
  const p = await ctx.newPage();
  p.__errores = [];
  p.on('console', (m) => { if (m.type() === 'error') p.__errores.push(m.text()); if (verbose) console.log('   [consola]', m.type(), m.text()); });
  p.on('pageerror', (e) => p.__errores.push('pageerror: ' + e.message));
  await p.addInitScript(() => {
    const o = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (i) { return o.call(this, Object.assign({}, i, { mode: 'open' })); };
    try { localStorage.clear(); } catch (e) { }
  });
  await p.goto(url(q));
  await p.waitForSelector('html[data-listo]', { state: 'attached' });
  await p.waitForTimeout(150);
  return p;
}
const celda = (p, tabla, fila, col) => p.locator(`#${tabla} >> tbody tr:nth-child(${fila}) td:not(.et-sel-col) >> nth=${col}`);
const casilla = (p, tabla, fila) => p.locator(`#${tabla} >> tbody tr:nth-child(${fila}) td.et-sel-col input`);
const resumen = (p) => p.evaluate(() => document.getElementById('st-suma').textContent);
const ev = (p, f, a) => p.evaluate(f, a);

async function prueba(nombre, fn) {
  if (filtro && !nombre.includes(filtro)) return;
  let p;
  try {
    p = await abrir();
    await fn(p);
    if (p.__errores.length) throw new Error('errores de consola: ' + p.__errores.join(' | '));
    ok++; console.log('  ok   ' + nombre);
  } catch (e) {
    mal++; fallas.push(nombre); console.log('  MAL  ' + nombre + '\n       ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n       '));
  } finally { if (p) await p.context().close(); }
}
function igual(a, e, msg) { if (JSON.stringify(a) !== JSON.stringify(e)) throw new Error((msg || 'distinto') + ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(e)); }
function si(c, msg) { if (!c) throw new Error(msg || 'falso'); }

console.log('40-tables');

await prueba('tabla activa al enfocar, tablechange y contextos', async (p) => {
  igual(await ev(p, () => [app.tables.active, app.context.get('table.active')]), [null, false], 'al inicio');
  await celda(p, 'facturas', 2, 1).click();
  igual(await ev(p, () => [app.tables.active && app.tables.active.id, app.context.get('table.active'), window.__log.slice()]), ['facturas', true, ['tablechange:facturas']]);
  await celda(p, 'productos', 1, 1).click();   // auto = true: cualquier edit-table cuenta
  igual(await ev(p, () => app.tables.active.id), 'productos', 'auto');
  await p.click('#fuera');                       // la última que tuvo el foco sigue activa
  igual(await ev(p, () => app.tables.active.id), 'productos', 'foco fuera');
  igual(await ev(p, () => app.commands.run('table.copy').then(() => 1)), 1);
  igual(await ev(p, () => app.tables.list().map((t) => t.id)), ['facturas', 'productos'], 'list');
  await ev(p, () => app.tables.unregister('productos'));
  igual(await ev(p, () => [app.tables.active, app.context.get('table.active')]), [null, false], 'unregister');
  await celda(p, 'productos', 2, 1).click();
  igual(await ev(p, () => app.tables.active), null, 'excluida');
  igual(await ev(p, () => { app.tables.auto = false; return app.tables.list().map((t) => t.id); }), ['facturas'], 'auto=false');
  // ctx.table de los comandos
  await celda(p, 'facturas', 1, 1).click();
  igual(await ev(p, () => new Promise((r) => { app.commands.register('x.ctx', { run: (a, c) => r(c.table && c.table.id) }); app.commands.run('x.ctx'); })), 'facturas', 'ctx.table');
});

await prueba('table.selection con SelectionChanged (sin quitar el manejador de la app)', async (p) => {
  await ev(p, () => { window.__selApp = 0; document.getElementById('facturas').addEventListener('selectionchanged', () => { window.__selApp++; }); });
  await celda(p, 'facturas', 1, 1).click();
  igual(await ev(p, () => app.context.get('table.selection')), false);
  await casilla(p, 'facturas', 3).click();
  await p.waitForTimeout(50);
  igual(await ev(p, () => [app.context.get('table.selection'), window.__selApp]), [true, 1]);
  await ev(p, () => document.getElementById('facturas').ClearSelection());   // por código también avisa
  await p.waitForTimeout(50);
  igual(await ev(p, () => [app.context.get('table.selection'), window.__selApp]), [false, 2]);
});

await prueba('comandos deshabilitados sin tabla activa y según la tabla', async (p) => {
  const ids = await ev(p, () => app.commands.list().filter((x) => x.startsWith('table.')));
  const esperados = ['table.copy', 'table.copyWithHeaders', 'table.paste', 'table.selectAll', 'table.clearSelection', 'table.find', 'table.filter.clear',
    'table.sortAsc', 'table.sortDesc', 'table.groupBy', 'table.ungroup', 'table.columns', 'table.layout.reset', 'table.rowAdd', 'table.rowDelete',
    'table.export.csv', 'table.export.xlsx', 'table.print'];
  esperados.forEach((x) => si(ids.includes(x), 'falta ' + x));
  igual(await ev(p, (l) => l.filter((x) => app.commands.state(x).enabled), ids), [], 'sin tabla');
  await celda(p, 'productos', 1, 1).click();   // solo lectura
  const ro = await ev(p, () => ['table.paste', 'table.rowAdd', 'table.rowDelete', 'table.cut', 'table.copy', 'table.export.csv', 'table.sortAsc'].map((x) => app.commands.state(x).enabled));
  igual(ro, [false, false, false, false, true, true, true], 'solo lectura');
  await celda(p, 'facturas', 1, 1).click();
  const ed = await ev(p, () => ['table.paste', 'table.rowAdd', 'table.rowDelete', 'table.cut', 'table.selectAll', 'table.export.xlsx'].map((x) => app.commands.state(x).enabled));
  igual(ed, [true, true, true, true, true, true], 'editable');
  igual(await ev(p, () => app.commands.meta('table.copy').shortcut), 'Ctrl+C', 'atajo visible en meta');
});

await prueba('table.copy y Ctrl+C → portapapeles (TSV con encabezados)', async (p) => {
  await celda(p, 'facturas', 1, 1).click();
  await casilla(p, 'facturas', 1).click();
  await casilla(p, 'facturas', 2).click();
  await ev(p, () => app.commands.run('table.copy'));
  const t = await ev(p, () => navigator.clipboard.readText());
  igual(t.split('\r\n')[0], 'Folio\tCliente\tFecha\tEstado\tEnviada\tCantidad\tImporte', 'encabezados');
  igual(t.split('\r\n').length, 3);
  si(t.includes('F-1002\tPapelería Centro'), t);
  await ev(p, () => document.getElementById('facturas').ClearSelection());
  await celda(p, 'facturas', 3, 1).click();
  await p.keyboard.press('Control+c');
  igual(await ev(p, () => navigator.clipboard.readText()), 'Ferretería El Clavo', 'Ctrl+C celda activa');
  await ev(p, () => app.commands.run('table.copyWithHeaders'));
  igual(await ev(p, () => navigator.clipboard.readText()), 'Cliente\r\nFerretería El Clavo', 'con encabezados');
});

await prueba('table.paste con texto y Ctrl+V (tipos, readonly, eventos, filas nuevas)', async (p) => {
  await ev(p, () => { window.__fu = []; window.__bu = 0; const f = document.getElementById('facturas');
    f.addEventListener('fieldupdated', (e) => window.__fu.push(e.field + '=' + e.value));
    f.addEventListener('beforeupdatecell', (e) => { window.__bu++; if (e.paste && e.text === 'NO') e.cancel = true; }); });
  await celda(p, 'facturas', 1, 1).click();   // Cliente de la fila 0
  const r = await ev(p, () => app.commands.run('table.paste', { text: 'Cliente pegado\t05/12/2026\tvencida\tsí\t7\t$1,234.50\r\n' }));
  igual(r, { rows: 1, cells: 6, skipped: 0, added: 0 }, 'resultado');
  const d0 = await ev(p, () => { const o = document.getElementById('facturas').DataArray[0]; return [o.cliente, o.fecha, o.estado, o.estado_id, o.enviada, o.cantidad, o.importe]; });
  igual(d0, ['Cliente pegado', '2026-12-05', 'Vencida', 'V', 'Sí', '7', '1234.50'], 'valores');
  si((await ev(p, () => window.__fu)).includes('importe=1234.50'), 'FieldUpdated');
  si(await ev(p, () => window.__bu) >= 6, 'BeforeUpdateCell');
  si((await celda(p, 'facturas', 1, 6).textContent()).includes('$1,234.50'), 'celda formateada');
  // Folio es readonly: se salta; texto inválido en Number se salta; BeforeUpdateCell puede cancelar.
  const r2 = await ev(p, () => app.commands.run('table.paste', { text: 'X-1\tNO\t\t\t\tabc', at: { row: 1, col: 0 } }));
  igual(r2.cells, 3, 'readonly/inválido/cancelado: ' + JSON.stringify(r2));
  igual(await ev(p, () => document.getElementById('facturas').DataArray[1].folio), 'F-1002');
  igual(await ev(p, () => document.getElementById('facturas').DataArray[1].cliente), 'Papelería Centro', 'cancelado por BeforeUpdateCell');
  // Ctrl+V con el portapapeles real (evento paste): agrega filas al final (AutoAddRow)
  await ev(p, () => navigator.clipboard.writeText('Nuevo A\t01/12/2026\nNuevo B\t02/12/2026\nNuevo C\t03/12/2026'));
  await celda(p, 'facturas', 12, 1).click();
  await p.keyboard.press('Control+v');
  await p.waitForTimeout(100);
  const fin = await ev(p, () => { const f = document.getElementById('facturas'); return [f.DataArray.length, f.DataArray[11].cliente, f.DataArray[13] && f.DataArray[13].cliente, f.DataArray[13] && f.DataArray[13].fecha]; });
  igual(fin, [14, 'Nuevo A', 'Nuevo C', '2026-12-03'], 'Ctrl+V con filas nuevas');
  // Encabezados en la primera línea: ubican las columnas
  const r3 = await ev(p, () => document.getElementById('facturas').pasteText('Importe\tCliente\n99\tPor encabezado', { at: { row: 2, col: 'fecha' } }));
  igual([r3.cells, await ev(p, () => [document.getElementById('facturas').DataArray[2].cliente, document.getElementById('facturas').DataArray[2].importe])], [2, ['Por encabezado', '99']], 'por encabezados');
  // BeforePaste cancelable y con texto cambiado
  await ev(p, () => document.getElementById('facturas').addEventListener('beforepaste', (e) => { if (e.text === 'cancelar') e.cancel = true; if (e.text === 'cambiar') e.text = 'Cambiado'; }));
  igual(await ev(p, () => document.getElementById('facturas').pasteText('cancelar', { at: { row: 3, col: 1 } })), null, 'BeforePaste cancel');
  await ev(p, () => document.getElementById('facturas').pasteText('cambiar', { at: { row: 3, col: 1 } }));
  igual(await ev(p, () => document.getElementById('facturas').DataArray[3].cliente), 'Cambiado', 'BeforePaste text');
  // Un valor con varias filas seleccionadas llena la columna
  await ev(p, () => document.getElementById('facturas').SelectRows([4, 5, 6]));
  await celda(p, 'facturas', 5, 5).click();
  await ev(p, () => app.commands.run('table.paste', { text: '42' }));
  igual(await ev(p, () => [4, 5, 6, 7].map((i) => document.getElementById('facturas').DataArray[i].cantidad)), ['42', '42', '42', 3], 'llenar selección');
  igual(await ev(p, () => [EditTable.features.includes('paste'), EditTable.version]), [true, '2.0.0-beta.6']);
});

await prueba('Ctrl+V en solo lectura no hace nada; paste sin texto en el arg lee el portapapeles', async (p) => {
  await ev(p, () => navigator.clipboard.writeText('ZZZ'));
  await celda(p, 'productos', 1, 1).click();
  await p.keyboard.press('Control+v');
  igual(await ev(p, () => document.getElementById('productos').DataArray[0].descripcion), 'Producto de prueba 1');
  await celda(p, 'facturas', 2, 1).click();
  await ev(p, () => app.commands.run('table.paste'));
  igual(await ev(p, () => document.getElementById('facturas').DataArray[1].cliente), 'ZZZ', 'readText');
});

await prueba('table.cut deja la celda vacía y copia', async (p) => {
  await celda(p, 'facturas', 2, 1).click();
  await p.keyboard.press('Control+x');
  // table.cut es asíncrono (escribe el portapapeles y luego vacía la celda): se espera a que termine.
  await p.waitForFunction(() => document.getElementById('facturas').DataArray[1].cliente === '', null, { timeout: 2000 }).catch(() => {});
  igual(await ev(p, () => [navigator.clipboard.readText(), document.getElementById('facturas').DataArray[1].cliente]).then(async (x) => [await ev(p, () => navigator.clipboard.readText()), x[1]]), ['Papelería Centro', '']);
});

await prueba('Ctrl+A (selectAll) solo con foco en la tabla; clearSelection', async (p) => {
  await celda(p, 'facturas', 1, 1).click();
  await p.keyboard.press('Control+a');
  igual(await ev(p, () => document.getElementById('facturas').getSelectedRows().length), 12);
  igual(await ev(p, () => app.context.get('table.selection')), true);
  await ev(p, () => app.commands.run('table.clearSelection'));
  igual(await ev(p, () => document.getElementById('facturas').getSelectedRows().length), 0);
  await p.fill('#fuera', 'hola');
  await p.focus('#fuera');
  await p.keyboard.press('Control+a');
  igual(await ev(p, () => [document.getElementById('facturas').getSelectedRows().length, document.getElementById('fuera').selectionEnd]), [0, 4], 'fuera de la tabla');
  // Editando una celda, Ctrl+A es del editor
  await celda(p, 'facturas', 2, 1).dblclick();
  await p.waitForTimeout(50);
  igual(await ev(p, () => document.getElementById('facturas').Editing), true, 'editando');
  await p.keyboard.press('Control+a');
  igual(await ev(p, () => document.getElementById('facturas').getSelectedRows().length), 0, 'editando: no selecciona filas');
});

await prueba('Ctrl+F (find) abre la barra de búsqueda; Esc la cierra', async (p) => {
  await celda(p, 'facturas', 1, 1).click();
  await p.keyboard.press('Control+f');
  await p.waitForTimeout(50);
  igual(await ev(p, () => { const f = document.getElementById('facturas'); const a = f.shadowRoot.activeElement; return [f.SearchBar, a && a.className]; }), [true, 'et-search-input']);
  await p.keyboard.type('Ceiba');
  await p.waitForTimeout(400);
  si(await ev(p, () => document.getElementById('facturas').getFilteredIndices().length) < 12, 'filtra al buscar');
  await p.keyboard.press('Escape');   // borra
  await p.keyboard.press('Escape');   // cierra
  await p.waitForTimeout(50);
  igual(await ev(p, () => document.getElementById('facturas').SearchBar), false, 'cerrada');
  await p.focus('#fuera');
  igual(await ev(p, () => app.commands.run('table.find', 'Lupita').then(() => document.getElementById('facturas').getFilteredIndices().length)), 1, 'find con texto');
});

await prueba('menú contextual: filtrar por este valor, quitar filtro, «N de M filas»', async (p) => {
  await celda(p, 'facturas', 2, 3).click({ button: 'right' });   // Estado = Vencida
  await p.waitForSelector('.ox-menu');
  const etiquetas = await p.locator('.ox-menu .ox-menu-label').allTextContents();
  ['Cortar', 'Copiar', 'Pegar', 'Copiar con encabezados', 'Ordenar', 'Filtrar por este valor', 'Quitar filtro', 'Agrupar por esta columna', 'Columnas…', 'Exportar']
    .forEach((x) => si(etiquetas.includes(x), 'falta ' + x + ' en ' + etiquetas.join('|')));
  igual(await ev(p, () => document.getElementById('facturas').CurrentRowIndex()), 1, 'el clic derecho mueve la celda activa');
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'Filtrar por este valor' }).click();
  igual(await ev(p, () => document.getElementById('facturas').getFilteredIndices().length), 4);
  await p.waitForTimeout(50);
  si((await resumen(p)).includes('4 de 12 filas'), 'resumen: ' + await resumen(p));
  // Ordenar ▸ submenú
  await celda(p, 'facturas', 2, 6).click({ button: 'right' });
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'Ordenar' }).first().hover();
  await p.waitForSelector('text=Ordenar de mayor a menor');
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'Ordenar de mayor a menor' }).click();
  const imp = await ev(p, () => { const f = document.getElementById('facturas'); return f.getFilteredIndices().map((i) => f.DataArray[i].importe); });
  igual(imp, imp.slice().sort((a, b) => b - a), 'orden desc en filtro');
  await ev(p, () => app.commands.run('table.filter.clear'));
  igual(await ev(p, () => document.getElementById('facturas').getFilteredIndices().length), 12);
  // Sobre el editor abierto: menú nativo (no el de la biblioteca)
  await celda(p, 'facturas', 3, 1).dblclick();
  await p.waitForTimeout(50);
  await p.locator('#facturas >> #__table_input').click({ button: 'right' });
  igual(await p.locator('.ox-menu').count(), 0, 'editando');
});

await prueba('menú contextual: opts.contextMenu false, lista y función', async (p) => {
  await ev(p, () => app.tables.register('productos', { contextMenu: false }));
  await celda(p, 'productos', 1, 1).click({ button: 'right' });
  igual(await p.locator('.ox-menu').count(), 0, 'false');
  await p.keyboard.press('Escape');
  await ev(p, () => app.tables.register('productos', { contextMenu: [{ id: 'uno', label: 'Solo uno', run: () => { window.__uno = 1; } }] }));
  await celda(p, 'productos', 1, 1).click({ button: 'right' });
  igual(await p.locator('.ox-menu .ox-menu-label').allTextContents(), ['Solo uno'], 'lista');
  await p.locator('.ox-menu .ox-menu-item').click();
  igual(await ev(p, () => window.__uno), 1);
  await ev(p, () => app.tables.register('productos', { contextMenu: (c) => [{ label: 'Valor ' + c.value }, '-'].concat(c.defaultItems.slice(1, 2)) }));
  await celda(p, 'productos', 2, 2).click({ button: 'right' });
  igual(await p.locator('.ox-menu .ox-menu-label').allTextContents(), ['Valor Limpieza', 'Copiar'], 'función');
});

await prueba('ordenar, agrupar, desagrupar, panel de agrupar', async (p) => {
  await celda(p, 'facturas', 1, 6).click();
  await ev(p, () => app.commands.run('table.sortDesc'));
  const imp = await ev(p, () => document.getElementById('facturas').DataArray.map((o) => o.importe));
  igual(imp, imp.slice().sort((a, b) => b - a), 'desc por la columna activa');
  igual(await ev(p, () => [app.commands.state('table.sortDesc').checked, app.commands.state('table.sortAsc', 'importe').checked]), [true, false]);
  await ev(p, () => app.commands.run('table.sortAsc', 'cliente'));
  const cl = await ev(p, () => document.getElementById('facturas').DataArray.map((o) => o.cliente));
  igual(cl, cl.slice().sort((a, b) => a.toUpperCase() > b.toUpperCase() ? 1 : -1), 'asc por arg');
  await ev(p, () => app.commands.run('table.groupBy', 'estado'));
  igual(await ev(p, () => [document.getElementById('facturas').getGroups(), app.commands.state('table.ungroup').enabled, app.commands.state('table.groupBy', 'estado').checked]), [['estado'], true, true]);
  await ev(p, () => app.commands.run('table.ungroup'));
  igual(await ev(p, () => document.getElementById('facturas').getGroups()), []);
  await ev(p, () => app.commands.run('table.groupBy'));
  igual(await ev(p, () => [document.getElementById('facturas').GroupPanel, !!document.getElementById('facturas').shadowRoot.querySelector('.et-group-panel')]), [true, true], 'panel');
});

await prueba('columnas (menú de la biblioteca y selector nativo) y restablecer diseño', async (p) => {
  await celda(p, 'facturas', 1, 1).click();
  await ev(p, () => app.commands.run('table.columns'));
  await p.waitForSelector('.ox-menu');
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'Fecha' }).click();
  igual(await ev(p, () => document.getElementById('facturas').IsColumnVisible('fecha')), false, 'oculta');
  igual(await ev(p, () => app.commands.state('table.layout.reset').enabled), true);
  await ev(p, () => app.commands.run('table.layout.reset'));
  igual(await ev(p, () => document.getElementById('facturas').IsColumnVisible('fecha')), true, 'restablecido');
  await celda(p, 'productos', 1, 1).click();
  await ev(p, () => app.commands.run('table.columns'));
  igual(await ev(p, () => !!document.getElementById('productos').shadowRoot.querySelector('.et-chooser.et-open')), true, 'selector nativo');
});

await prueba('filas: Ctrl+Insert, Ctrl+Supr con confirmación; solo con foco en la tabla', async (p) => {
  await celda(p, 'facturas', 3, 1).click();
  await p.keyboard.press('Control+Insert');
  igual(await ev(p, () => document.getElementById('facturas').DataArray.length), 13, 'insertada');
  // La confirmación es el diálogo propio del shell (app.confirm, asíncrono), ya no window.confirm.
  const dlg = '.ox-dialog-msg';
  const pregunta = async () => { await p.waitForSelector(dlg, { timeout: 2000 }); return p.locator(dlg + ' .ox-msg-text').innerText(); };
  await p.keyboard.press('Control+Delete');
  const q1 = await pregunta();
  await p.keyboard.press('Enter');   // el foco está en «Eliminar»
  await p.waitForSelector(dlg, { state: 'detached', timeout: 2000 });
  await p.waitForTimeout(50);
  igual([q1, await ev(p, () => document.getElementById('facturas').DataArray.length)], ['¿Eliminar la fila?', 12], 'eliminada');
  si(await ev(p, () => { const t = document.getElementById('facturas'); return !!t._shadow.activeElement; }), 'el foco vuelve a la tabla');
  await ev(p, () => document.getElementById('facturas').SelectRows([0, 1, 2]));
  const corre = ev(p, () => app.commands.run('table.rowDelete'));
  const q2 = await pregunta();
  await p.locator(dlg + ' button', { hasText: 'Eliminar' }).click();
  await corre;
  igual([q2, await ev(p, () => document.getElementById('facturas').DataArray.length)], ['¿Eliminar 3 filas?', 9], 'varias');
  // Cancelar (Esc) no elimina (otra celda: un segundo clic en la celda activa empezaría a editarla)
  await celda(p, 'facturas', 2, 2).click();
  await p.keyboard.press('Control+Delete');
  await pregunta();
  await p.keyboard.press('Escape');
  await p.waitForSelector(dlg, { state: 'detached', timeout: 2000 });
  igual(await ev(p, () => document.getElementById('facturas').DataArray.length), 9, 'cancelada');
  // Si la app reemplaza app.confirm, se usa ese
  await ev(p, () => { app.confirm = (m) => { window.__conf = m; return Promise.resolve(false); }; });
  await celda(p, 'facturas', 1, 1).click();
  await p.keyboard.press('Control+Delete');
  await p.waitForTimeout(50);
  igual(await ev(p, () => [window.__conf, document.getElementById('facturas').DataArray.length]), ['¿Eliminar la fila?', 9], 'app.confirm');
  await p.focus('#fuera');
  await p.keyboard.press('Control+Insert');
  igual(await ev(p, () => document.getElementById('facturas').DataArray.length), 9, 'fuera de la tabla no inserta');
});

await prueba('exportar CSV y XLSX (descarga con exportName) e imprimir', async (p) => {
  await celda(p, 'facturas', 1, 1).click();
  let [dl] = await Promise.all([p.waitForEvent('download'), ev(p, () => app.commands.run('table.export.csv'))]);
  igual(dl.suggestedFilename(), 'facturas-prueba.csv');
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  si(csv.includes('Folio,Cliente') && csv.includes('F-1012'), csv.slice(0, 80));
  [dl] = await Promise.all([p.waitForEvent('download'), ev(p, () => app.commands.run('table.export.xlsx'))]);
  igual(dl.suggestedFilename(), 'facturas-prueba.xlsx');
  igual(fs.readFileSync(await dl.path()).subarray(0, 2).toString(), 'PK', 'zip');
  await celda(p, 'productos', 1, 1).click();
  [dl] = await Promise.all([p.waitForEvent('download'), ev(p, () => app.commands.run('table.export.csv'))]);
  igual(dl.suggestedFilename(), 'productos.csv', 'sin exportName: id');
  await celda(p, 'facturas', 1, 1).click();
  const html = await ev(p, () => app.commands.run('table.print'));
  si(html.includes('<h1>Facturas</h1>') && html.includes('F-1001') && html.includes('<tfoot>') && html.includes('$21,065.10'), 'html de impresión');
  igual(await ev(p, () => document.querySelectorAll('iframe.ox-table-print').length), 1, 'iframe');
});

await prueba('table-summary: selección, celda activa, filtro y elegir cifras', async (p) => {
  igual(await resumen(p), '', 'vacío sin tabla');
  await celda(p, 'facturas', 1, 1).click();
  igual(await resumen(p), '', 'celda no numérica');
  await celda(p, 'facturas', 4, 6).click();
  await p.waitForTimeout(30);
  igual(await resumen(p), 'Promedio: 1,412.05·Recuento: 1·Suma: 1,412.05', 'celda activa');
  await casilla(p, 'facturas', 1).click();
  await casilla(p, 'facturas', 2).click();
  await p.waitForTimeout(30);
  igual(await resumen(p), 'Promedio: 1,068.68·Recuento: 2·Suma: 2,137.35', 'selección');
  await p.locator('#st-suma').click({ button: 'right' });
  await p.waitForSelector('.ox-menu');
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'Máximo' }).click();
  await p.waitForTimeout(30);
  igual(await resumen(p), 'Promedio: 1,068.68·Recuento: 2·Máximo: 1,137.35·Suma: 2,137.35', 'con Máximo');
  igual(await ev(p, () => JSON.parse(localStorage.getItem('prueba.tablas.ox.tableSummary'))), ['avg', 'count', 'max', 'sum'], 'recordado');
  // Productos: sin opts.summary → todas las numéricas visibles (existencia y precio)
  await celda(p, 'productos', 2, 4).click();
  await p.waitForTimeout(30);
  igual(await resumen(p), 'Promedio: 18.50·Recuento: 1·Máximo: 18.50·Suma: 18.50');
  await ev(p, () => app.commands.run('table.find', 'Abarrotes'));
  await p.waitForTimeout(30);
  si((await resumen(p)).startsWith('4 de 10 filas'), await resumen(p));
});

// ---------- banco y galería ----------
await prueba('galería examples/office sin errores de consola (claro/oscuro, normal/táctil, 1366 y 1920)', async () => {
  for (const [q, w, h] of [['theme=claro', 1366, 768], ['theme=oscuro', 1366, 768], ['theme=claro&density=tactil', 1920, 1080], ['theme=oscuro&density=tactil', 1920, 1080]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const g = await ctx.newPage();
    const errs = [];
    g.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    g.on('pageerror', (e) => errs.push(e.message));
    await g.goto('file://' + path.join(raiz, 'examples/office/index.html') + '?' + q);
    await g.waitForTimeout(600);
    await g.locator('edit-table').first().click({ position: { x: 200, y: 60 } }).catch(() => {});
    await g.waitForTimeout(100);
    const act = await g.evaluate(() => window.app && window.app.tables && window.app.tables.active && window.app.tables.active.id);
    await ctx.close();
    if (errs.length) throw new Error(q + ': ' + errs.join(' | '));
    if (!act) throw new Error(q + ': sin tabla activa en la galería');
  }
});

if (conCapturas) {
  const dir = path.join(aqui, 'capturas');
  fs.mkdirSync(dir, { recursive: true });
  for (const [nombre, q, vp] of [['claro', 'theme=claro', { width: 1366, height: 768 }], ['oscuro', 'theme=oscuro', { width: 1366, height: 768 }],
    ['tactil-claro', 'theme=claro&density=tactil', { width: 1366, height: 768 }], ['tactil-oscuro', 'theme=oscuro&density=tactil', { width: 1366, height: 768 }]]) {
    const p = await abrir(q, vp);
    await casilla(p, 'facturas', 6).click();
    await casilla(p, 'facturas', 7).click();
    await celda(p, 'facturas', 4, 6).click();
    await p.locator('body').hover({ position: { x: 5, y: 5 } });
    await p.waitForTimeout(100);
    await p.screenshot({ path: path.join(dir, nombre + '.png') });
    await celda(p, 'facturas', 2, 3).click({ button: 'right' });
    await p.waitForSelector('.ox-menu', { timeout: 3000 }).catch(() => console.log('  sin menú:', p.__errores.join(' | ')));
    await p.locator('.ox-menu .ox-menu-item', { hasText: 'Exportar' }).hover();
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(dir, nombre + '-menu.png') });
    await p.context().close();
  }
  console.log('  capturas en ' + path.relative(raiz, dir));
}

await b.close();
console.log(`\n${ok} bien, ${mal} mal` + (fallas.length ? '\nFallaron: ' + fallas.join('; ') : ''));
process.exitCode = mal ? 1 : 0;
