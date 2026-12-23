// Pruebas de lo agregado en 1.1.0 (contrato §21): cinta incrustada, esquinas rectas, íconos a color y menú «Más».
// Uso: NODE_PATH=$(npm root -g) node tests/office/ribbon/prueba-incrustada.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
let fallas = 0, total = 0;
const ok = (c, n, x) => { total++; if (!c) fallas++; console.log((c ? '  ✔ ' : '  ✘ ') + n + (!c && x !== undefined ? ' → ' + JSON.stringify(x) : '')); };
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 600 } });
const errores = [];
p.on('pageerror', (e) => errores.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' || /\[ox\]/.test(m.text())) errores.push(m.text()); });
await p.setContent('<!DOCTYPE html><html data-et-theme="libro-mayor"><head><title>Página</title></head><body style="margin:0"><div id="cinta"></div><main id="resto" style="height:200px">contenido</main></body></html>');
await p.addStyleTag({ path: path.join(raiz, 'src/office/induxsoft.office.css') });
await p.addScriptTag({ path: path.join(raiz, 'src/js/induxsoft.controls.js') });
await p.addScriptTag({ path: path.join(raiz, 'src/office/induxsoft.office.js') });
await p.evaluate(() => {
  const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAP8AAP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==';
  window.hechos = [];
  window.app = InduxsoftOffice.createApp(document.getElementById('cinta'), {
    id: 'prueba.incrustada', title: 'App', embedded: true, corners: 'square', theme: 'claro', tables: { auto: false },
    backstage: { title: 'Aplicación', items: [{ id: 'x', label: 'Algo', command: 'abrir', arg: 'algo' }] },
    ribbon: { tabs: Array.from({ length: 14 }, (_, i) => ({ id: 't' + i, label: 'Pestaña ' + i, groups: [{ id: 'g', label: 'Grupo', controls: [
      { id: 'color' + i, label: 'Color', icon: 'img("' + px + '")', size: 'large', command: 'abrir', arg: i },
      { id: 'mono' + i, label: 'Mono', icon: 'agregar', command: 'abrir', arg: 'm' + i }] }] })) },
    commands: { abrir: { label: 'Abrir', run: (a) => { window.hechos.push(a); } } }
  });
});
await p.waitForTimeout(200);
const st = () => p.evaluate(() => {
  const t = [...document.querySelectorAll('.ox-tablist .ox-tab')], m = document.querySelector('.ox-tab-more');
  return { vis: t.filter((x) => !x.hidden).length, mas: !m.hidden, activa: app.ribbon.active, activaVisible: !t.find((x) => x.classList.contains('is-active')).hidden,
    cabe: document.querySelector('.ox-tablist').scrollWidth <= document.querySelector('.ox-tablist').clientWidth + 1 };
});
let r = await p.evaluate(() => ({ alto: document.getElementById('cinta').offsetHeight, y: document.getElementById('resto').getBoundingClientRect().top,
  tema: document.documentElement.getAttribute('data-et-theme'), titulo: document.title, esquema: document.documentElement.style.colorScheme,
  radio: getComputedStyle(document.querySelector('.ox-ribbon-card')).borderRadius,
  color: getComputedStyle(document.querySelector('[data-ox-id="color0"] .ox-ico')).backgroundImage.slice(0, 14),
  mono: document.querySelector('[data-ox-id="mono0"] .ox-ico').classList.contains('ox-ico-color') }));
ok(r.alto > 100 && r.alto < 220 && Math.abs(r.y - r.alto) < 1, 'incrustada: solo ocupa el alto de la cinta', r);
ok(r.tema === 'libro-mayor' && r.titulo === 'Página' && r.esquema === '', 'incrustada: no cambia el tema ni el título de la página', r);
ok(r.radio === '0px', 'esquinas rectas', r.radio);
ok(r.color === 'url("data:imag' && !r.mono, 'ícono a color con img(…); los demás siguen de un color', r);
let s = await st();
ok(s.mas && s.vis < 14 && s.cabe, 'las pestañas que no caben pasan a «Más»', s);
await p.click('.ox-tab-more');
await p.click('.ox-menu .ox-menu-item:last-child');
await p.waitForTimeout(100);
s = await st();
ok(s.activa === 't13' && s.activaVisible && s.cabe, 'elegir en «Más» activa la pestaña y la deja a la vista', s);
await p.setViewportSize({ width: 700, height: 600 }); await p.waitForTimeout(150);
const n = (await st()).vis; s = await st();
ok(s.activaVisible && s.cabe && n < 10, 'al angostar se pliegan más y la activa sigue a la vista', s);
await p.setViewportSize({ width: 1900, height: 600 }); await p.waitForTimeout(150);
s = await st();
ok(s.vis === 14 && !s.mas, 'al ensanchar regresan todas y «Más» se oculta', s);
await p.click('.ox-tab-file'); await p.waitForTimeout(250);
r = await p.evaluate(() => { const q = document.querySelector('.ox-backstage').getBoundingClientRect(); return [q.width, q.height, innerWidth, innerHeight]; });
ok(r[0] === r[2] && r[1] === r[3], 'el menú de aplicación cubre toda la ventana', r);
await p.click('.ox-bs-item'); await p.waitForTimeout(100);
r = await p.evaluate(() => [hechos, app.backstage.isOpen]);
ok(r[0].includes('algo') && !r[1], 'al elegir en el menú se cierra y ejecuta', r);
ok(errores.length === 0, 'sin errores ni avisos en consola', errores);
await b.close();
console.log(`${total - fallas}/${total}`);
process.exit(fallas ? 1 : 0);
