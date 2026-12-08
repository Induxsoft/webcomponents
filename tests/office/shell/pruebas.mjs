// Pruebas del shell de InduxsoftOffice (paneles, documentos, Archivo, diálogos, barra de estado, F6, atajos).
// Uso: NODE_PATH=$(npm root -g) node tests/office/shell/pruebas.mjs
// Abre la galería (examples/office/index.html) por file:// con Playwright/Chromium.
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const URL0 = 'file://' + path.join(raiz, 'examples/office/index.html');

let ok = 0, mal = 0;
const fallos = [];
function check(cond, nombre, extra) {
  if (cond) { ok++; console.log('  ✓ ' + nombre); }
  else { mal++; fallos.push(nombre); console.log('  ✗ ' + nombre + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); }
}
const espera = (p, ms = 80) => p.waitForTimeout(ms);
// Resultado de window.__r (promesa de un diálogo) sin colgarse si no se resolvió.
const res = (p) => p.evaluate(() => Promise.race([Promise.resolve(window.__r), new Promise((r) => setTimeout(() => r('SIN-RESOLVER'), 1500))]));

const b = await chromium.launch();
const errores = [];
async function abrir(consulta = 'theme=claro', o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w || 1366, height: o.h || 768 } });
  ctx.setDefaultTimeout(5000);
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errores.push(`[${consulta}] ${m.text()}`); });
  p.on('pageerror', (e) => errores.push(`[${consulta}] pageerror: ${e.message}`));
  if (o.init) await p.addInitScript(o.init);
  await p.goto(URL0 + '?' + consulta);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => document.documentElement.dataset.galeriaLista === '1');
  await espera(p, 200);
  return p;
}

