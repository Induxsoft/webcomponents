// Capturas del shell: NODE_PATH=$(npm root -g) node tests/office/shell/capturas.mjs [salida]
// Vista normal, Archivo › Inicio, Archivo › Opciones, diálogo modal, confirmación y modo táctil,
// en 1366×768 y 1920×1080, claro y oscuro. Lista los errores de consola.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const aqui = path.dirname(new URL(import.meta.url).pathname);
const raiz = path.resolve(aqui, '../../..');
const salida = process.argv[2] || path.join(aqui, 'capturas');
fs.mkdirSync(salida, { recursive: true });

const vistas = {
  normal: async () => {},
  'archivo-inicio': async (p) => { await p.evaluate(() => app.backstage.open('inicio')); },
  'archivo-opciones': async (p) => { await p.evaluate(() => app.backstage.open('opciones')); },
  dialogo: async (p) => { await p.evaluate(() => { app.commands.run('demo.dialogos'); }); },
  confirmar: async (p) => { await p.evaluate(() => { app.commands.run('demo.confirm'); }); },
  'no-modal-avance': async (p) => {
    await p.evaluate(() => {
      app.documents.setDirty('doc-1', true);
      app.panes.show('bitacora');
      app.commands.run('demo.nomodal');
      app.statusbar.progress('descarga', { value: 45, max: 100, label: 'Descargando comprobantes' });
      app.statusbar.message('Se descargaron 120 comprobantes', { kind: 'ok', timeout: 0 });
    });
  },
  atajos: async (p) => { await p.keyboard.press('Control+/'); }
};
const b = await chromium.launch();
let errores = 0;
for (const [w, h] of [[1366, 768], [1920, 1080]]) {
  for (const tema of ['claro', 'oscuro']) {
    for (const dens of ['normal', 'tactil']) {
      for (const [nombre, hacer] of Object.entries(vistas)) {
        if (dens === 'tactil' && !['normal', 'archivo-inicio', 'dialogo'].includes(nombre)) continue;
        if (w === 1920 && ['no-modal-avance', 'atajos'].includes(nombre)) continue;
        const p = await b.newPage({ viewport: { width: w, height: h } });
        p.on('console', (m) => { if (m.type() === 'error') { console.log(`[${nombre}] ${m.text()}`); errores++; } });
        p.on('pageerror', (e) => { console.log(`[${nombre}] pageerror: ${e.message}`); errores++; });
        await p.addInitScript(() => { try { localStorage.clear(); } catch (e) { } });
        await p.goto('file://' + path.join(raiz, 'examples/office/index.html') + `?theme=${tema}&density=${dens}`);
        await p.waitForFunction(() => document.documentElement.dataset.galeriaLista === '1');
        await p.waitForTimeout(300);
        await hacer(p);
        await p.waitForTimeout(450);
        const archivo = `${nombre}-${tema}${dens === 'tactil' ? '-tactil' : ''}-${w}.png`;
        await p.screenshot({ path: path.join(salida, archivo) });
        await p.close();
      }
    }
  }
}
await b.close();
console.log(`capturas en ${salida}; errores de consola: ${errores}`);
process.exitCode = errores ? 1 : 0;
