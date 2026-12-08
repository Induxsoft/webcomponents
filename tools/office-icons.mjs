// Íconos de InduxsoftOffice.
//   node tools/office-icons.mjs --fluent <carpeta icons de @fluentui/svg-icons>   copia los SVG de mapa.json a src/office/icons/
//   node tools/office-icons.mjs                                                  solo regenera src/office/js/10-icons.js
// Los SVG propios (sin equivalente en Fluent) se ponen directo en src/office/icons/<nombre>.svg, viewBox 0 0 20 20.
import fs from 'node:fs';
import path from 'node:path';
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(raiz, 'src/office/icons');
const mapa = JSON.parse(fs.readFileSync(path.join(dir, 'mapa.json'), 'utf8'));
const i = process.argv.indexOf('--fluent');
if (i > 0) {
  const fuente = process.argv[i + 1];
  for (const [nombre, f] of Object.entries(mapa)) {
    if (nombre.startsWith('_')) continue;
    const svg = fs.readFileSync(path.join(fuente, `${f}_20_regular.svg`), 'utf8')
      .replace(/ width="20" height="20"/, '').replace(/ fill="none"/, '').trim();
    fs.writeFileSync(path.join(dir, `${nombre}.svg`), svg + '\n');
  }
}
const nombres = fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
let js = '/* Generado por tools/office-icons.mjs: no editar. Íconos basados en Fluent UI System Icons (MIT, Microsoft); ver src/office/icons/LICENSE. */\n';
js += '(function () {\n    \'use strict\';\n    if (!window.InduxsoftOffice) return;\n    InduxsoftOffice.icons.add({\n';
js += nombres.map((f) => {
  const svg = fs.readFileSync(path.join(dir, f), 'utf8').trim().replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg" ?/, '').replace(/\s+/g, ' ');
  return `        ${JSON.stringify(f.slice(0, -4))}: ${JSON.stringify(svg)}`;
}).join(',\n');
js += '\n    });\n})();\n';
fs.writeFileSync(path.join(raiz, 'src/office/js/10-icons.js'), js);
console.log(`${nombres.length} íconos -> src/office/js/10-icons.js`);