// ------------------------------------------------------------------ documentos
console.log('Documentos');
{
  const p = await abrir();
  check(await p.evaluate(() => app.documents.list().length) === 2, 'la galería abre 2 documentos');
  check(await p.locator('.ox-doctab').count() === 2, 'hay 2 pestañas');
  check(await p.evaluate(() => app.documents.active.id) === 'doc-1', 'el activo es doc-1');
  check(await p.evaluate(() => app.context.get('document.active')), 'contexto document.active');
  await p.evaluate(() => app.commands.run('file.new'));
  await espera(p);
  check(await p.evaluate(() => app.documents.list().length) === 3, 'file.new agrega un tercer documento');
  check(await p.evaluate(() => app.documents.active.id) === 'doc-3', 'el nuevo queda activo');
  check(await p.evaluate(() => app.workspace === app.documents.active.el), 'app.workspace = contenedor del documento activo');
  // activar con clic
  await p.locator('.ox-doctab[data-ox-doc="doc-2"]').click();
  check(await p.evaluate(() => app.documents.active.id) === 'doc-2', 'clic en la pestaña activa doc-2');
  check(await p.locator('.ox-doc[data-ox-doc="doc-2"]').isVisible() && !(await p.locator('.ox-doc[data-ox-doc="doc-1"]').isVisible()), 'solo se ve el contenedor del activo');
  // sucio
  await p.evaluate(() => app.documents.setDirty('doc-2', true));
  await espera(p);
  check(await p.locator('.ox-doctab[data-ox-doc="doc-2"].is-dirty .ox-doctab-dirty').isVisible(), '• de sucio visible');
  check(await p.evaluate(() => app.context.get('document.dirty')), 'contexto document.dirty');
  check(await p.evaluate(() => app.commands.state('file.save').enabled), 'file.save se habilita (depende de document.dirty)');
  // Ctrl+Tab / Ctrl+Shift+Tab
  await p.locator('.ox-doctab[data-ox-doc="doc-2"]').focus();
  await p.keyboard.press('Control+Tab');
  await espera(p);
  check(await p.evaluate(() => app.documents.active.id) === 'doc-3', 'Ctrl+Tab → siguiente');
  await p.keyboard.press('Control+Shift+Tab');
  await p.keyboard.press('Control+Shift+Tab');
  await espera(p);
  check(await p.evaluate(() => app.documents.active.id) === 'doc-1', 'Ctrl+Shift+Tab ×2 → doc-1');
  await p.keyboard.press('ArrowRight');
  check(await p.evaluate(() => app.documents.active.id) === 'doc-2', 'flecha derecha en la tira de pestañas');
  // eventos
  await p.evaluate(() => { window.__ev = []; ['documentactivate', 'documentclosing', 'documentclosed'].forEach((n) => app.on(n, (e) => __ev.push(n + ':' + (e.id || '')))); });
  // cerrar con cancelación
  const cancel = await p.evaluate(async () => { const off = app.on('documentclosing', (e) => e.preventDefault()); const r = await app.documents.close('doc-3'); off(); return r; });
  check(cancel === false && await p.evaluate(() => !!app.documents.get('doc-3')), 'documentclosing cancelable impide cerrar');
  const cerrado = await p.evaluate(() => app.documents.close('doc-3'));
  check(cerrado === true && await p.evaluate(() => !app.documents.get('doc-3')), 'close cierra doc-3');
  check(await p.evaluate(() => __ev.includes('documentclosing:doc-3') && __ev.includes('documentclosed:doc-3')), 'eventos documentclosing/documentclosed', await p.evaluate(() => __ev));
  // clic central
  await p.evaluate(() => app.commands.run('file.new'));
  await espera(p);
  const n0 = await p.evaluate(() => app.documents.list().length);
  await p.locator('.ox-doctab[data-ox-doc="doc-4"]').click({ button: 'middle' });
  await espera(p);
  check(await p.evaluate(() => app.documents.list().length) === n0 - 1, 'clic central cierra la pestaña');
  // cerrar documento sucio con guardOnClose: Guardar / No guardar / Cancelar
  await p.evaluate(() => app.documents.activate('doc-2'));
  await p.locator('.ox-doctab[data-ox-doc="doc-2"] .ox-doctab-close').click();
  await espera(p, 150);
  check(await p.locator('.ox-dialog').isVisible(), 'cerrar doc sucio pregunta Guardar/No guardar/Cancelar');
  await p.locator('.ox-dialog [data-ox-id="cancel"]').click();
  await espera(p);
  check(await p.evaluate(() => !!app.documents.get('doc-2')), 'Cancelar conserva el documento');
  await p.locator('.ox-doctab[data-ox-doc="doc-2"] .ox-doctab-close').click();
  await espera(p, 150);
  await p.locator('.ox-dialog [data-ox-id="save"]').click();
  await espera(p, 150);
  check(await p.evaluate(() => !app.documents.get('doc-2')), 'Guardar ejecuta file.save (limpia sucio) y cierra');
  // Ctrl+F4
  await p.evaluate(() => app.documents.activate('doc-1'));
  await p.locator('.ox-doctab[data-ox-doc="doc-1"]').focus();
  await p.keyboard.press('Control+F4');
  await espera(p, 150);
  check(await p.evaluate(() => app.documents.list().length) === 0, 'Ctrl+F4 cierra el último');
  check(await p.locator('.ox-doc-empty').isVisible(), 'sin documentos se ve el estado vacío');
  check(await p.evaluate(() => !app.context.get('document.active')), 'document.active = false sin documentos');
  // desbordamiento: menú «más documentos»
  await p.evaluate(() => { for (let i = 0; i < 14; i++) app.documents.add({ id: 'x' + i, title: 'Documento con título largo ' + i, icon: 'xml' }); });
  await espera(p, 150);
  check(await p.locator('.ox-doctabs-more').isVisible(), 'aparece el botón «más documentos»');
  await p.locator('.ox-doctabs-more').click();
  await espera(p);
  check(await p.locator('.ox-menu .ox-menu-item').count() === 14, 'el menú lista los 14 documentos');
  await p.locator('.ox-menu .ox-menu-item').nth(12).click();
  check(await p.evaluate(() => app.documents.active.id) === 'x12', 'elegir del menú activa el documento');
  check(await p.locator('.ox-doctab[data-ox-doc="x12"]').isVisible(), 'la pestaña activa se desplaza a la vista');
  await p.context().close();
}

