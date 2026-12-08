// Pruebas de la cinta de InduxsoftOffice (parte 20-ribbon) sobre la galería examples/office/index.html.
// Uso: NODE_PATH=$(npm root -g) node tests/office/ribbon/prueba-cinta.mjs
// Escribe capturas en tests/office/ribbon/capturas/ y termina con código 1 si alguna prueba falla.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const aqui = path.dirname(new URL(import.meta.url).pathname);
const raiz = path.resolve(aqui, '../../..');
const capturas = path.join(aqui, 'capturas');
fs.mkdirSync(capturas, { recursive: true });
const url = (q) => 'file://' + path.join(raiz, 'examples/office/index.html') + (q ? '?' + q : '');

let fallas = 0, total = 0;
function ok(cond, nombre, extra) {
  total++;
  if (cond) console.log('  ✔ ' + nombre);
  else { fallas++; console.log('  ✘ ' + nombre + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); }
}

const b = await chromium.launch();
async function abrir(w, h, q, nombre) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.errores = [];
  // Ignora lo que no viene de la cinta (otras partes todavía no están: backstage, paneles, estado, tablas).
  p.on('console', (m) => { if (m.type() === 'error') p.errores.push(m.text()); });
  p.on('pageerror', (e) => p.errores.push('pageerror: ' + e.message));
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto(url(q));
  await p.waitForFunction(() => document.documentElement.dataset.galeriaLista === '1' && window.app && window.app.ribbon);
  await p.waitForTimeout(250);
  await p.evaluate(() => { window.__hechos = []; app.on('commanddone', (e) => window.__hechos.push({ id: e.id, arg: e.arg })); app.on('command', (e) => (window.__src = window.__src || []).push(e.source)); });
  p.nombre = nombre;
  return p;
}
const hechos = (p) => p.evaluate(() => window.__hechos.map((x) => x.id));
const limpiar = (p) => p.evaluate(() => { window.__hechos = []; window.__src = []; });

