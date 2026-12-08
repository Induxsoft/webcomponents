// Capturas de la galería: node tests/office/captura.mjs [salida] [consulta…]
// Toma escritorio 1366×768 y 1920×1080 en claro y oscuro (o lo que se pida) y lista los errores de consola.
// Requiere Playwright global (NODE_PATH=$(npm root -g)).
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const salida = process.argv[2] || path.join(raiz, 'tests/office/out');
fs.mkdirSync(salida, { recursive: true });
const casos = process.argv.slice(3).length ? process.argv.slice(3).map((c) => {
  const [nombre, w, h, consulta] = c.split(':'); return { nombre, w: +w, h: +h, consulta: consulta || '' };
}) : [
  { nombre: 'claro-1366', w: 1366, h: 768, consulta: 'theme=claro' },
  { nombre: 'oscuro-1366', w: 1366, h: 768, consulta: 'theme=oscuro' },
  { nombre: 'claro-1920', w: 1920, h: 1080, consulta: 'theme=claro' },
  { nombre: 'oscuro-1920', w: 1920, h: 1080, consulta: 'theme=oscuro' }
];
const b = await chromium.launch();
let errores = 0;
for (const c of casos) {
  const p = await b.newPage({ viewport: { width: c.w, height: c.h } });
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { console.log(`[${c.nombre}] ${m.type()}: ${m.text()}`); if (m.type() === 'error') errores++; } });
  p.on('pageerror', (e) => { console.log(`[${c.nombre}] pageerror: ${e.message}`); errores++; });
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('file://' + path.join(raiz, 'examples/office/index.html') + (c.consulta ? '?' + c.consulta.replace(/,/g, '&') : ''));
  await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(salida, c.nombre + '.png') });
  await p.close();
}
await b.close();
console.log(`capturas en ${salida}; errores: ${errores}`);
process.exitCode = errores ? 1 : 0;