// ------------------------------------------------------------------ paneles
console.log('Paneles');
{
  const p = await abrir();
  check(await p.locator('.ox-pane[data-ox-pane="carpetas"]').isVisible(), 'panel carpetas visible');
  check(await p.locator('.ox-strip[data-ox-pane="bitacora"]').isVisible(), 'bitácora (visible:false) deja su tira');
  check(await p.evaluate(() => app.panes.get('carpetas').el.querySelector('.demo-arbol') !== null), 'app.panes.get(id).el tiene el contenido');
  await p.evaluate(() => { window.__pc = []; app.on('panechange', (e) => __pc.push(e.id + ':' + e.visible)); });
  await p.locator('.ox-pane[data-ox-pane="carpetas"] .ox-pane-close').click();
  await espera(p);
  check(!(await p.locator('.ox-pane[data-ox-pane="carpetas"]').isVisible()) && await p.locator('.ox-strip[data-ox-pane="carpetas"]').isVisible(), 'cerrar deja la tira con el nombre');
  check(await p.evaluate(() => app.commands.state('ox.pane', 'carpetas').checked) === false, 'ox.pane checked = false');
  check(await p.evaluate(() => __pc.includes('carpetas:false')), 'evento panechange');
  await p.locator('.ox-strip[data-ox-pane="carpetas"]').click();
  await espera(p);
  check(await p.locator('.ox-pane[data-ox-pane="carpetas"]').isVisible(), 'la tira reabre el panel');
  await p.evaluate(() => app.commands.run('ox.pane', 'bitacora'));
  await espera(p);
  check(await p.locator('.ox-pane[data-ox-pane="bitacora"]').isVisible(), 'ox.pane muestra el panel inferior');
  await p.evaluate(() => app.panes.toggle('bitacora'));
  check(!(await p.evaluate(() => app.panes.get('bitacora').visible)), 'app.panes.toggle oculta');
  // redimensionar con ratón
  const w0 = (await p.locator('.ox-pane[data-ox-pane="carpetas"]').boundingBox()).width;
  const s = await p.locator('.ox-splitter-left').boundingBox();
  await p.mouse.move(s.x + 4, s.y + s.height / 2);
  await p.mouse.down();
  await p.mouse.move(s.x + 40, s.y + s.height / 2, { steps: 4 });
  await p.mouse.move(s.x + 64, s.y + s.height / 2, { steps: 4 });
  await p.mouse.up();
  const w1 = (await p.locator('.ox-pane[data-ox-pane="carpetas"]').boundingBox()).width;
  check(Math.abs(w1 - w0 - 60) <= 2, 'arrastrar el divisor ensancha el panel 60 px', { w0, w1 });
  // teclado
  await p.locator('.ox-splitter-right').focus();
  const r0 = (await p.locator('.ox-pane[data-ox-pane="propiedades"]').boundingBox()).width;
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowLeft');
  const r1 = (await p.locator('.ox-pane[data-ox-pane="propiedades"]').boundingBox()).width;
  check(Math.abs(r1 - r0 - 20) <= 1, 'flechas en el divisor derecho: ← ensancha 10 px cada una', { r0, r1 });
  await p.keyboard.press('Shift+ArrowRight');
  const r2 = (await p.locator('.ox-pane[data-ox-pane="propiedades"]').boundingBox()).width;
  check(Math.abs(r1 - r2 - 50) <= 1, 'Shift+→ angosta 50 px', { r1, r2 });
  // mínimo
  for (let i = 0; i < 30; i++) await p.keyboard.press('Shift+ArrowRight');
  const r3 = (await p.locator('.ox-pane[data-ox-pane="propiedades"]').boundingBox()).width;
  check(r3 >= 159 && r3 <= 161, 'respeta minWidth (160 por omisión)', r3);
  // táctil (pointer events con touch)
  // persistencia
  await p.evaluate(() => app.panes.hide('propiedades'));
  await p.reload();
  await p.waitForFunction(() => document.documentElement.dataset.galeriaLista === '1');
  await espera(p, 150);
  const w2 = (await p.locator('.ox-pane[data-ox-pane="carpetas"]').boundingBox()).width;
  check(Math.abs(w2 - w1) <= 1, 'el ancho se recuerda tras recargar', { w1, w2 });
  check(!(await p.locator('.ox-pane[data-ox-pane="propiedades"]').isVisible()), 'la visibilidad se recuerda tras recargar');
  check(await p.evaluate(() => !!localStorage.getItem('induxsoft.galeria-office.ox.panes')), 'clave <id>.ox.panes');
  await p.context().close();
}