// ---------------------------------------------------------------- 1. dibujo y comandos
console.log('1. Controles, comandos y estado');
{
  const p = await abrir(1366, 768, 'theme=claro', 'base');
  // Todos los controles de la definición tienen elemento.
  const faltan = await p.evaluate(() => {
    const out = [], tipos = {};
    const ids = (c) => c.id || (c.command ? c.command + (c.arg !== undefined ? ':' + (typeof c.arg === 'object' ? JSON.stringify(c.arg) : c.arg) : '') : null);
    const walk = (list) => list.forEach((c) => {
      tipos[c.type || 'button'] = (tipos[c.type || 'button'] || 0) + 1;
      if (c.controls) walk(c.controls);
      const id = ids(c);
      if (id && c.type !== 'stack' && !app.ribbon.get(id)) out.push(id);
    });
    const r = app.def.ribbon;
    [...r.tabs, ...r.contextual.flatMap((s) => s.tabs)].forEach((t) => t.groups.forEach((g) => walk(g.controls)));
    return { out, tipos };
  });
  ok(faltan.out.length === 0, 'todos los controles con id tienen elemento', faltan.out);
  const tiposEsperados = ['button', 'toggle', 'split', 'menu', 'gallery', 'combo', 'select', 'spin', 'checkbox', 'color', 'separator', 'stack'];
  ok(tiposEsperados.every((t) => faltan.tipos[t]), 'la galería usa los tipos ' + tiposEsperados.join(', '), faltan.tipos);
  const dom = await p.evaluate(() => {
    const q = (s) => document.querySelectorAll(s).length;
    app.ribbon.activate('datos');
    return { split: q('.ox-rb-split:not(.ox-rb-color)'), gallery: q('.ox-rb-gallery'), combo: q('.ox-rb-combo .ox-rb-field input[role=combobox]'), select: q('select.ox-rb-select'),
      spin: q('input[role=spinbutton]'), check: q('[role=checkbox].ox-rb-check'), color: q('.ox-rb-color'), menu: q('.ox-rb-menu'), toggle: q('button[aria-pressed]'),
      sep: q('.ox-rb-sep'), row: q('.ox-rb-row'), launcher: q('.ox-rgroup-launcher'), tabs: q('[role=tab]'), tablist: q('[role=tablist]'), tabpanel: q('[role=tabpanel]'), toolbar: q('[role=toolbar]'), group: q('.ox-rgroup[role=group]') };
  });
  ok(Object.values(dom).every((n) => n > 0), 'se dibujan split, galería, combo, select, spin, casilla, color, menú, toggle, separador, fila, iniciador y roles ARIA', dom);

  await p.evaluate(() => app.ribbon.activate('datos'));
  await limpiar(p);
  await p.click('[data-ox-id="demo.actualizar"]');
  await p.waitForTimeout(50);
  ok((await hechos(p)).includes('demo.actualizar'), 'clic ejecuta el comando');
  ok((await p.evaluate(() => window.__src)).includes('ribbon'), 'ctx.source = ribbon');
  const ctl = await p.evaluate(() => new Promise((res) => { const off = app.on('command', () => {}); app.commands.register('prueba.ctx', { run: (a, ctx) => res({ src: ctx.source, id: ctx.control && ctx.control.id, el: !!(ctx.control && ctx.control.el) }) }); app.ribbon.setTabs({ tabs: [...app.def.ribbon.tabs, { id: 'p', label: 'Prueba', groups: [{ id: 'pg', label: 'P', controls: [{ id: 'pb', command: 'prueba.ctx', label: 'Prueba', icon: 'check' }] }] }], contextual: app.def.ribbon.contextual }); app.ribbon.activate('p'); setTimeout(() => app.ribbon.get('pb').click(), 50); }));
  ok(ctl.src === 'ribbon' && ctl.id === 'pb' && ctl.el, 'ctx.control lleva id y elemento', ctl);
  await p.evaluate(() => { app.ribbon.setTabs(app.def.ribbon); app.ribbon.activate('inicio'); });
  await p.waitForTimeout(80);

  // toggle
  const antes = await p.getAttribute('[data-ox-id="demo.bold"]', 'aria-pressed');
  await p.click('[data-ox-id="demo.bold"]');
  await p.waitForTimeout(50);
  const despues = await p.getAttribute('[data-ox-id="demo.bold"]', 'aria-pressed');
  ok(antes === 'false' && despues === 'true', 'toggle cambia aria-pressed', [antes, despues]);
  // Atajo de control (Ctrl+N = Negrita) ejecuta
  await limpiar(p);
  await p.locator('body').click({ position: { x: 600, y: 500 } });
  await p.keyboard.press('Control+KeyN');
  await p.waitForTimeout(50);
  ok((await hechos(p)).includes('demo.bold') && (await p.getAttribute('[data-ox-id="demo.bold"]', 'aria-pressed')) === 'false', 'atajo de control Ctrl+N ejecuta Negrita');
  ok((await p.evaluate(() => window.__src)).includes('shortcut'), 'ctx.source = shortcut para el atajo');
  // enabled false
  // (Con la parte 40-tables, table.copy ya está registrado: se quita un comando de la demo para probar el caso.)
  await p.evaluate(() => app.commands.unregister('demo.importar'));
  await p.waitForTimeout(30);
  ok(await p.isDisabled('[data-ox-id="demo.importar"]'), 'control con comando sin registrar sale deshabilitado');
  ok(await p.isDisabled('[data-ox-id="qat-file.save"]'), 'Guardar (enabled=false) deshabilitado en acceso rápido');
  await p.evaluate(() => app.context.set('document.dirty', true));
  await p.waitForTimeout(30);
  ok(!(await p.isDisabled('[data-ox-id="qat-file.save"]')), 'estado dinámico: Guardar se habilita al cambiar el contexto');
  await p.evaluate(() => app.commands.register('demo.actualizar', { label: 'Actualizar', run: () => {}, enabled: () => false }));
  await p.evaluate(() => app.ribbon.activate('datos'));
  await p.waitForTimeout(30);
  ok(await p.isDisabled('[data-ox-id="demo.actualizar"]'), 'enabled:false del comando deshabilita el control');
  // QAT
  await limpiar(p);
  await p.click('[data-ox-id="qat-ox.density"]');
  await p.waitForTimeout(50);
  ok((await hechos(p)).includes('ox.density') && (await p.evaluate(() => window.__src)).includes('qat'), 'acceso rápido ejecuta con source qat');
  await p.click('[data-ox-id="qat-ox.density"]');
  // galería
  await p.evaluate(() => app.ribbon.activate('inicio'));
  await p.waitForTimeout(80);
  await limpiar(p);
  await p.click('[data-ox-id="galeria-estilos:titulo1"]');
  await p.waitForTimeout(50);
  ok(await p.evaluate(() => window.__hechos.some((x) => x.id === 'demo.estilo' && x.arg === 'titulo1')), 'galería ejecuta con el arg del elemento');
  ok(await p.evaluate(() => document.querySelector('[data-ox-id="galeria-estilos:titulo1"]').classList.contains('is-checked')), 'galería marca el elegido');
  await p.click('.ox-gal-more');
  ok(await p.locator('.ox-gal-pop .ox-gal-item').count() === 6, 'botón Más abre la galería completa');
  await p.keyboard.press('Escape');
  // menú y split usan openMenu
  await p.click('[data-ox-id="table.paste"] .ox-rb-split-arrow');
  ok(await p.locator('.ox-menu .ox-menu-item').count() >= 3, 'split abre su menú');
  await p.keyboard.press('Escape');
  // combo
  await limpiar(p);
  await p.fill('[data-ox-id="fuente-nombre"] input', 'Aptos');
  await p.press('[data-ox-id="fuente-nombre"] input', 'Enter');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => window.__hechos.some((x) => x.id === 'demo.fuenteNombre' && x.arg === 'Aptos')), 'combo ejecuta con el texto al dar Intro');
  // color
  await limpiar(p);
  await p.click('[data-ox-id="demo.color"] .ox-rb-split-arrow');
  ok(await p.locator('.ox-palette .ox-swatch').count() >= 70, 'paleta de color tipo Office');
  await p.click('.ox-palette .ox-swatch[data-color="#0070c0"]');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => window.__hechos.some((x) => x.id === 'demo.color' && x.arg === '#0070c0')), 'color ejecuta con #rrggbb');
  // spin
  await p.evaluate(() => app.ribbon.activate('datos'));
  await limpiar(p);
  await p.click('[data-ox-id="demo.ejercicio"] .ox-rb-spinbtn[aria-label=Aumentar]');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => window.__hechos.some((x) => x.id === 'demo.ejercicio' && x.arg === 2027)), 'spin aumenta y ejecuta con número');
  // casilla
  await p.click('[data-ox-id="demo.cancelados"]');
  await p.waitForTimeout(30);
  ok((await p.getAttribute('[data-ox-id="demo.cancelados"]', 'aria-checked')) === 'true', 'casilla refleja checked');
  // select
  await limpiar(p);
  await p.selectOption('[data-ox-id="demo.mes"] select', '3');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => window.__hechos.some((x) => x.id === 'demo.mes' && x.arg === '3')), 'select ejecuta con el valor');
  // tooltip enriquecido
  await p.evaluate(() => app.ribbon.activate('insertar'));
  await p.waitForTimeout(50);
  await p.hover('[data-ox-id="demo.nuevaFactura"]');
  await p.waitForTimeout(700);
  const tip = await p.evaluate(() => { const t = document.querySelector('.ox-tooltip'); return t && !t.hidden ? t.textContent : null; });
  ok(tip && tip.includes('Nueva factura') && tip.includes('Ctrl+Shift+F') && tip.includes('comprobante de ingreso'), 'descripción enriquecida con título, atajo y texto', tip);
  await p.screenshot({ path: path.join(capturas, 'tooltip.png'), clip: { x: 0, y: 0, width: 700, height: 300 } });
  await p.mouse.move(700, 600);

  // tabchange y activate
  const ev = await p.evaluate(() => new Promise((res) => { const off = app.on('tabchange', (e) => { off(); res(e.detail); }); app.ribbon.activate('vista'); }));
  ok(ev.tab === 'vista' && ev.previous === 'insertar' && (await p.evaluate(() => app.ribbon.active)) === 'vista', 'activate + evento tabchange', ev);
  // update
  await p.evaluate(() => app.ribbon.update('demo.pantalla', { label: 'Pantalla entera' }));
  await p.waitForTimeout(50);
  ok((await p.textContent('[data-ox-id="demo.pantalla"]')).includes('Pantalla entera'), 'ribbon.update cambia la etiqueta');
  // quickAccess.set
  await p.evaluate(() => app.quickAccess.set(['file.print', 'edit.undo']));
  await p.waitForTimeout(30);
  ok(await p.locator('.ox-qat .ox-qat-btn:not(.ox-qat-custom)').count() === 2, 'quickAccess.set reemplaza la barra');
  // QAT debajo de la cinta (recordado)
  await p.click('[data-ox-id="qat-customize"]');
  await p.click('.ox-menu [data-ox-id="qat-below"]');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => !!document.querySelector('.ox-qat-below .ox-qat') && JSON.parse(localStorage.getItem('induxsoft.galeria-office.ox.qat')).below === true), 'acceso rápido debajo de la cinta y recordado');
  await p.click('[data-ox-id="qat-customize"]');
  await p.click('.ox-menu [data-ox-id="qat-show-file.print"]');
  await p.waitForTimeout(30);
  ok(await p.isHidden('[data-ox-id="qat-file.print"]'), 'ocultar botón del acceso rápido');
  ok(p.errores.length === 0, 'sin errores de consola', p.errores);
  await p.close();
}

