// Arma src/office/induxsoft.office.js y .css juntando src/office/js/*.js y src/office/css/*.css (en orden de nombre),
// regenera los íconos y escribe src/office/precache.json. Sin dependencias: node tools/office-build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const of = (...p) => path.join(raiz, 'src/office', ...p);
execFileSync(process.execPath, [path.join(raiz, 'tools/office-icons.mjs')], { stdio: 'inherit' });
const junta = (dir, ext) => fs.readdirSync(of(dir)).filter((f) => f.endsWith(ext)).sort()
  .map((f) => `/* ===== src/office/${dir}/${f} ===== */\n` + fs.readFileSync(of(dir, f), 'utf8').trimEnd() + '\n').join('\n');
const aviso = '/* Generado por tools/office-build.mjs desde src/office/js y src/office/css: no editar aquí. */\n';
fs.writeFileSync(of('induxsoft.office.js'), aviso + junta('js', '.js'));
fs.writeFileSync(of('induxsoft.office.css'), aviso + junta('css', '.css'));
const ver = (fs.readFileSync(of('js/00-core.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1];
fs.writeFileSync(of('precache.json'), JSON.stringify({ version: ver, files: ['induxsoft.office.js', 'induxsoft.office.css'],
  // Si la app usa tablas o exporta a Excel, también estos (rutas relativas a src/office/):
  withTables: ['../js/induxsoft.controls.editable.js', '../js/induxsoft.controls.excel.js'] }, null, 2) + '\n');
for (const f of ['induxsoft.office.js', 'induxsoft.office.css']) console.log(f, fs.statSync(of(f)).size, 'bytes');