// ------------------------------------------------------------------ Archivo
console.log('Archivo (backstage)');
{
  const p = await abrir();
  await p.locator('.ox-doctab[data-ox-doc="doc-1"]').focus();
  await p.evaluate(() => { window.__bs = []; app.on('backstage', (e) => __bs.push(e.open + ':' + e.page)); });
  await p.evaluate(() => app.commands.run('ox.backstage'));
  await espera(p, 150);
  check(await p.locator('.ox-backstage').isVisible(), 'ox.backstage abre Archivo');
  check(await p.evaluate(() => app.backstage.isOpen && app.context.get('backstage.open')), 'isOpen y contexto backstage.open');
  check(await p.evaluate(() => document.activeElement.closest('.ox-bs-nav') !== null), 'el foco va a la navegación');
  check(await p.locator('.ox-bs-page-home .ox-bs-tile').count() === 2 && await p.locator('.ox-bs-page-home .ox-bs-row').count() === 2, 'inicio: plantillas y recientes');
  check(await p.locator('.ox-bs-navbottom [data-ox-id="opciones"]').isVisible(), 'items position:bottom abajo');
  check(await p.locator('.ox-bs-sep').count() === 1, 'separador «-»');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  await espera(p);
  check(await p.locator('.ox-bs-page[data-ox-page="nuevo"]').isVisible(), 'flecha abajo + Intro navega a «Nuevo» (custom)');
  await p.locator('.ox-bs-item[data-ox-id="abrir"]').click();
  check(await p.locator('.ox-bs-page-list .ox-bs-row').count() === 2, 'página list');
  await p.locator('.ox-bs-item[data-ox-id="info"]').click();
  check(await p.locator('.ox-bs-page-info').isVisible(), 'página info');
  check(await p.locator('.ox-bs-item[data-ox-id="guardar"]').isDisabled(), 'Guardar deshabilitado (file.save no aplica)');
  check(await p.evaluate(() => __bs.includes('true:inicio') && __bs.includes('true:abrir')), 'evento backstage al abrir y navegar', await p.evaluate(() => __bs));
  await p.keyboard.press('Escape');
  await espera(p);
  check(!(await p.locator('.ox-backstage').isVisible()) && !(await p.evaluate(() => app.context.get('backstage.open'))), 'Esc cierra');
  check(await p.evaluate(() => document.activeElement.dataset.oxDoc === 'doc-1'), 'el foco vuelve a donde estaba');
  // Alt+F
  await p.keyboard.press('Alt+f');
  await espera(p, 150);
  check(await p.evaluate(() => app.backstage.isOpen), 'Alt+F abre Archivo');
  await p.locator('.ox-bs-back').click();
  check(!(await p.evaluate(() => app.backstage.isOpen)), 'la flecha ← cierra');
  // comando que cierra
  await p.evaluate(() => app.backstage.open('inicio'));
  await p.locator('.ox-bs-item[data-ox-id="imprimir"]').click();
  await espera(p);
  check(!(await p.evaluate(() => app.backstage.isOpen)) && await p.evaluate(() => document.querySelector('#bitacora').textContent.includes('Imprimir')), 'item con command ejecuta y cierra');
  // receciente ejecuta comando
  await p.evaluate(() => app.backstage.open('inicio'));
  const nd = await p.evaluate(() => app.documents.list().length);
  await p.locator('.ox-bs-page-home .ox-bs-row').first().click();
  await espera(p);
  check(await p.evaluate(() => app.documents.list().length) === nd + 1 && !(await p.evaluate(() => app.backstage.isOpen)), 'reciente: ejecuta y cierra');
  // opciones: tema y táctil
  await p.evaluate(() => app.commands.run('ox.backstage', 'opciones'));
  await espera(p);
  check(await p.locator('.ox-bs-page-options').isVisible(), 'ox.backstage con arg abre la página indicada');
  await p.locator('.ox-bs-page-options select').selectOption('oscuro');
  await espera(p);
  check(await p.evaluate(() => document.documentElement.getAttribute('data-ox-theme')) === 'oscuro', 'Opciones › Tema = Oscuro aplica el tema');
  await p.locator('.ox-bs-page-options [data-ox-id="opt-touch"]').check();
  await espera(p);
  check(await p.evaluate(() => document.documentElement.getAttribute('data-ox-density')) === 'tactil', 'Opciones › Modo táctil');
  await p.locator('.ox-bs-page-options [data-ox-id="opt-touch"]').uncheck();
  await p.locator('.ox-bs-page-options select').selectOption('claro');
  check(await p.evaluate(() => localStorage.getItem('induxsoft.galeria-office.ox.theme')) === '"claro"', 'el tema se recuerda');
  // mientras está abierto, el resto es inerte
  check(await p.evaluate(() => document.querySelector('.ox-main').hasAttribute('inert')), 'el área principal queda inerte');
  await p.keyboard.press('Escape');
  await p.context().close();
}