// ---------------------------------------------------------------- 2. contextuales
console.log('2. Pestañas contextuales');
{
  const p = await abrir(1366, 768, 'theme=claro', 'ctx');
  ok(await p.isHidden('[data-ox-id="ctxset-factura"]'), 'contextual oculta sin contexto');
  await p.evaluate(() => app.context.set('demo.comprobante', true));
  await p.waitForTimeout(50);
  ok(await p.isVisible('[data-ox-id="ctxset-factura"]') && (await p.textContent('[data-ox-id="ctxset-factura"]')).includes('Comprobante'), 'contextual aparece con demo.comprobante');
  ok((await p.evaluate(() => app.ribbon.active)) === 'inicio', 'no roba la pestaña activa');
  await p.screenshot({ path: path.join(capturas, 'contextual-1366.png'), clip: { x: 0, y: 0, width: 1366, height: 190 } });
  await p.click('[data-ox-id="tab-comprobante"]');
  await p.waitForTimeout(50);
  ok((await p.evaluate(() => app.ribbon.active)) === 'comprobante', 'se puede activar');
  await p.screenshot({ path: path.join(capturas, 'contextual-activa-1366.png'), clip: { x: 0, y: 0, width: 1366, height: 190 } });
  await p.evaluate(() => app.context.set('demo.comprobante', false));
  await p.waitForTimeout(50);
  ok((await p.evaluate(() => app.ribbon.active)) === 'inicio', 'al desaparecer la activa vuelve a la primera');
  ok(p.errores.length === 0, 'sin errores de consola', p.errores);
  await p.close();
}

