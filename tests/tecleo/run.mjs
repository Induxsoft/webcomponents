#!/usr/bin/env node
// Pruebas de tecleo sin pausa y de signo de EdiTable (beta.10 y beta.11). Cada prueba afirma lo que espera (no son fotos). Datos ficticios.
//
//   node tests/tecleo/run.mjs [--src ruta/induxsoft.controls.editable.js] [--filtro texto]
//
// «rafaga» manda todas las teclas en la misma tarea, así que llegan antes de que se abra el editor: es el peor caso y siempre
// falla igual. Las pruebas «par-*» comparan la ráfaga con las mismas teclas reales, una por una: deben dejar la tabla igual.
// Las «igual-*» fijan lo que ya hacía con una sola celda y deben pasar también con beta.9.
// Código de salida: 0 si todo pasa, 1 si alguna falla, 2 si el arnés falla.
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
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'et-tecleo-'));

const COLS = '<edit-th field="a" type="Number">A</edit-th><edit-th field="b" type="Number">B</edit-th><edit-th field="s" type="NoEditable">Solo lectura</edit-th><edit-th field="c" type="Number">C</edit-th><edit-th field="n" type="Text">Nota</edit-th>';
// o: { attrs, filas, cols, script }
function pagina(o = {}) {
  const attrs = Object.assign({ 'shadow-mode': 'open' }, o.attrs ?? {});
  const datos = [];
  for (let i = 0; i < (o.filas ?? 3); i++) datos.push({ a: 100 + i, b: 200 + i, s: 'x' + i, c: 300 + i, n: 'n' + i, g: 'G' + (i % 2) });
  const a = Object.entries(attrs).map(([k, v]) => `${k}='${v}'`).join(' ');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>tecleo</title>
<style>edit-table{display:block}</style><script src="${pathToFileURL(SRC).href}"></script></head><body>
<input id="antes"><edit-table id="t" ${a} data='${JSON.stringify(datos)}'><edit-thead><edit-tr>${o.cols ?? COLS}</edit-tr></edit-thead></edit-table><input id="otro">
<script>window.__doc = []; document.addEventListener('keydown', function (e) { window.__doc.push((e.ctrlKey ? 'Ctrl+' : '') + e.key); });
document.addEventListener('DOMContentLoaded', function () { var t = document.getElementById('t'); ${o.script ?? ''} });</script></body></html>`;
}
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
  await page.waitForTimeout(80);
  return page;
}
const celda = async (p, f, c) => { await p.evaluate(([f, c]) => { const t = document.getElementById('t'); t.focus(); t.NavTo(f, c); }, [f, c]); await p.waitForTimeout(30); };
const estado = (p) => p.evaluate(() => {
  const t = document.getElementById('t'), i = t.EdiTable.GetInput(), a = document.activeElement;
  return { datos: t.DataArray.map(r => [r.a, r.b, r.s, r.c, r.n].map(v => v == null ? '' : String(v)).join('|')), celda: a === t ? t.CurrentRowIndex() + ',' + t.CurrentColIndex() : (a.id || a.tagName), edita: !!t.Editing, editor: i ? i.value : null };
});
const partes = (ks) => ks.map(k => { const m = /^((?:Shift\+|Control\+)*)(.+)$/.exec(k); return { key: m[2] === 'Space' ? ' ' : m[2], shiftKey: m[1].includes('Shift'), ctrlKey: m[1].includes('Control') }; });
async function rafaga(p, ...ks) {
  await p.evaluate((l) => {
    for (const k of l) {
      let el = document.activeElement; while (el.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      el.dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true, cancelable: true, composed: true }));
    }
  }, partes(ks));
  await p.waitForTimeout(150);
  return (await p.evaluate(() => !!document.getElementById('t'))) ? estado(p) : null;
}
async function despacio(p, ...ks) { for (const k of ks) { await p.keyboard.press(k); await p.waitForTimeout(25); } await p.waitForTimeout(60); return estado(p); }

// ---------- una sola celda: lo de siempre ----------
prueba('igual-1', 'varios caracteres y Enter en una celda (lector de códigos)', async (b) => {
  const p = await abrir(b); await celda(p, 0, 0);
  const e = await rafaga(p, '1', '2', '3', 'Enter');
  igual([e.datos[0], e.celda, e.edita], ['123|200|x0|300|n0', '0,1', false], 'una celda');
});
prueba('igual-2', 'caracteres sin Enter: el editor queda abierto; Esc cancela', async (b) => {
  const p = await abrir(b); await celda(p, 0, 4);
  let e = await rafaga(p, 'A', 'b', '1'); igual([e.editor, e.edita], ['Ab1', true], 'editor');
  e = await despacio(p, 'Escape'); igual([e.datos[0], e.edita], ['100|200|x0|300|n0', false], 'Esc');
  await celda(p, 1, 4); e = await rafaga(p, 'Z', 'Escape'); igual([e.datos[1], e.edita], ['101|201|x1|301|n1', false], 'Esc en la ráfaga');
});
prueba('igual-3', 'sin shortcut-propagation, Ctrl+letra en una celda marcada no llega a la página', async (b) => {
  const p = await abrir(b); await celda(p, 0, 0); await p.keyboard.press('Control+k'); await p.waitForTimeout(40);
  igual((await p.evaluate(() => window.__doc)).filter(k => k === 'Ctrl+k'), [], 'documento');
});

// ---------- ráfaga = las mismas teclas despacio ----------
const SEC = {
  enter: [['7', 'Enter', '9', 'Enter', '1', '2', 'Tab', '5', 'Enter']],
  tab: [['7', 'Tab', '9', 'Tab', '3', 'Tab', '4', 'Tab', 'z', 'Tab']],
  flechas: [['7', 'ArrowDown', '8', 'ArrowDown', '9', 'ArrowUp', 'ArrowUp', '6', 'ArrowDown'], ['ArrowRight', '5', 'ArrowDown', 'ArrowLeft', '4', 'Enter']],
  shift: [['7', 'Enter', '8', 'Shift+Enter', '9', 'Enter']],
  lectura: [['7', 'Enter', '9', 'Enter', 'x', 'y', 'Tab', '3', 'Enter']],
  signo: [['-', '5', 'Enter', '.', '5', 'Enter', 'ArrowRight', '-', '.', '2', '5', 'Enter']],
  texto: [['1', 'Tab', '2', 'Tab', 'Tab', '3', 'Tab', 'h', 'Space', 'j', 'Backspace', 'Enter']],
  abierta: [['7', 'Enter', '9']],
  // beta.11: Enter, F2 y Supr también tardan en abrir la celda
  abre: [['Enter', 'Tab', '9', 'Enter'], ['F2', 'Tab', '9', 'Enter'], ['F2', '7', 'Enter', 'F2', 'Tab', '4', 'Enter'], ['Delete', '4', 'Tab', 'Delete', '5', 'Enter'], ['F2', 'Escape', 'ArrowDown', 'F2', 'ArrowDown', '6', 'Enter']],
};
const MODOS = {
  current: {}, 'next-cell': { 'enter-mode': 'next-cell', 'skip-readonly': 'true' }, 'next-row': { 'enter-mode': 'next-row' }, down: { 'enter-mode': 'down' },
  virtual: { 'virtual-rows': 'true', 'max-height': '200px' }, 'tab-exit': { 'tab-exit': 'true', 'enter-mode': 'next-cell' }, 'auto-confirm': { 'auto-confirm': 'true', 'skip-readonly': 'true' },
};
for (const [m, attrs] of Object.entries(MODOS)) for (const [s, listas] of Object.entries(SEC)) {
  prueba(`par-${m}-${s}`, `ráfaga igual que despacio (${m}): ${listas.map(l => l.join(' ')).join(' / ')}`, async (b) => {
    for (const l of listas) {
      const o = { attrs, filas: m === 'virtual' ? 200 : 3 }, p = await abrir(b, o), q = await abrir(b, o);
      await celda(p, 0, 0); await celda(q, 0, 0);
      const r = await rafaga(p, ...l), d = await despacio(q, ...l);
      igual(r, d, l.join(' ')); await p.close(); await q.close();
    }
  });
}
prueba('varias-1', 'dos celdas: «7 Enter 9 Enter» captura las dos', async (b) => {
  const p = await abrir(b); await celda(p, 0, 0);
  const e = await rafaga(p, '7', 'Enter', '9', 'Enter'); igual([e.datos[0], e.celda], ['7|9|x0|300|n0', '0,2'], 'renglón');
});
prueba('varias-2', 'teclas reales sin pausa, 80 vueltas', async (b) => {
  const p = await abrir(b, { attrs: MODOS['next-cell'] });
  for (let i = 0; i < 80; i++) {
    await celda(p, 0, 0); const x = i % 9 + 1, y = (i * 4) % 9 + 1;
    for (const k of [String(x), 'Enter', '-', String(y), 'Enter', '3', 'ArrowDown', '4', 'Enter']) await p.keyboard.press(k);
    await p.waitForTimeout(40); const e = await estado(p);
    igual([e.datos[0], e.datos[1]], [`${x}|-${y}|x0|3|n0`, '101|201|x1|4|n1'], 'vuelta ' + i);
  }
});
prueba('varias-3', 'última fila con renglones automáticos: la ráfaga sigue en el renglón nuevo', async (b) => {
  const o = { attrs: MODOS['next-cell'], filas: 1 }, l = ['7', 'Enter', '8', 'Enter', '9', 'Enter', 'q', 'Enter', '5', 'Enter', '6', 'Enter'];
  const p = await abrir(b, o), q = await abrir(b, o); await celda(p, 0, 0); await celda(q, 0, 0);
  const r = await rafaga(p, ...l); igual(r, await despacio(q, ...l), 'renglón nuevo'); igual(r.datos[1], '5|6|||', 'segundo renglón');
});
prueba('varias-4', 'si la página redibuja en FieldUpdated, no se pierde nada', async (b) => {
  const p = await abrir(b, { attrs: MODOS['next-cell'], script: "t.addEventListener('fieldupdated', function (e) { t.UpdateRow(e.row); });" }); await celda(p, 0, 0);
  igual((await rafaga(p, '7', 'Enter', '9', 'Enter', '4', 'Enter')).datos[0], '7|9|x0|4|n0', 'renglón');
});
prueba('lectura-1', 'solo columnas que no se editan: termina y no abre nada', async (b) => {
  const p = await abrir(b, { cols: '<edit-th field="s" type="NoEditable">S</edit-th><edit-th field="n" type="NoEditable">N</edit-th>' }); await celda(p, 0, 0);
  const e = await rafaga(p, 'x', 'Tab', 'y', 'ArrowDown', 'z', 'Tab', 'w', 'w'); igual([e.edita, e.datos.length], [false, 3], 'estado');
  igual(await p.evaluate(() => document.getElementById('t')._f8Pend), null, 'sin teclas pendientes');
});
prueba('invalido-1', 'un número inválido no se confirma: lo que sigue se escribe en la misma celda', async (b) => {
  const p = await abrir(b), q = await abrir(b); await celda(p, 0, 0); await celda(q, 0, 0); const l = ['-', 'Enter', '8', 'Enter', '9', 'Enter'];
  const r = await rafaga(p, ...l); igual(r, await despacio(q, ...l), 'inválido'); igual(r.datos[0], '-8|9|x0|300|n0', 'renglón');
});

// ---------- el foco sale a la mitad ----------
for (const [id, cuando] of [['al confirmar', 'd.showModal();'], ['en una promesa', 'Promise.resolve().then(function () { d.showModal(); });']]) {
  prueba('foco-' + (cuando[0] === 'd' ? 1 : 2), `un diálogo que se abre ${id} detiene la ráfaga`, async (b) => {
    const p = await abrir(b, { script: `var d = document.createElement('dialog'); d.innerHTML = '<input id="enDialogo">'; document.body.appendChild(d); t.addEventListener('fieldupdated', function () { if (!d.open) ${cuando.startsWith('d') ? cuando : '{' + cuando + '}'} });` });
    await celda(p, 0, 0); const e = await rafaga(p, '7', 'Enter', '9', 'Enter', '5', 'Enter');
    igual([e.datos[0], await p.evaluate(() => document.getElementById('enDialogo').value), await p.evaluate(() => document.getElementById('t')._f8Pend)], ['7|200|x0|300|n0', '', null], 'después del diálogo');
  });
}
prueba('foco-3', 'otro control toma el foco: las teclas restantes se descartan', async (b) => {
  const p = await abrir(b, { script: "t.addEventListener('fieldupdated', function () { setTimeout(function () { document.getElementById('otro').focus(); }, 0); });" });
  await celda(p, 0, 0); const e = await rafaga(p, '7', 'Enter', '9', 'Enter'); igual([e.datos[0], e.celda], ['7|200|x0|300|n0', 'otro'], 'estado');
});
prueba('foco-4', 'la tabla se quita de la página: sin errores ni teclas pendientes', async (b) => {
  const p = await abrir(b, { script: "window.__t = t; t.addEventListener('fieldupdated', function () { setTimeout(function () { t.remove(); }, 0); });" });
  await celda(p, 0, 0); await rafaga(p, '7', 'Enter', '9', 'Enter');
  igual(await p.evaluate(() => [window.__t.DataArray[0].a, window.__t.DataArray[0].b, window.__t._f8Pend]), ['7', 200, null], 'datos');
});
prueba('foco-5', 'un buscador (inputkey) toma el foco: lo demás se descarta', async (b) => {
  const p = await abrir(b, { cols: '<edit-th field="n" type="Text">N</edit-th><edit-th field="b" type="Number">B</edit-th>', script: "t.Columns[0].inputkey = { searchText: function (x) { window.__busca = x; setTimeout(function () { document.getElementById('otro').focus(); }, 0); } };" });
  await celda(p, 0, 0); const e = await rafaga(p, 'a', 'b', 'Enter', '9', 'Enter');
  igual([await p.evaluate(() => window.__busca), e.celda, e.datos[0]], ['ab', 'otro', '100|200|x0|300|n0'], 'buscador');
});

// ---------- atajos de la página ----------
prueba('atajo-1', 'con shortcut-propagation, Ctrl+letra llega a la página; Ctrl+C no', async (b) => {
  const p = await abrir(b, { attrs: { 'shortcut-propagation': 'true' } }); await celda(p, 0, 0);
  await p.keyboard.press('Control+k'); await p.keyboard.press('Control+c'); await p.waitForTimeout(40);
  igual((await p.evaluate(() => window.__doc)).filter(k => /^Ctrl.[a-z]$/.test(k)), ['Ctrl+k'], 'documento');
});
prueba('atajo-2', 'Ctrl+letra dentro de una ráfaga llega cuando ya se capturó lo anterior', async (b) => {
  const p = await abrir(b, { attrs: { 'shortcut-propagation': 'true' }, script: "document.addEventListener('keydown', function (e) { if (e.ctrlKey && e.key === 'k') window.__visto = [t.DataArray[0].a, t.DataArray[0].b].join(); });" });
  await celda(p, 0, 0); await rafaga(p, '7', 'Enter', '9', 'Enter', 'Control+k'); igual(await p.evaluate(() => window.__visto), '7,9', 'datos al llegar');
});

prueba('atajo-3', 'un atajo que la página atiende en document (captura) espera a que se capture lo anterior y llega una vez', async (b) => {
  const p = await abrir(b, { script: "window.__visto = []; document.addEventListener('keydown', function (e) { if (e.ctrlKey && /^(k|Enter)$/.test(e.key)) { e.stopPropagation(); window.__visto.push(e.key + ':' + [t.DataArray[0].a, t.DataArray[0].b, (t.EdiTable.GetInput() || {}).value].join()); } }, true);" });
  for (const teclea of [rafaga, async (p, ...ks) => { for (const k of ks) await p.keyboard.press(k); await p.waitForTimeout(100); }]) for (const k of ['k', 'Enter']) {
    await celda(p, 0, 0); await p.evaluate(() => { const r = document.getElementById('t').DataArray[0]; r.a = r.b = 0; window.__visto = []; });
    await teclea(p, '7', 'Enter', '9', 'Enter', 'ArrowRight', '4', 'Control+' + k);
    igual(await p.evaluate(() => window.__visto), [k + ':7,9,4'], 'atajo'); await p.keyboard.press('Escape');
  }
});
prueba('foco-6', 'la página vuelve a dibujar la tabla mientras se abre la celda: sin errores', async (b) => {
  const p = await abrir(b); await celda(p, 0, 0);
  await p.evaluate(() => { const t = document.getElementById('t'); t.shadowRoot.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true, cancelable: true, composed: true })); t._printRows(); });
  await p.waitForTimeout(60); igual((await estado(p)).datos[0], '100|200|x0|300|n0', 'datos');
});

// ---------- Select (beta.11): abrir y salir sin pausa ----------
const SEL = { cols: '<edit-th field="n" type="Text">Nota</edit-th><edit-th field="t" type="Select" keyfield="k">Tipo</edit-th><edit-th field="c" type="Number">C</edit-th><edit-th field="d" type="Select" keyfield="kd">Otro</edit-th>',
  script: "var o = { 1: 'Uno', 2: 'Dos', 3: 'Tres', 4: 'Trece' }; t.Columns[1].options = o; t.Columns[3].options = o; t.DataArray.forEach(function (r) { r.k = '1'; r.t = 'Uno'; r.kd = '2'; r.d = 'Dos'; }); t._printRows();" };
const elegidos = (p) => p.evaluate(() => { const t = document.getElementById('t'), a = document.activeElement; return { filas: t.DataArray.map(r => [r.n, r.k, r.t, r.c, r.kd, r.d].join('|')), celda: a === t ? t.CurrentRowIndex() + ',' + t.CurrentColIndex() : (a.id || a.tagName), edita: !!t.Editing, editor: (t.EdiTable.GetInput() || {}).value ?? null }; });
const SECSEL = { 'enter-tab': ['Enter', 'Tab'], 'f2-tab': ['F2', 'Tab'], supr: ['Delete', 'Tab'], esc: ['Enter', 'Escape'], abierta: ['F2'], flecha: ['F2', 'ArrowDown', 'Tab', '5', 'Tab', 'F2', 'ArrowUp', 'Tab'],
  fin: ['F2', 'End', 'Tab', 'Shift+Tab', 'ArrowLeft', 'ArrowLeft', 'F2', 'Home', 'Tab'], letra: ['F2', 't', 'Tab'], letras: ['F2', 't', 'r', 'e', 'c', 'Tab'], seguidas: ['F2', 'ArrowDown', 'Tab', 'F2', 'Tab', 'F2', 'ArrowDown', 'Enter'], 'desde-texto': ['ArrowLeft', 'x', 'Tab', 'Enter', 'Tab', '8', 'Enter'] };
for (const [m, attrs] of Object.entries(MODOS)) for (const [s, l] of Object.entries(SECSEL)) {
  prueba(`select-${m}-${s}`, `Select, ráfaga y teclas reales sin pausa igual que despacio (${m}): ${l.join(' ')}`, async (b) => {
    const sale = [];
    for (const teclea of [despacio, rafaga, async (p, ...ks) => { for (const k of ks) await p.keyboard.press(k); await p.waitForTimeout(150); }]) {
      const p = await abrir(b, { ...SEL, attrs }); await celda(p, 0, 1); await teclea(p, ...l); sale.push(await elegidos(p));
      if (p._errores.length) throw new Fallo('errores JS: ' + p._errores.join(' | ')); await p.close();
    }
    igual(sale[1], sale[0], 'ráfaga'); if (s !== 'letras') igual(sale[2], sale[0], 'teclas reales');   // la búsqueda por varias letras del navegador empieza de cero si la primera llegó antes de abrir
  });
}
prueba('select-foco', 'Enter y Tab en la misma tarea: el foco se queda en la tabla, en la celda siguiente, y el dato no cambia', async (b) => {
  const p = await abrir(b, SEL); await celda(p, 0, 1); await rafaga(p, 'Enter', 'Tab');
  igual(await elegidos(p), { filas: ['n0|1|Uno|300|2|Dos', 'n1|1|Uno|301|2|Dos', 'n2|1|Uno|302|2|Dos'], celda: '0,2', edita: false, editor: null }, 'estado');
});

// ---------- signo ----------
const REINSERTA = "t.addEventListener('inputcreated', function (e) { var i = e.input, x = String(e.text || ''); if (!i || i.type !== 'number' || !/^(-|\\.|-\\.)$/.test(x)) return; MICRO(function () { if (i.isConnected && i.value === '') { i.focus(); document.execCommand('insertText', false, x); } }); });";
for (const [id, script] of [['', ''], [', con una página que ya lo reinserta (queueMicrotask)', REINSERTA.replace('MICRO', 'queueMicrotask')], [', con una página que ya lo reinserta (Promise)', REINSERTA.replace('MICRO', 'Promise.resolve().then')]]) {
  for (const [ks, v] of [[['-', '5'], '-5'], [['.', '5'], '0.5'], [['-', '.', '5'], '-0.5'], [['5', '.', '5'], '5.5']]) {
    prueba(`signo-${ks.join('')}${script ? (id.includes('queue') ? '-q' : '-p') : ''}`, `«${ks.join('')}» en un Number${id}`, async (b) => {
      for (const teclea of [despacio, rafaga]) {
        const p = await abrir(b, { script }); await celda(p, 0, 0);
        const e = await teclea(p, ...ks, 'Enter'); igual([Number(e.datos[0].split('|')[0]), e.edita], [Number(v), false], teclea.name); await p.close();
      }
    });
  }
}
prueba('signo-texto', 'en una columna Text no cambia nada', async (b) => {
  const p = await abrir(b); await celda(p, 0, 4); const e = await despacio(p, '-', 'a', 'Enter'); igual(e.datos[0], '100|200|x0|300|-a', 'texto');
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