// ------------------------------------------------------------------ diálogos
console.log('Diálogos');
{
  const p = await abrir();
  // modal devuelve el botón
  await p.evaluate(() => { window.__r = app.dialog({ title: 'Prueba', content: '<input class="ox-input" id="campo1"><input class="ox-input" id="campo2">', buttons: [{ id: 'ok', label: 'Aceptar', primary: true }, { id: 'cancel', label: 'Cancelar', cancel: true }] }); });
  await espera(p, 120);
  check(await p.locator('.ox-dlg-backdrop .ox-dialog').isVisible(), 'modal con fondo oscurecido');
  check(await p.evaluate(() => document.activeElement.id) === 'campo1', 'el foco va al primer campo');
  check(await p.evaluate(() => getComputedStyle(document.querySelector('.ox-dlg-title')).fontSize) === '20px', 'título 20px');
  // foco atrapado
  for (let i = 0; i < 7; i++) await p.keyboard.press('Tab');
  check(await p.evaluate(() => !!document.activeElement.closest('.ox-dialog')), 'Tab no sale del modal');
  for (let i = 0; i < 7; i++) await p.keyboard.press('Shift+Tab');
  check(await p.evaluate(() => !!document.activeElement.closest('.ox-dialog')), 'Shift+Tab no sale del modal');
  // atajos globales bloqueados con modal
  await p.keyboard.press('Control+/');
  await espera(p);
  check(await p.locator('.ox-dialog').count() === 1, 'con modal abierto no corren los atajos globales (Ctrl+/)');
  await p.locator('.ox-dialog [data-ox-id="ok"]').click();
  check(await res(p) === 'ok', 'devuelve el id del botón');
  // Esc
  await p.locator('.ox-doctab[data-ox-doc="doc-1"]').focus();
  await p.evaluate(() => { window.__r = app.dialog({ title: 'Esc', content: 'Hola', buttons: [{ id: 'ok', label: 'Aceptar', primary: true }] }); });
  await espera(p, 120);
  await p.keyboard.press('Escape');
  check(await res(p) === 'cancel', 'Esc devuelve cancel');
  check(await p.evaluate(() => document.activeElement.dataset.oxDoc) === 'doc-1', 'el foco vuelve al control que lo abrió');
  // Intro = primario
  await p.evaluate(() => { window.__r = app.dialog({ title: 'Intro', content: '<input class="ox-input">', buttons: [{ id: 'si', label: 'Sí', primary: true }, { id: 'no', label: 'No' }] }); });
  await espera(p, 120);
  await p.keyboard.press('Enter');
  check(await res(p) === 'si', 'Intro en un campo ejecuta el primario');
  // onButton impide cerrar
  await p.evaluate(() => { window.__n = 0; window.__r = app.dialog({ title: 'Validar', content: 'x', buttons: [{ id: 'ok', label: 'Aceptar', primary: true }], onButton: () => ++window.__n > 1 }); });
  await espera(p, 120);
  await p.locator('.ox-dialog [data-ox-id="ok"]').click();
  check(await p.locator('.ox-dialog').count() === 1, 'onButton → false no cierra');
  await p.locator('.ox-dialog [data-ox-id="ok"]').click();
  check(await p.locator('.ox-dialog').count() === 0 && await res(p) === 'ok', 'segundo intento cierra');
  // ancho
  await p.evaluate(() => { window.__r = app.dialog({ title: 'Ancho', width: 'lg', content: 'x' }); });
  await espera(p, 300);
  check(Math.round((await p.locator('.ox-dialog').boundingBox()).width) === 760, 'width lg = 760');
  await p.keyboard.press('Escape');
  // alert / confirm / prompt
  await p.evaluate(() => { window.__r = 'x'; app.alert('Se guardó', { kind: 'ok' }).then((v) => { window.__r = v; }); });
  await espera(p, 120);
  check(await p.locator('.ox-msg-ok .ox-msg-icon').isVisible(), 'alert kind ok con ícono');
  await p.keyboard.press('Enter');
  await espera(p);
  check(await res(p) === undefined, 'alert se resuelve con Intro');
  await p.evaluate(() => { window.__r = app.confirm('¿Eliminar 3 filas?', { danger: true }); });
  await espera(p, 120);
  check(await p.locator('.ox-dialog [data-ox-id="ok"].ox-button-danger').isVisible(), 'confirm danger: primario rojo');
  await p.locator('.ox-dialog [data-ox-id="ok"]').click();
  check(await res(p) === true, 'confirm → true');
  await p.evaluate(() => { window.__r = app.confirm('¿Seguro?'); });
  await espera(p, 120);
  await p.keyboard.press('Escape');
  check(await res(p) === false, 'confirm con Esc → false');
  await p.evaluate(() => { window.__r = app.prompt('Nombre del libro', { value: 'Libro 1' }); });
  await espera(p, 120);
  check(await p.locator('.ox-dialog input').inputValue() === 'Libro 1', 'prompt con valor inicial');
  await p.keyboard.type('Ventas');
  await p.keyboard.press('Enter');
  check(await res(p) === 'Ventas', 'prompt devuelve el texto (valor seleccionado y reemplazado)');
  await p.evaluate(() => { window.__r = app.prompt('Nombre'); });
  await espera(p, 120);
  await p.keyboard.press('Escape');
  check(await res(p) === null, 'prompt con Esc → null');
  // no modal: arrastrable, no bloquea, minimizar
  await p.evaluate(() => { app.commands.run('demo.nomodal'); });
  await espera(p, 350);
  const dlg = p.locator('.ox-dialog.is-modeless');
  check(await dlg.isVisible() && await p.locator('.ox-dlg-backdrop').count() === 0, 'no modal sin fondo');
  const b0 = await dlg.boundingBox();
  const hd = await p.locator('.ox-dialog.is-modeless .ox-dlg-title').boundingBox();
  await p.mouse.move(hd.x + 20, hd.y + 10);
  await p.mouse.down();
  await p.mouse.move(hd.x + 80, hd.y + 70, { steps: 5 });
  await p.mouse.move(hd.x + 120, hd.y + 110, { steps: 5 });
  await p.mouse.up();
  const b1 = await dlg.boundingBox();
  check(Math.abs(b1.x - b0.x - 100) <= 2 && Math.abs(b1.y - b0.y - 100) <= 2, 'se arrastra por el título', { b0, b1 });
  await p.locator('.ox-doctab[data-ox-doc="doc-2"]').click();
  check(await p.evaluate(() => app.documents.active.id) === 'doc-2', 'con no modal abierto se sigue usando la app');
  await p.locator('.ox-dialog.is-modeless .ox-dlg-min').click();
  check(!(await dlg.isVisible()) && await p.locator('.ox-statusbar .ox-sb-chip').isVisible(), 'minimizar lo manda a la barra de estado');
  await p.locator('.ox-statusbar .ox-sb-chip').click();
  check(await dlg.isVisible() && await p.locator('.ox-sb-chip').count() === 0, 'el botón de la barra lo restaura');
  await p.locator('.ox-dialog.is-modeless [data-ox-id="close"]').click();
  check(await p.locator('.ox-dialog').count() === 0, 'Cerrar lo cierra');
  // promesa con close()
  const rc = await p.evaluate(async () => { const pr = app.dialog({ title: 'x', content: 'y' }); setTimeout(() => pr.close('desde-api'), 50); return pr; });
  check(rc === 'desde-api', 'promise.close(id) cierra desde código');
  await p.context().close();
}