// ---------------------------------------------------------------- 3. KeyTips y teclado
console.log('3. KeyTips y teclado');
{
  const p = await abrir(1366, 768, 'theme=claro', 'kt');
  const kt = () => p.evaluate(() => [...document.querySelectorAll('.ox-keytip')].filter((g) => !g.hidden).map((g) => g.dataset.key));
  await p.evaluate(() => { window.__kt = []; app.on('keytips', (e) => window.__kt.push(e.detail.open)); });
  await p.locator('body').click({ position: { x: 600, y: 500 } });
  await p.keyboard.press('Alt');
  await p.waitForTimeout(50);
  let g = await kt();
  ok(g.includes('F') && g.includes('O') && g.includes('B') && g.includes('A') && g.includes('1'), 'Alt suelto muestra globos (Archivo, pestañas, acceso rápido)', g);
  ok((await p.evaluate(() => window.__kt)).join() === 'true', 'evento keytips {open:true}');
  await p.screenshot({ path: path.join(capturas, 'keytips-raiz.png'), clip: { x: 0, y: 0, width: 1366, height: 190 } });
  await p.keyboard.press('KeyA');
  await p.waitForTimeout(50);
  g = await kt();
  ok((await p.evaluate(() => app.ribbon.active)) === 'datos' && g.includes('D'), 'tecla de pestaña la activa y muestra los de sus controles', g);
  await p.screenshot({ path: path.join(capturas, 'keytips-datos.png'), clip: { x: 0, y: 0, width: 1366, height: 190 } });
  await limpiar(p);
  await p.keyboard.press('KeyD');
  await p.waitForTimeout(50);
  ok((await hechos(p)).includes('demo.descargar') && (await p.evaluate(() => window.__src)).includes('keytip'), 'tecla de control ejecuta (source keytip)');
  ok((await kt()).length === 0, 'globos ocultos al ejecutar');
  // Esc sube un nivel
  await p.keyboard.press('Alt');
  await p.keyboard.press('KeyO');
  await p.waitForTimeout(30);
  await p.screenshot({ path: path.join(capturas, 'keytips-inicio.png'), clip: { x: 0, y: 0, width: 1366, height: 190 } });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(30);
  g = await kt();
  ok(g.includes('O') && g.includes('F'), 'Esc vuelve al nivel de pestañas', g);
  await p.keyboard.press('Escape');
  ok((await kt()).length === 0, 'Esc cierra');
  // secuencia de dos letras (FC = Color de fuente) abre la paleta
  await p.keyboard.press('Alt');
  await p.keyboard.press('KeyO');
  await p.keyboard.press('KeyF');
  ok((await kt()).every((k) => k.startsWith('F')), 'la primera letra filtra los globos', await kt());
  await p.keyboard.press('KeyC');
  await p.waitForTimeout(80);
  ok(await p.locator('.ox-palette').count() === 1, 'keytip de 2 letras (FC) abre la paleta de color');
  await p.keyboard.press('Escape');
  // menú abierto con KeyTip: sus elementos llevan letra
  await p.evaluate(() => { app.commands.run('ox.keytips'); return new Promise((r) => setTimeout(r, 30)); });
  await p.keyboard.press('KeyO');
  await p.waitForTimeout(30);
  const keyMas = await p.evaluate(() => { const ids = [...document.querySelectorAll('.ox-keytip')].map((g) => [g.dataset.for, g.dataset.key]); const b = [...document.querySelectorAll('.ox-rb-menu')].find((x) => x.textContent.includes('Más')); const id = b && b.dataset.oxId; return (ids.find((x) => x[0] === id) || [])[1]; });
  for (const ch of keyMas || '') await p.keyboard.press(/\d/.test(ch) ? 'Digit' + ch : 'Key' + ch);
  await p.waitForTimeout(80);
  ok(!!keyMas && await p.evaluate(() => !!document.querySelector('.ox-menu.ox-kt-show [data-keytip]')), 'keytip de un menú lo abre con letras en sus elementos', keyMas);
  await p.screenshot({ path: path.join(capturas, 'keytips-menu.png'), clip: { x: 0, y: 0, width: 800, height: 300 } });
  const kSub = await p.evaluate(() => (document.querySelector('.ox-menu.ox-kt-show [aria-haspopup=menu]') || {}).dataset.keytip);
  await p.keyboard.press('Key' + kSub);
  await p.waitForTimeout(50);
  ok(await p.locator('.ox-menu').count() === 2, 'letra del elemento del menú lo activa (abre submenú)', kSub);
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await p.mouse.click(600, 500);
  // F10 y clic ocultan
  await p.keyboard.press('F10');
  ok((await kt()).length > 0, 'F10 muestra los KeyTips');
  await p.mouse.click(600, 500);
  ok((await kt()).length === 0, 'clic los oculta');
  // Alt+letra directo
  await p.keyboard.down('Alt'); await p.keyboard.press('KeyW'); await p.keyboard.up('Alt');
  await p.waitForTimeout(30);
  ok((await p.evaluate(() => app.ribbon.active)) === 'vista', 'Alt+W activa la pestaña Vista');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  // ox.keytips
  await p.evaluate(() => app.commands.run('ox.keytips'));
  await p.waitForTimeout(30);
  ok((await kt()).length > 0, 'comando ox.keytips');
  await p.keyboard.press('Escape');
  // Alt+Q va a la búsqueda
  await p.keyboard.press('Alt+KeyQ');
  ok(await p.evaluate(() => document.activeElement && document.activeElement.dataset.oxId === 'search'), 'Alt+Q enfoca la búsqueda');
  await limpiar(p);
  await p.keyboard.type('timbre');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => window.__hechos.some((x) => x.id === 'demo.search' && x.arg === 'timbre')), 'Intro en la búsqueda ejecuta el comando con el texto');
  // Navegación: F6 → pestaña activa; flechas entre pestañas; flecha abajo al panel; flechas en el panel
  // (Con el shell, el clic en (600, 500) cae en la edit-table del documento y F6 iría al panel derecho: se parte sin
  // foco, y F6 va a la primera región, la cinta.)
  await p.mouse.click(600, 500);
  await p.evaluate(() => { app.ribbon.activate('inicio'); document.activeElement && document.activeElement.blur(); });
  await p.keyboard.press('F6');
  ok(await p.evaluate(() => document.activeElement.getAttribute('role') === 'tab' && document.activeElement.dataset.oxId === 'tab-inicio'), 'F6 lleva el foco a la pestaña activa');
  await p.keyboard.press('ArrowRight');
  ok((await p.evaluate(() => app.ribbon.active)) === 'insertar', 'flecha derecha cambia de pestaña');
  await p.keyboard.press('ArrowDown');
  const f1 = await p.evaluate(() => document.activeElement.dataset.oxId);
  await p.keyboard.press('ArrowRight');
  const f2 = await p.evaluate(() => document.activeElement.dataset.oxId);
  ok(f1 === 'demo.nuevaFactura' && f2 === 'demo.nuevoPago', 'flecha abajo entra al panel y flechas recorren controles', [f1, f2]);
  await p.keyboard.press('Tab');
  const f3 = await p.evaluate(() => document.activeElement.dataset.oxId);
  ok(f3 === 'menu' || f3 && f3 !== f2, 'Tab avanza al siguiente control', f3);
  await p.keyboard.press('ArrowDown');
  ok(await p.locator('.ox-menu').count() > 0, 'flecha abajo abre el menú del botón');
  await p.keyboard.press('Escape');
  await p.screenshot({ path: path.join(capturas, 'foco-teclado.png'), clip: { x: 0, y: 0, width: 800, height: 190 } });
  // Ctrl+F1 contrae, se recuerda, y la cinta emerge
  await p.mouse.click(600, 500);
  await p.keyboard.press('Control+F1');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => app.ribbon.collapsed && getComputedStyle(document.querySelector('.ox-ribbon-card')).display === 'none'), 'Ctrl+F1 contrae la cinta');
  ok(await p.evaluate(() => app.commands.state('ox.ribbon.toggle').checked === true && localStorage.getItem('induxsoft.galeria-office.ox.ribbon.collapsed') === 'true'), 'ox.ribbon.toggle checked y estado recordado');
  await p.click('[data-ox-id="tab-datos"]');
  await p.waitForTimeout(50);
  ok(await p.evaluate(() => document.querySelector('.ox-ribbon').classList.contains('is-popped') && getComputedStyle(document.querySelector('.ox-ribbon-card')).display !== 'none'), 'clic en pestaña con la cinta contraída la muestra emergente');
  await p.screenshot({ path: path.join(capturas, 'contraida-emergente.png'), clip: { x: 0, y: 0, width: 1366, height: 220 } });
  await p.mouse.click(600, 500);
  ok(await p.evaluate(() => !document.querySelector('.ox-ribbon').classList.contains('is-popped')), 'clic fuera cierra la cinta emergente');
  await p.dblclick('[data-ox-id="tab-inicio"]');
  await p.waitForTimeout(30);
  ok(await p.evaluate(() => !app.ribbon.collapsed), 'doble clic en pestaña fija la cinta');
  ok(p.errores.length === 0, 'sin errores de consola', p.errores);
  await p.close();
}

