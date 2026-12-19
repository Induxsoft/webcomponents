#!/usr/bin/env node
// Pruebas de foco con el teclado de EdiTable (beta.9, TE): salir de la rejilla con Esc y, con tab-exit, con Tab.
// Cada prueba afirma lo que espera (no son fotos). Datos ficticios.
//
//   node tests/foco/run.mjs [--src ruta/induxsoft.controls.editable.js] [--filtro texto] [--verbose]
//
// Código de salida: 0 si todo pasa, 1 si alguna falla, 2 si el arnés falla.
// Las pruebas «igual» fijan lo que ya hacía la tabla sin atributos (deben pasar también con beta.8, salvo Esc):
//   git show 151f66e:src/js/induxsoft.controls.editable.js > /tmp/b8.js; node tests/foco/run.mjs --src /tmp/b8.js
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(AQUI, '../..');
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const SRC = path.resolve(opt('--src', path.join(REPO, 'src/js/induxsoft.controls.editable.js')));
const FILTRO = opt('--filtro', null);
const VERBOSE = argv.includes('--verbose');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'et-foco-'));

// o: { attrs: {..} del host, filas, antes (html antes de la tabla), despues (html después), body (atributos de <body>),
//      cols (html de los edit-th), sinDatos }
function pagina(o = {}) {
  const attrs = Object.assign({ 'shadow-mode': 'open' }, o.attrs ?? {});
  const filas = o.filas ?? 2;
  const datos = [];
  for (let i = 0; i < filas; i++) datos.push({ codigo: 'P' + (i + 1), cantidad: i + 1, precio: 10 * (i + 1), nota: 'n' + (i + 1), grupo: (i % 2 ? 'B' : 'A') });
  const cols = o.cols ?? '<edit-th field="codigo" type="Text">Código</edit-th><edit-th field="cantidad" type="Number">Cantidad</edit-th><edit-th field="precio" type="Number">Precio</edit-th>';
  const a = Object.entries(attrs).map(([k, v]) => `${k}='${String(v).replaceAll("'", '&#39;')}'`).join(' ');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>foco</title>
<style>body{font-family:sans-serif} edit-table{display:block;margin:6px 0}</style>
<script>
window.__doc = []; window.__ev = [];
document.addEventListener('keydown', function (e) { window.__doc.push(e.key); });
</script>
<script src="${pathToFileURL(SRC).href}"></script></head>
<body ${o.body ?? ''}>
${o.antes ?? '<input id="antes" value="ficticio">'}
<edit-table id="t" ${a} data='${o.sinDatos ? '[]' : JSON.stringify(datos)}'><edit-thead><edit-tr>${cols}</edit-tr></edit-thead></edit-table>
${o.despues ?? '<button id="guardar" type="button">Guardar</button> <button id="cancelar" type="button">Cancelar</button>'}
<script>
document.addEventListener('DOMContentLoaded', function () {
  var t = document.getElementById('t');
  ['beforecellfocus', 'entercell', 'rowchanged', 'lostfocus'].forEach(function (n) { t.addEventListener(n, function () { window.__ev.push(n); }); });
});
</script>
</body></html>`;
}

const ESTADO = `(() => { const a = document.activeElement; const t = document.getElementById('t'); const s = t.shadowRoot; const i = s && s.activeElement;
  return { act: a ? (a.id || a.tagName.toLowerCase()) : null, dentro: i ? (i.id || i.className || i.tagName) : null,
           f: t.CurrentRowIndex(), c: t.CurrentColIndex(), edita: !!t.Editing, n: t.TRCount(), tabindex: t.getAttribute('tabindex') }; })()`;

const pruebas = [];
const prueba = (id, desc, fn) => pruebas.push({ id, desc, fn });

class Fallo extends Error { }
function igual(real, esperado, que) {
  const r = JSON.stringify(real), e = JSON.stringify(esperado);
  if (r !== e) throw new Fallo(`${que}: se esperaba ${e} y salió ${r}`);
}

async function abrir(browser, o) {
  const f = path.join(TMP, 'p' + Math.random().toString(36).slice(2) + '.html');
  fs.writeFileSync(f, pagina(o));
  const page = await browser.newPage();
  page._errores = [];
  page.on('pageerror', e => page._errores.push(String(e)));
  await page.goto(pathToFileURL(f).href);
  await page.waitForFunction(() => document.getElementById('t')?._f1Inicializada);
  await page.waitForTimeout(100);
  return page;
}
const est = (p) => p.evaluate(ESTADO);
async function tecla(p, ...ks) { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(40); } return est(p); }
async function celda(p, f, c) { await p.evaluate(([f, c]) => document.getElementById('t').NavTo(f, c), [f, c]); await p.waitForTimeout(40); return est(p); }

// ---------- sin atributos: lo de siempre ----------
prueba('igual-1', 'sin atributo, Tab desde el control anterior salta la tabla (como siempre)', async (b) => {
  const p = await abrir(b, {});
  await p.focus('#antes');
  igual((await tecla(p, 'Tab')).act, 'guardar', 'foco');
  igual((await est(p)).tabindex, null, 'tabindex del host');
});
prueba('igual-2', 'sin atributo, Tab avanza de celda y en la última agrega un renglón (como siempre)', async (b) => {
  const p = await abrir(b, {});
  await celda(p, 1, 1);
  let e = await tecla(p, 'Tab');
  igual([e.f, e.c, e.n], [1, 2, 2], 'Tab');
  e = await tecla(p, 'Tab');
  igual([e.act, e.f, e.c, e.n], ['t', 2, 0, 3], 'Tab en la última celda');
});
prueba('igual-3', 'sin atributo, Mayús+Tab avanza a la derecha (como siempre) y Ctrl+Tab también', async (b) => {
  const p = await abrir(b, {});
  await celda(p, 0, 0);
  let e = await tecla(p, 'Shift+Tab');
  igual([e.f, e.c], [0, 1], 'Mayús+Tab');
  e = await tecla(p, 'Control+Tab');
  igual([e.act, e.f, e.c], ['t', 0, 2], 'Ctrl+Tab');
});
prueba('igual-4', 'sin atributo, Tab en el editor confirma y avanza (como siempre)', async (b) => {
  const p = await abrir(b, {});
  await celda(p, 0, 0);
  await tecla(p, 'F2');
  await p.keyboard.type('X');
  const e = await tecla(p, 'Tab');
  igual([e.f, e.c, e.edita], [0, 1, false], 'Tab en el editor');
  igual(await p.evaluate(() => document.getElementById('t').DataArray[0].codigo), 'P1X', 'valor confirmado');
});

prueba('igual-5', 'sin atributo, Esc en una celda no hace nada ni llega a la página (como siempre)', async (b) => {
  const p = await abrir(b, {});
  await celda(p, 0, 1);
  await p.evaluate(() => { window.__doc = []; });
  const e = await tecla(p, 'Escape', 'Escape');
  igual([e.act, e.dentro, e.f, e.c], ['t', '__table_selector', 0, 1], 'foco');
  igual(await p.evaluate(() => window.__doc), [], 'teclas que llegaron al documento');
});

// ---------- Esc (con tab-exit) ----------
const TE0 = { 'tab-exit': 'true' };
prueba('esc-1', 'Esc en una celda suelta el foco al siguiente control y no llega a la página', async (b) => {
  const p = await abrir(b, { attrs: TE0 });
  await celda(p, 0, 1);
  await p.evaluate(() => { window.__doc = []; });
  const e = await tecla(p, 'Escape');
  igual(e.act, 'guardar', 'foco');
  igual(await p.evaluate(() => window.__doc), [], 'teclas que llegaron al documento');
  igual([e.f, e.c, e.n], [0, 1, 2], 'la celda actual y los renglones no cambian');
});
prueba('esc-2', 'Mayús+Esc suelta el foco al control anterior', async (b) => {
  const p = await abrir(b, { attrs: TE0 });
  await celda(p, 1, 2);
  igual((await tecla(p, 'Shift+Escape')).act, 'antes', 'foco');
});
prueba('esc-3', 'con un editor abierto, Esc lo cancela; el segundo Esc sale', async (b) => {
  const p = await abrir(b, { attrs: TE0 });
  await celda(p, 0, 0);
  await tecla(p, 'F2');
  await p.keyboard.type('Z');
  let e = await tecla(p, 'Escape');
  igual([e.act, e.edita, e.f, e.c], ['t', false, 0, 0], 'primer Esc');
  igual(await p.evaluate(() => document.getElementById('t').DataArray[0].codigo), 'P1', 'valor sin cambiar');
  e = await tecla(p, 'Escape');
  igual(e.act, 'guardar', 'segundo Esc');
});
prueba('esc-4', 'Esc salta controles deshabilitados, ocultos y con tabindex=-1', async (b) => {
  const p = await abrir(b, { attrs: TE0, despues: '<button id="d1" disabled>x</button><span style="display:none"><button id="d2">x</button></span><button id="d3" tabindex="-1">x</button><fieldset disabled><input id="d4"></fieldset><a id="enlace" href="#x">ir</a>' });
  await celda(p, 0, 0);
  igual((await tecla(p, 'Escape')).act, 'enlace', 'foco');
});
prueba('esc-5', 'sin controles después, Esc suelta el foco (al body)', async (b) => {
  const p = await abrir(b, { attrs: TE0, despues: '' });
  await celda(p, 0, 0);
  const e = await tecla(p, 'Escape');
  igual([e.act, e.dentro], ['BODY'.toLowerCase(), null], 'foco');
});
prueba('esc-6', 'Esc en una fila de grupo también sale', async (b) => {
  const p = await abrir(b, { attrs: TE0, filas: 4, cols: '<edit-th field="grupo" type="Text">Grupo</edit-th><edit-th field="codigo" type="Text">Código</edit-th>' });
  await p.evaluate(() => document.getElementById('t').GroupBy(['grupo']));
  await p.waitForTimeout(100);
  const e0 = await celda(p, 0, 0);
  await tecla(p, 'ArrowUp');   // sube a la fila del grupo
  const dentro = (await est(p)).dentro;
  if (dentro !== 'et-group-label') throw new Fallo('no llegó a la fila del grupo: ' + JSON.stringify([e0, await est(p)]));
  const e = await tecla(p, 'Escape');
  igual(e.act, 'guardar', `foco (desde ${dentro})`);
});
prueba('esc-7', 'Esc no lo usa una tabla dentro de otra pantalla que cierra con Esc (el Esc no se propaga)', async (b) => {
  const p = await abrir(b, { attrs: TE0 });
  await p.evaluate(() => { window.__cerrar = 0; document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) window.__cerrar++; }); });
  await celda(p, 0, 0);
  await tecla(p, 'Escape');
  igual(await p.evaluate(() => window.__cerrar), 0, 'cierres desde la tabla');
  await tecla(p, 'Escape');   // ya fuera, en «Guardar»: la página sí lo recibe
  igual(await p.evaluate(() => window.__cerrar), 1, 'cierres desde Guardar');
});

// ---------- tab-exit ----------
const TE = { 'tab-exit': 'true' };
prueba('te-1', 'tab-exit: la tabla es parada de Tab y entra a la primera celda', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await p.focus('#antes');
  const e = await tecla(p, 'Tab');
  igual([e.act, e.dentro, e.f, e.c, e.tabindex], ['t', '__table_selector', 0, 0, '0'], 'entrada');
});
prueba('te-2', 'tab-exit: Tab recorre y en la última celda del último renglón sale sin agregar renglón', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await p.focus('#antes');
  let e = await tecla(p, 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab');
  igual([e.act, e.f, e.c, e.n], ['t', 1, 2, 2], 'última celda');
  e = await tecla(p, 'Tab');
  igual([e.act, e.n], ['guardar', 2], 'sale');
});
prueba('te-3', 'tab-exit: Mayús+Tab va a la izquierda, sube de renglón y en la primera celda sale', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await celda(p, 1, 1);
  let e = await tecla(p, 'Shift+Tab');
  igual([e.f, e.c], [1, 0], 'izquierda');
  e = await tecla(p, 'Shift+Tab');
  igual([e.f, e.c], [0, 2], 'sube');
  e = await tecla(p, 'Shift+Tab', 'Shift+Tab', 'Shift+Tab');
  igual(e.act, 'antes', 'sale');
});
prueba('te-4', 'tab-exit: al volver con Mayús+Tab desde Guardar entra a la celda donde estaba', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await celda(p, 1, 2);
  await tecla(p, 'Tab');
  await p.focus('#guardar');
  const e = await tecla(p, 'Shift+Tab');
  igual([e.act, e.dentro, e.f, e.c], ['t', '__table_selector', 1, 2], 'vuelve');
});
prueba('te-5', 'tab-exit: en el editor, Tab en la última celda confirma y sale; Mayús+Tab confirma y va a la izquierda', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await celda(p, 1, 2);
  await tecla(p, 'F2');
  await p.keyboard.press('Control+A'); await p.keyboard.type('77');
  let e = await tecla(p, 'Tab');
  igual([e.act, e.edita, e.n], ['guardar', false, 2], 'sale');
  igual(String(await p.evaluate(() => document.getElementById('t').DataArray[1].precio)), '77', 'valor confirmado');
  await celda(p, 0, 1);
  await tecla(p, 'F2');
  await p.keyboard.press('Control+A'); await p.keyboard.type('5');
  e = await tecla(p, 'Shift+Tab');
  igual([e.act, e.edita, e.f, e.c], ['t', false, 0, 0], 'izquierda');
  igual(String(await p.evaluate(() => document.getElementById('t').DataArray[0].cantidad)), '5', 'valor confirmado');
});
prueba('te-6', 'tab-exit: Ctrl+Tab y Ctrl+Mayús+Tab salen desde cualquier celda', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await celda(p, 0, 1);
  igual((await tecla(p, 'Control+Tab')).act, 'guardar', 'Ctrl+Tab');
  await celda(p, 1, 1);
  igual((await tecla(p, 'Control+Shift+Tab')).act, 'antes', 'Ctrl+Mayús+Tab');
});
prueba('te-7', 'data-et-tab-exit="true" en <body> activa todas las tablas; tab-exit="false" en una la deja como siempre', async (b) => {
  let p = await abrir(b, { body: 'data-et-tab-exit="true"' });
  await p.focus('#antes');
  igual((await tecla(p, 'Tab')).act, 't', 'activa por el ancestro');
  p = await abrir(b, { body: 'data-et-tab-exit="true"', attrs: { 'tab-exit': 'false' } });
  await p.focus('#antes');
  igual((await tecla(p, 'Tab')).act, 'guardar', 'desactivada en la tabla');
});
prueba('te-8', 'tab-exit: un tabindex propio del host se respeta; TabExit=false quita el tabindex que puso y TabExit=true lo pone', async (b) => {
  let p = await abrir(b, { attrs: { 'tab-exit': 'true', tabindex: '3' } });
  igual((await est(p)).tabindex, '3', 'tabindex propio');
  p = await abrir(b, { attrs: TE });
  await p.evaluate(() => { document.getElementById('t').TabExit = false; });
  igual((await est(p)).tabindex, null, 'TabExit = false');
  await celda(p, 1, 2);
  igual((await tecla(p, 'Tab')).n, 3, 'Tab como siempre');
  p = await abrir(b, {});
  await p.evaluate(() => { document.getElementById('t').TabExit = true; });
  igual((await est(p)).tabindex, '0', 'TabExit = true');
  await p.focus('#antes');
  igual((await tecla(p, 'Tab')).dentro, '__table_selector', 'entra');
});
prueba('te-9', 'tab-exit: un clic en una celda no pasa dos veces por CellFocus', async (b) => {
  const p0 = await abrir(b, {});
  const p1 = await abrir(b, { attrs: TE });
  const clic = async (p) => {
    const bx = await p.locator('edit-table').boundingBox();
    await p.evaluate(() => { window.__ev = []; });
    await p.mouse.click(bx.x + bx.width * 0.5, bx.y + bx.height * 0.6);
    await p.waitForTimeout(80);
    return { ev: await p.evaluate(() => window.__ev), e: await est(p) };
  };
  const a = await clic(p0), c = await clic(p1);
  igual([c.ev, c.e.f, c.e.c], [a.ev, a.e.f, a.e.c], 'eventos y celda con y sin tab-exit');
});
prueba('te-10', 'tab-exit con row-buttons: Mayús+Tab desde la primera celda va a los botones y de ahí sale', async (b) => {
  const p = await abrir(b, { attrs: { 'tab-exit': 'true', 'row-buttons': 'true' } });
  await celda(p, 0, 0);
  let e = await tecla(p, 'Shift+Tab');
  igual([e.act, e.dentro], ['t', 'et-row-btn et-row-del'], 'Quitar renglón');
  e = await tecla(p, 'Shift+Tab', 'Shift+Tab');
  igual(e.act, 'antes', 'sale');
});
prueba('te-11', 'tab-exit con secuencia de captura (tab-order): sale en la última celda de la secuencia', async (b) => {
  const p = await abrir(b, { attrs: TE, cols: '<edit-th field="codigo" type="Text" tab-order="1">Código</edit-th><edit-th field="cantidad" type="Number" tab-order="2">Cantidad</edit-th><edit-th field="precio" type="Number" tab-skip="true">Precio</edit-th>' });
  await celda(p, 1, 0);
  let e = await tecla(p, 'Tab');
  igual([e.f, e.c], [1, 1], 'siguiente de la secuencia');
  e = await tecla(p, 'Tab');
  igual([e.act, e.n], ['guardar', 2], 'sale sin agregar renglón');
  await celda(p, 0, 0);
  igual((await tecla(p, 'Shift+Tab')).act, 'antes', 'sale hacia atrás');
});
prueba('te-12', 'tab-exit: en un memo, Ctrl+Tab sigue confirmando y avanzando de celda', async (b) => {
  const p = await abrir(b, { attrs: TE, cols: '<edit-th field="nota" type="Memo">Nota</edit-th><edit-th field="codigo" type="Text">Código</edit-th>' });
  await celda(p, 0, 0);
  await tecla(p, 'F2');
  const e = await tecla(p, 'Control+Tab');
  igual([e.act, e.f, e.c, e.edita], ['t', 0, 1, false], 'Ctrl+Tab en el memo');
});
prueba('te-13', 'tab-exit: tabla vacía, Tab entra al host y el siguiente Tab sigue de largo', async (b) => {
  const p = await abrir(b, { attrs: Object.assign({}, TE), sinDatos: true });
  await p.focus('#antes');
  let e = await tecla(p, 'Tab');
  e = await tecla(p, 'Tab');
  if (e.act !== 'guardar' && e.dentro == null) throw new Fallo('el foco se quedó atorado: ' + JSON.stringify(e));
});
prueba('esc-8', 'dentro de un <dialog> modal, Esc va al siguiente control del diálogo y no a uno de fuera', async (b) => {
  const p = await abrir(b, { attrs: TE, antes: '<input id="antes"><dialog id="dlg"><input id="d-antes">', despues: '<button id="d-ok">Aceptar</button></dialog><button id="guardar">Guardar</button>' });
  await p.evaluate(() => document.getElementById('dlg').showModal());
  await celda(p, 0, 0);
  igual((await tecla(p, 'Escape')).act, 'd-ok', 'foco');
});
prueba('te-15', 'tab-exit: un focus() desde código no entra a la primera celda (NavTo decide, como antes)', async (b) => {
  const p = await abrir(b, { attrs: TE });
  await p.evaluate(() => { window.__ev = []; const t = document.getElementById('t'); t.focus(); t.NavTo(1, 2); });
  await p.waitForTimeout(80);
  const e = await est(p);
  igual([e.f, e.c], [1, 2], 'celda');
  igual(await p.evaluate(() => window.__ev.filter(x => x === 'entercell').length), 1, 'entercell');
});
prueba('te-14', 'FocusOut(dir) saca el foco desde código (también sin tab-exit)', async (b) => {
  const p = await abrir(b, {});
  await celda(p, 0, 0);
  await p.evaluate(() => document.getElementById('t').FocusOut(-1));
  igual((await est(p)).act, 'antes', 'FocusOut(-1)');
});

// ---------- arnés ----------
const browser = await chromium.launch();
let fallas = 0, corridas = 0;
try {
  for (const t of pruebas) {
    if (FILTRO && !t.id.includes(FILTRO)) continue;
    corridas++;
    let p0;
    try {
      await t.fn(browser);
      for (const ctx of browser.contexts()) for (const pg of ctx.pages()) { if (pg._errores?.length) throw new Fallo('errores JS: ' + pg._errores.join(' | ')); }
      console.log(`ok     ${t.id}  ${t.desc}`);
    } catch (e) {
      fallas++;
      console.log(`FALLA  ${t.id}  ${t.desc}\n       ${e instanceof Fallo ? e.message : (e.stack ?? e)}`);
    } finally {
      for (const ctx of browser.contexts()) for (const pg of ctx.pages()) await pg.close();
    }
  }
} catch (e) { console.error(e); await browser.close(); process.exit(2); }
await browser.close();
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${corridas - fallas}/${corridas} pasan · ${path.relative(REPO, SRC) || SRC}`);
process.exit(fallas ? 1 : 0);