// ------------------------------------------------------------------ barra de estado
console.log('Barra de estado');
{
  const p = await abrir();
  check(await p.locator('.ox-statusbar [data-ox-id="listo"]').innerText() === 'Listo', 'texto «Listo»');
  check(await p.locator('.ox-statusbar [data-ox-id="empresa"] button').isVisible(), 'text con command = botón');
  await p.locator('.ox-statusbar [data-ox-id="empresa"] button').click();
  check(await p.evaluate(() => document.querySelector('#bitacora').textContent.includes('Cambiar empresa')), 'el botón ejecuta su comando');
  await p.evaluate(() => app.statusbar.set('listo', { text: 'Guardando…', icon: 'sincronizar' }));
  await espera(p);
  check((await p.locator('.ox-statusbar [data-ox-id="listo"]').innerText()) === 'Guardando…' && await p.locator('.ox-statusbar [data-ox-id="listo"] .ox-ico').count() === 1, 'set cambia texto e ícono');
  await p.evaluate(() => app.statusbar.message('Algo falló', { kind: 'error', timeout: 300 }));
  check(await p.locator('.ox-sb-msg.ox-sb-msg-error').isVisible(), 'message kind error');
  await espera(p, 450);
  check(!(await p.locator('.ox-sb-msg').isVisible()), 'el aviso se va con timeout');
  await p.evaluate(() => app.statusbar.progress('descarga', { value: 30, max: 120, label: 'Descargando' }));
  await espera(p);
  check(await p.locator('[data-ox-id="descarga"] .ox-sb-ptrack').isVisible(), 'progress crea la barra');
  check(await p.locator('[data-ox-id="descarga"] .ox-sb-ptrack').getAttribute('aria-valuenow') === '30', 'aria-valuenow');
  const fw = await p.evaluate(() => document.querySelector('[data-ox-id="descarga"] .ox-sb-progress-fill').style.width);
  check(fw === '25%', 'avance 30/120 = 25 %', fw);
  await p.evaluate(() => app.statusbar.progress('descarga', { value: null }));
  check(await p.locator('[data-ox-id="descarga"] .ox-sb-ptrack.is-indeterminate').count() === 1, 'value null = indeterminada');
  await p.evaluate(() => app.statusbar.progress('descarga', null));
  check(await p.locator('[data-ox-id="descarga"]').count() === 0, 'progress(id, null) la quita');
  // zoom
  await p.evaluate(() => { window.__z = []; app.on('statuschange', (e) => __z.push(e.value)); });
  await p.locator('[data-ox-id="zoom"] button[aria-label="Acercar"]').click();
  check(await p.locator('[data-ox-id="zoom"] .ox-sb-pct').innerText() === '110 %', '+ sube 10 %');
  check(await p.evaluate(() => __z[0]) === 110, 'emite statuschange con el valor');
  await p.evaluate(() => app.statusbar.set('zoom', { value: 150 }));
  await espera(p);
  check(await p.locator('[data-ox-id="zoom"] input').inputValue() === '150', 'set("zoom",{value}) mueve el deslizador');
  await p.locator('[data-ox-id="zoom"] .ox-sb-pct').click();
  check(await p.locator('[data-ox-id="zoom"] .ox-sb-pct').innerText() === '100 %', 'clic en % = 100');
  for (let i = 0; i < 10; i++) await p.locator('[data-ox-id="zoom"] button[aria-label="Alejar"]').click({ force: true });
  check(await p.locator('[data-ox-id="zoom"] .ox-sb-pct').innerText() === '50 %', 'respeta min 50');
  // zoom con command
  await p.evaluate(() => { app.commands.register('t.zoom', { run: (v) => { window.__tz = v; } }); app.statusbar.set('zoom', { command: 't.zoom', value: 100 }); });
  await espera(p);
  await p.locator('[data-ox-id="zoom"] button[aria-label="Acercar"]').click();
  check(await p.evaluate(() => window.__tz) === 110, 'zoom ejecuta el comando del item');
  // tipo de otra parte: table-summary (si no existe, hueco sin error)
  const ts = await p.evaluate(() => { const el = document.querySelector('.ox-statusbar [data-ox-id="suma"]'); return el ? { hidden: el.hidden, n: el.childElementCount } : null; });
  check(ts && (ts.hidden || ts.n >= 0), 'table-summary: se resuelve o queda hueco sin error', ts);
  // personalizar
  await p.locator('.ox-statusbar').click({ button: 'right', position: { x: 600, y: 10 } });
  await espera(p);
  check(await p.locator('.ox-menu .ox-menu-header').innerText() === 'Personalizar barra de estado', 'clic derecho: menú Personalizar');
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'En línea' }).click();
  await espera(p);
  check(!(await p.locator('.ox-statusbar [data-ox-id="conexion"]').isVisible()), 'ocultar un elemento');
  await p.reload();
  await p.waitForFunction(() => document.documentElement.dataset.galeriaLista === '1');
  await espera(p, 150);
  check(!(await p.locator('.ox-statusbar [data-ox-id="conexion"]').isVisible()), 'se recuerda tras recargar');
  await p.locator('.ox-statusbar').click({ button: 'right', position: { x: 600, y: 10 } });
  await p.locator('.ox-menu .ox-menu-item', { hasText: 'En línea' }).click();
  check(await p.locator('.ox-statusbar [data-ox-id="conexion"]').isVisible(), 'volver a mostrarlo');
  // errores de comandos
  await p.evaluate(() => { app.commands.register('t.falla', { label: 'Probar error', run: () => { throw new Error('sin conexión'); } }); });
  const nErr = errores.length;
  await p.evaluate(() => app.commands.run('t.falla'));
  await espera(p);
  check((await p.locator('.ox-sb-msg-error').innerText()).includes('Probar error: sin conexión'), 'evento error → aviso en la barra');
  errores.splice(nErr);   // el console.error del núcleo es esperado
  await p.context().close();
}