// ---------------------------------------------------------------- 4. adaptación y capturas
console.log('4. Adaptación al ancho, temas y capturas');
const casos = [
  ['claro-1366', 1366, 768, 'theme=claro'], ['oscuro-1366', 1366, 768, 'theme=oscuro'],
  ['claro-1920', 1920, 1080, 'theme=claro'], ['oscuro-1920', 1920, 1080, 'theme=oscuro'],
  ['claro-1024', 1024, 768, 'theme=claro'], ['claro-800', 800, 600, 'theme=claro'], ['oscuro-800', 800, 600, 'theme=oscuro'],
  ['tactil-1366', 1366, 768, 'theme=claro&density=tactil'], ['tactil-oscuro-1024', 1024, 768, 'theme=oscuro&density=tactil'], ['claro-640', 640, 600, 'theme=claro']
];
for (const [nombre, w, h, q] of casos) {
  const p = await abrir(w, h, q, nombre);
  const res = await p.evaluate(async () => {
    const out = {};
    for (const t of ['inicio', 'insertar', 'datos', 'vista', 'ayuda']) {
      app.ribbon.activate(t);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const ph = document.querySelector('.ox-ribbon-panels');
      out[t] = { sobra: ph.scrollWidth - ph.clientWidth, plegados: document.querySelectorAll('.ox-tabpanel:not([hidden]) .ox-rgroup.is-collapsed').length };
    }
    app.ribbon.activate('inicio');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { tabs: out, pagina: document.documentElement.scrollWidth - innerWidth };
  });
  const extremo = w < 700;
  const desborda = Object.entries(res.tabs).filter(([, v]) => v.sobra > 1).map(([k]) => k);
  if (!extremo) ok(desborda.length === 0 && res.pagina <= 0, `${nombre}: la cinta cabe sin desplazamiento horizontal`, res);
  else ok(res.pagina <= 0, `${nombre}: la página no desborda (caso extremo)`, res);
  await p.waitForTimeout(100);
  await p.screenshot({ path: path.join(capturas, nombre + '.png'), clip: { x: 0, y: 0, width: w, height: Math.min(h, 260) } });
  if (nombre === 'claro-800') {
    const plegado = await p.evaluate(() => { app.ribbon.activate('datos'); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.querySelectorAll('.ox-tabpanel:not([hidden]) .ox-rgroup.is-collapsed').length)))); });
    const btn = p.locator('.ox-tabpanel:not([hidden]) .ox-rgroup-collapsed:visible').first();
    if (plegado > 0) {
      await btn.click();
      await p.waitForTimeout(80);
      ok(await p.locator('.ox-rgroup-flyout').count() === 1, 'grupo plegado se abre en flotante');
      await p.screenshot({ path: path.join(capturas, 'grupo-plegado-800.png'), clip: { x: 0, y: 0, width: 800, height: 300 } });
      await p.keyboard.press('Escape');
    } else ok(true, '800 px: Datos cabe sin plegar grupos');
  }
  ok(p.errores.length === 0, `${nombre}: sin errores de consola`, p.errores);
  await p.close();
}
// Ancho que obliga a plegar grupos (Inicio a 700 px).
{
  const p = await abrir(600, 500, 'theme=claro', 'pliegue');
  const n = await p.evaluate(() => document.querySelectorAll('.ox-tabpanel:not([hidden]) .ox-rgroup.is-collapsed').length);
  ok(n > 0, 'a 600 px se pliegan grupos enteros', n);
  await p.locator('.ox-tabpanel:not([hidden]) .ox-rgroup-collapsed:visible').last().click();
  await p.waitForTimeout(80);
  ok(await p.locator('.ox-rgroup-flyout').count() === 1, 'el grupo plegado abre su flotante');
  await p.screenshot({ path: path.join(capturas, 'grupo-plegado-600.png'), clip: { x: 0, y: 0, width: 600, height: 300 } });
  await p.keyboard.press('Escape');
  ok(await p.locator('.ox-rgroup-flyout').count() === 0, 'Esc cierra el flotante');
  ok(p.errores.length === 0, 'sin errores de consola', p.errores);
  await p.close();
}
// Capturas de pantalla completa (claro/oscuro, 1366 y 1920).
for (const [nombre, w, h, q] of [['completa-claro-1366', 1366, 768, 'theme=claro'], ['completa-oscuro-1920', 1920, 1080, 'theme=oscuro']]) {
  const p = await abrir(w, h, q, nombre);
  await p.screenshot({ path: path.join(capturas, nombre + '.png') });
  await p.close();
}
await b.close();
console.log(`\n${total - fallas} de ${total} pruebas pasaron; capturas en ${capturas}`);
process.exitCode = fallas ? 1 : 0;