// ------------------------------------------------------------------ F6 y atajos
console.log('F6 y ayuda de atajos');
{
  const p = await abrir();
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  const reg = async () => p.evaluate(() => {
    const a = document.activeElement;
    if (!a) return null;
    if (a.closest('.ox-pane')) return 'pane:' + a.closest('.ox-pane').dataset.oxPane;
    if (a.closest('.ox-center') || a.tagName === 'EDIT-TABLE') return 'doc';
    if (a.closest('.ox-statusbar')) return 'status';
    if (a.closest('.ox-ribbon, .ox-tabrow, [role=tablist]') || a.getAttribute('role') === 'tab') return 'ribbon';
    return a.tagName;
  });
  // Con la cinta (parte 20) la primera región es la cinta (orden 10). En el documento, F6 enfoca la celda activa de
  // la edit-table (parte 40) y desde ahí sigue el ciclo.
  const vistos = [];
  for (let i = 0; i < 6; i++) { await p.keyboard.press('F6'); await espera(p, 40); vistos.push(await reg()); }
  check(JSON.stringify(vistos) === JSON.stringify(['ribbon', 'pane:carpetas', 'doc', 'pane:propiedades', 'status', 'ribbon']), 'F6: cinta → panel izq → documento → panel der → barra de estado → cinta', vistos);
  await p.keyboard.press('Shift+F6');
  check(await reg() === 'status', 'Shift+F6 regresa');
  await p.keyboard.press('Shift+F6');
  await p.keyboard.press('Shift+F6');
  check(await reg() === 'doc' && await p.evaluate(() => { const t = document.querySelector('.ox-doc:not([hidden]) edit-table'); return !!(t && t._shadow && t._shadow.activeElement); }), 'Shift+F6 al documento enfoca la celda de la edit-table');
  await p.keyboard.press('ArrowDown');
  check(await p.evaluate(() => { const t = document.querySelector('.ox-doc:not([hidden]) edit-table'); return t.CurrentRowIndex() >= 1; }), 'la edit-table recibe sus flechas tras F6');
  await p.keyboard.press('Control+/');
  await espera(p, 150);
  check(await p.locator('.ox-dialog-shortcuts').isVisible(), 'Ctrl+/ abre Atajos de teclado');
  const filas = await p.locator('.ox-sc-table tbody tr').count();
  check(filas > 10, 'lista los atajos de la app', filas);
  check(await p.locator('.ox-sc-table caption').count() >= 3, 'agrupados');
  await p.locator('.ox-sc-search').fill('guardar');
  const f2 = await p.locator('.ox-sc-table tbody tr').count();
  check(f2 >= 1 && f2 < filas, 'el buscador filtra', f2);
  await p.keyboard.press('Escape');
  check(await p.locator('.ox-dialog').count() === 0, 'Esc cierra la ayuda');
  await p.context().close();
}

// ------------------------------------------------------------------ AppDesk (simulado)
console.log('AppDesk simulado');
{
  const init = () => {
    const hs = {};
    window.appdesk = { on: (n, f) => { hs[n] = f; }, off: () => {}, notify: (o) => { window.__notif = o; }, windows: { close: (id, o) => { window.__cerro = o; } } };
    window.__adh = hs;
  };
  const p = await abrir('theme=claro', { init });
  await p.evaluate(() => app.statusbar.message('Pedido nuevo', { notify: true }));
  check(await p.evaluate(() => window.__notif && window.__notif.body) === 'Pedido nuevo', 'message notify:true → appdesk.notify');
  const sinCambios = await p.evaluate(() => { let prevenido = false; __adh['windows.closing']({ preventDefault: () => { prevenido = true; } }); return prevenido; });
  check(sinCambios === false, 'windows.closing sin cambios: deja cerrar');
  await p.evaluate(() => app.documents.setDirty('doc-1', true));
  const prev = await p.evaluate(() => { let prevenido = false; __adh['windows.closing']({ preventDefault: () => { prevenido = true; } }); return prevenido; });
  await espera(p, 150);
  check(prev && await p.locator('.ox-dialog [data-ox-id="discard"]').isVisible(), 'windows.closing con cambios: cancela y pregunta');
  await p.locator('.ox-dialog [data-ox-id="discard"]').click();
  await espera(p);
  check(await p.evaluate(() => window.__cerro && window.__cerro.force) === true, 'No guardar → windows.close(null,{force:true})');
  await p.context().close();
}

// ------------------------------------------------------------------ consola en todos los modos
console.log('Consola limpia');
for (const c of ['theme=claro', 'theme=oscuro', 'theme=claro&density=tactil', 'theme=oscuro&density=tactil']) {
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const p = await abrir(c, { w, h });
    await p.evaluate(() => app.backstage.open('opciones'));
    await espera(p, 100);
    await p.keyboard.press('Escape');
    await p.evaluate(() => { app.confirm('x'); });
    await espera(p, 100);
    await p.keyboard.press('Escape');
    await p.context().close();
  }
}
check(errores.length === 0, 'sin errores de consola (claro/oscuro/táctil, 1366 y 1920)', errores);

await b.close();
console.log(`\n${ok} correctas, ${mal} fallidas${mal ? ': ' + fallos.join(' | ') : ''}`);
process.exitCode = mal ? 1 : 0;
