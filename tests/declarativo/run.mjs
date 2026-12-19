#!/usr/bin/env node
// Pruebas de la captura declarativa de edit-table (form-associated, columnas Lookup y formula) con
// src/demo-declarativo.html, que no tiene JS propio.
//
//   node tests/declarativo/run.mjs [--verbose]
//
// Requisitos: puppeteer-core (no es dependencia del repo; p. ej. `npm i --prefix /tmp/wc-test puppeteer-core`) y un
// Chrome. Variables: WC_TEST_DIR (carpeta con node_modules/puppeteer-core, def. /tmp/wc-test), CHROME (def.
// /usr/bin/google-chrome). No sale nada a la red: el origen ficticio http://wc.test sirve el repo y simula
// /demo/productos (búsqueda) y /demo/guardar (recibe el POST del formulario).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(AQUI, '../..');
const VERBOSE = process.argv.includes('--verbose');

function cargarPuppeteer()
{
  const intentos = [import.meta.url, path.join(process.env.WC_TEST_DIR || '/tmp/wc-test', 'x.js')];
  for (const base of intentos) { try { return createRequire(base)('puppeteer-core'); } catch (e) { } }
  console.error('No se encontró puppeteer-core. Instálalo: npm i --prefix /tmp/wc-test puppeteer-core');
  process.exit(2);
}
const puppeteer = cargarPuppeteer();
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';

const PRODUCTOS = [
  { codigo: 'P001', descripcion: 'Martillo de uña 16 oz', precio1: 120.5, precio2: 110 },
  { codigo: 'P002', descripcion: 'Desarmador plano 1/4"', precio1: 45.9, precio2: 40 },
  { codigo: 'TOR-14', descripcion: 'Tornillo hexagonal 1/4', precio1: 2.15, precio2: 2 },
  { codigo: 'TOR-38', descripcion: 'Tornillo hexagonal 3/8', precio1: 3.4, precio2: 3 },
  { codigo: 'TUE-14', descripcion: 'Tuerca hexagonal 1/4', precio1: 0.95, precio2: 0.9 },
];
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };

const busquedas = [];

// Documento del motor (read de una venta): renglones con la referencia producto como objeto.
const RENGLONES_MOTOR = [
  { sys_pk: 11, sys_guid: 'a'.repeat(32), producto: { sys_pk: 1, codigo: 'P001', descripcion: 'Martillo de uña 16 oz', precio1: 120.5, peso: 0.5 }, cantidad: 2, precio: 120.5, importe: 241 },
  { sys_pk: 12, sys_guid: 'b'.repeat(32), producto: { sys_pk: 3, codigo: 'TOR-14', descripcion: 'Tornillo hexagonal 1/4', precio1: 2.15, peso: 1.5 }, cantidad: 10, precio: 2.15, importe: 21.5 },
];
const attr = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const PAGINA_ANIDADA = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<script src="/src/js/induxsoft.controls.js"></script><script src="/src/js/induxsoft.controls.editable.js"></script>
<style>edit-table{display:block;width:100%;min-height:8rem}</style></head><body>
<form id="venta" method="post" action="/demo/guardar">
<input name="folio" value="V2-000020">
<edit-table id="renglones" name="renglones" shadow-mode="open" data-form-format="dotted" data-form-fields="producto.codigo,cantidad,precio"
  data="${attr(JSON.stringify(RENGLONES_MOTOR))}">
<edit-thead><edit-tr>
<edit-th field="producto.codigo" type="Lookup" width="9rem" data-source="/demo/productos-ref?q=@search" data-key="codigo" data-text="descripcion"
  data-fill="producto.sys_pk:sys_pk,producto.descripcion:descripcion,producto.peso:peso,precio:precio1">Producto</edit-th>
<edit-th field="producto.descripcion" type="NoEditable">Descripción</edit-th>
<edit-th field="cantidad" type="Number" default="1">Cantidad</edit-th>
<edit-th field="precio" type="Number">Precio</edit-th>
<edit-th field="importe" type="Number" formula="round(cantidad * precio, 2)" summary="sum">Importe</edit-th>
<edit-th field="calc.peso" type="Number" formula="cantidad * producto.peso">Peso</edit-th>
</edit-tr></edit-thead></edit-table>
<button type="submit">Guardar</button></form></body></html>`;
let envios = [];

async function nuevaPagina(browser, { forzarAbierto = true } = {})
{
  const page = await browser.newPage();
  // Solo pruebas: shadow DOM abierto para leer celdas (igual que tests/lib/navegador.js del banco).
  // Con forzarAbierto=false se usa el atributo shadow-mode="open" de la página.
  if (forzarAbierto) await page.evaluateOnNewDocument(() => {
    const orig = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (init) { return orig.call(this, Object.assign({}, init, { mode: 'open' })); };
  });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== 'http://wc.test') return req.abort();
    if (u.pathname === '/demo/productos')
    {
      const q = (u.searchParams.get('q') || '').toLowerCase();
      busquedas.push(q);
      const r = PRODUCTOS.filter(p => p.codigo.toLowerCase().includes(q) || p.descripcion.toLowerCase().includes(q));
      return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(r) });
    }
    if (u.pathname === '/demo/guardar')
    {
      envios.push({ method: req.method(), body: req.postData() || '' });
      return req.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><p>guardado</p>' });
    }
    if (u.pathname === '/demo/productos-ref')
    {
      // Registros como los de buscar-producto del motor (con sys_pk y peso).
      const q = (u.searchParams.get('q') || '').toLowerCase();
      busquedas.push(q);
      const r = PRODUCTOS.map((p, i) => ({ sys_pk: i + 1, codigo: p.codigo, descripcion: p.descripcion, precio1: p.precio1, peso: (i + 1) / 2 }))
        .filter(p => p.codigo.toLowerCase().includes(q) || p.descripcion.toLowerCase().includes(q));
      return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(r) });
    }
    if (u.pathname === '/demo/anidado.html') return req.respond({ status: 200, contentType: TIPOS['.html'], body: PAGINA_ANIDADA });
    if (u.pathname === '/demo/select.html')
    {
      const html = '<!doctype html><meta charset=utf-8><script src="/src/js/induxsoft.controls.js"></script><script src="/src/js/induxsoft.controls.editable.js"></script>'
        + '<form id="venta"><edit-table id="renglones" name="filas" data=\'[{"n":"x","e":1},{"n":"y","e":"2"}]\'><edit-thead><edit-tr><edit-th field="n" type="Text">N</edit-th>'
        + '<edit-th field="e" type="Select" show-option-text="true" options=\'{"1":"Activo","2":"Baja"}\'>Estado</edit-th><edit-th field="s" type="Select" options=\'{"1":"Uno"}\'>Sin</edit-th></edit-tr></edit-thead></edit-table></form>';
      return req.respond({ status: 200, contentType: TIPOS['.html'], body: html });
    }
    if (u.pathname === '/demo/botones.html')
    {
      // La misma página con row-buttons (botones visibles de agregar y quitar renglón).
      const html = fs.readFileSync(path.join(REPO, 'src/demo-declarativo.html'), 'utf8')
        .replace('<edit-table id="renglones"', '<edit-table id="renglones" row-buttons="true"')
        .replace('field="producto" type="Lookup"', 'field="producto" type="Lookup" empty-search="true"')
        .replaceAll('src="js/', 'src="/src/js/');
      return req.respond({ status: 200, contentType: TIPOS['.html'], body: html });
    }
    if (u.pathname === '/demo/solo-editable.html')
    {
      // La misma tabla sin induxsoft.controls.js: el Lookup resuelve sin lista (coincidencia exacta o única).
      const html = fs.readFileSync(path.join(REPO, 'src/demo-declarativo.html'), 'utf8')
        .replace('<script src="js/induxsoft.controls.js"></script>', '')
        .replaceAll('src="js/', 'src="/src/js/');
      return req.respond({ status: 200, contentType: TIPOS['.html'], body: html });
    }
    const f = path.join(REPO, decodeURIComponent(u.pathname));
    if (f.startsWith(REPO) && fs.existsSync(f) && fs.statSync(f).isFile())
      return req.respond({ status: 200, contentType: TIPOS[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    return req.respond({ status: 404, body: 'no existe' });
  });
  page.on('pageerror', e => console.log('  [pageerror]', e.message));
  page.on('console', m => { if (VERBOSE || m.type() === 'error') console.log('  [console.' + m.type() + ']', m.text()); });
  return page;
}

const resultados = [];
async function prueba(nombre, fn)
{
  try { await fn(); resultados.push([nombre, true]); console.log('ok    ' + nombre); }
  catch (e) { resultados.push([nombre, false]); console.log('FALLA ' + nombre + '\n      ' + (e && e.message)); }
}
function igual(a, b, msg)
{
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error((msg ? msg + ': ' : '') + 'se esperaba ' + y + ' y llegó ' + x);
}
function ok(c, msg) { if (!c) throw new Error(msg || 'condición falsa'); }
const espera = (ms) => new Promise(r => setTimeout(r, ms));
async function esperar(page, fn, arg, ms = 3000)
{
  await page.waitForFunction(fn, { timeout: ms, polling: 25 }, arg);
}

// Helpers dentro de la página.
const T = () => document.getElementById('renglones');
async function datos(page) { return page.evaluate(() => JSON.parse(JSON.stringify(document.getElementById('renglones').DataArray))); }
async function celda(page, fila, col)
{
  return page.evaluate((f, c) => {
    const t = document.getElementById('renglones');
    const tr = t.shadowRoot.querySelector('tbody').rows[f];
    const td = tr && tr.querySelectorAll('td:not(.et-sel-col)')[c];
    return td ? td.textContent.trim() : null;
  }, fila, col);
}
async function clicCelda(page, fila, col)
{
  const box = await page.evaluate((f, c) => {
    const t = document.getElementById('renglones');
    const td = t.shadowRoot.querySelector('tbody').rows[f].querySelectorAll('td:not(.et-sel-col)')[c];
    td.scrollIntoView({ block: 'center' });
    const r = td.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, fila, col);
  await page.mouse.click(box.x, box.y);
  await espera(60);
}
async function teclear(page, texto) { await page.keyboard.type(texto, { delay: 15 }); }
async function formData(page) { return page.evaluate(() => [...new FormData(document.getElementById('venta')).entries()]); }

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--lang=es-MX'] });
try
{
  // ---------- motor de fórmulas (sin DOM)
  {
    const page = await nuevaPagina(browser);
    await page.goto('http://wc.test/src/demo-declarativo.html');
    await prueba('Formula: aritmética, precedencia, round y funciones', async () => {
      const r = await page.evaluate(() => {
        const F = EditTable.Formula, f = { cantidad: '3', precio: 120.5, desc: '10', vacio: '', texto: 'abc', miles: '1,234.50' };
        return [
          F.evaluate('cantidad*precio', f), F.evaluate('cantidad * precio * (1 - desc/100)', f), F.evaluate('round(1.005, 2)', f),
          F.evaluate('round(2.5)', f), F.evaluate('round(-2.5)', f), F.evaluate('-cantidad + +2', f), F.evaluate('10 % 4', f),
          F.evaluate('min(cantidad, 2, 5) + max(1, 7)', f), F.evaluate('abs(-3) + floor(2.7) + ceil(2.1)', f),
          F.evaluate('vacio * 2 + texto', f), F.evaluate('miles * 2', f), F.evaluate('1/0', f), F.evaluate('0.1 + 0.2', f),
          F.evaluate('CANTIDAD * 2', f), F.evaluate('1.5e2', f), F.compile('round(cantidad*precio, 2)').fields,
        ];
      });
      igual(r, [361.5, 325.35, 1.01, 3, -3, -1, 2, 9, 8, 0, 2469, '', 0.3, 6, 150, ['cantidad', 'precio']]);
    });
    await prueba('Formula: rechaza código (sin eval) y no lee propiedades heredadas', async () => {
      const r = await page.evaluate(() => {
        const err = (s) => { try { EditTable.Formula.compile(s); return 'aceptada'; } catch (e) { return 'error'; } };
        return [err('alert(1)'), err('a;b'), err('a.'), err('a[0]'), err('"x"'), err('a=1'), err('(1+2'), err('1 2'), err('`x`'),
          err('constructor.constructor("x")()'), err('round(1,'),
          EditTable.Formula.evaluate('constructor + __proto__ + toString', {}), window.__pwn === undefined];
      });
      igual(r, ['error', 'error', 'error', 'error', 'error', 'error', 'error', 'error', 'error', 'error', 'error', 0, true]);
    });
    await prueba('Formula: identificadores con ruta (producto.precio1) y sin heredadas en la ruta', async () => {
      const r = await page.evaluate(() => {
        const F = EditTable.Formula, f = { cantidad: 2, producto: { precio1: '10.5', Peso: 3 }, x: null };
        const err = (s) => { try { F.compile(s); return 'aceptada'; } catch (e) { return 'error'; } };
        return [F.evaluate('cantidad * producto.precio1', f), F.evaluate('PRODUCTO.peso + 1', f), F.evaluate('x.y + producto.nada', f),
          F.evaluate('producto.constructor + __proto__.x + producto.__proto__', f), F.compile('round(cantidad*producto.precio1, 2)').fields,
          err('a.b'), err('a.b.c'), err('.a'), err('a..b'), err('a.5'), err('a.b(1)')];
      });
      igual(r, [21, 4, 0, 0, ['cantidad', 'producto.precio1'], 'aceptada', 'aceptada', 'error', 'error', 'error', 'error']);
    });
    await page.close();
  }

  // ---------- shadow-mode
  await prueba('shadow-mode: cerrado por omisión, abierto con shadow-mode="open"', async () => {
    const pg = await nuevaPagina(browser, { forzarAbierto: false });
    await pg.goto('http://wc.test/src/demo-declarativo.html');
    await esperar(pg, () => document.getElementById('renglones')?._f1Inicializada === true);
    const r = await pg.evaluate(() => new Promise(res => {
      const a = document.getElementById('renglones').shadowRoot;
      const t = document.createElement('edit-table');
      t.setAttribute('shadow-mode', 'open');
      t.innerHTML = '<edit-thead><edit-tr><edit-th field="a">A</edit-th></edit-tr></edit-thead>';
      document.body.appendChild(t);
      setTimeout(() => res([a === null, !!t.shadowRoot && t.shadowRoot.mode]), 50);
    }));
    igual(r, [true, 'open']);
    await pg.close();
  });

  // ---------- documento del motor con referencias anidadas (producto como objeto)
  {
    const pa = await nuevaPagina(browser, { forzarAbierto: false });
    await pa.goto('http://wc.test/demo/anidado.html');
    await esperar(pa, () => document.getElementById('renglones')?._f1Inicializada === true);
    await pa.evaluate(() => {
      window.__ev = [];
      document.getElementById('venta').addEventListener('rowchange', e => window.__ev.push({ index: e.detail.index, field: e.detail.field,
        importe: e.detail.row?.importe, codigo: e.detail.row?.producto?.codigo, mismo: e.detail.row === e.target.DataArray[e.detail.index] }));
    });
    const ev = async (borrar = true) => pa.evaluate((b) => { const r = window.__ev.slice(); if (b) window.__ev.length = 0; return r; }, borrar);

    await prueba('Rutas: carga renglones con producto como objeto y pinta producto.codigo y producto.descripcion', async () => {
      igual([await celda(pa, 0, 0), await celda(pa, 0, 1), await celda(pa, 1, 0), await celda(pa, 1, 1)],
        ['P001', 'Martillo de uña 16 oz', 'TOR-14', 'Tornillo hexagonal 1/4']);
      const d = await datos(pa);
      igual([d.length, d[0].calc, d[1].calc], [2, { peso: 1 }, { peso: 15 }], 'formula con ruta en el destino y en la expresión');
    });

    await prueba('Rutas: dotted con data-form-fields envía renglones.N.producto.codigo (sin perder la referencia)', async () => {
      const m = Object.fromEntries(await formData(pa));
      igual([m['renglones.0.producto.codigo'], m['renglones.0.cantidad'], m['renglones.0.precio'], m['renglones.1.producto.codigo'], m['renglones.1.cantidad']],
        ['P001', '2', '120.5', 'TOR-14', '10']);
      ok(!Object.keys(m).some(k => /^renglones\.\d+\.producto$/.test(k)), 'producto no va como JSON en texto');
    });

    await prueba('Rutas: navegar por las celdas sin cambiar nada no dispara rowchange ni cambia los datos', async () => {
      const antes = await datos(pa);
      await clicCelda(pa, 0, 0); await clicCelda(pa, 0, 2); await clicCelda(pa, 1, 3); await clicCelda(pa, 1, 1);
      await pa.keyboard.press('ArrowUp'); await espera(80);
      igual(await ev(), []);
      igual(await datos(pa), antes);
    });

    await prueba('Rutas: editar cantidad recalcula las fórmulas y emite rowchange {index,row,field}', async () => {
      await clicCelda(pa, 1, 2);
      await teclear(pa, '4');
      await pa.keyboard.press('Enter');
      await esperar(pa, () => document.getElementById('renglones').DataArray[1]?.importe === 8.6);
      await espera(50);
      const e = await ev();
      igual(e, [{ index: 1, field: 'cantidad', importe: 8.6, codigo: 'TOR-14', mismo: true }]);
      igual((await datos(pa))[1].calc, { peso: 6 });
      igual((await datos(pa))[1].producto, RENGLONES_MOTOR[1].producto, 'la referencia sigue entera');
    });

    await prueba('Rutas: Lookup cambia la referencia, llena rutas (data-fill) y deja el objeto solo con lo nuevo', async () => {
      busquedas.length = 0;
      await clicCelda(pa, 0, 0);
      await teclear(pa, 'p002');
      await pa.keyboard.press('Enter');
      await esperar(pa, () => document.getElementById('renglones').DataArray[0]?.producto?.codigo === 'P002');
      await espera(80);
      const d = (await datos(pa))[0];
      igual(d.producto, { sys_pk: 2, codigo: 'P002', descripcion: 'Desarmador plano 1/4"', peso: 1 }, 'sin precio1 ni datos del P001');
      igual([d.precio, d.importe, d.calc, d.sys_pk], [45.9, 91.8, { peso: 2 }, 11]);
      igual(await celda(pa, 0, 1), 'Desarmador plano 1/4"');
      const e = await ev();
      igual(e, [{ index: 0, field: 'producto.codigo', importe: 91.8, codigo: 'P002', mismo: true }], 'un solo rowchange por elección');
    });

    await prueba('Rutas: fila nueva con Lookup crea el objeto producto', async () => {
      await clicCelda(pa, 1, 0);
      await pa.keyboard.press('ArrowDown');
      await espera(80);
      await teclear(pa, 'tue-14');
      await pa.keyboard.press('Enter');
      await esperar(pa, () => document.getElementById('renglones').DataArray[2]?.producto?.codigo === 'TUE-14');
      await espera(50);
      const d = (await datos(pa))[2];
      igual([d.producto, d.cantidad, d.precio, d.importe], [{ codigo: 'TUE-14', sys_pk: 5, descripcion: 'Tuerca hexagonal 1/4', peso: 2.5 }, '1', 0.95, 0.95]);
      await ev();
    });

    await prueba('Rutas: guardar (POST dotted) lleva los 3 renglones con producto.codigo', async () => {
      envios = [];
      await Promise.all([pa.waitForNavigation(), pa.evaluate(() => document.getElementById('venta').requestSubmit())]);
      igual(envios.length, 1);
      const b = new URLSearchParams(envios[0].body);
      igual([b.get('renglones.0.producto.codigo'), b.get('renglones.0.precio'), b.get('renglones.1.producto.codigo'), b.get('renglones.1.cantidad'),
        b.get('renglones.2.producto.codigo'), b.has('renglones.3.producto.codigo'), b.has('renglones.0.importe')],
        ['P002', '45.9', 'TOR-14', '4', 'TUE-14', false, false]);
    });
    await pa.close();
  }

  // ---------- rutas: json, dotted sin data-form-fields, editar-reenviar sin tocar, Lookup vacío
  {
    const pb = await nuevaPagina(browser, { forzarAbierto: false });
    await pb.goto('http://wc.test/demo/anidado.html');
    await esperar(pb, () => document.getElementById('renglones')?._f1Inicializada === true);

    await prueba('Rutas: abrir y reenviar sin cambios conserva los renglones (el defecto de V12)', async () => {
      envios = [];
      await Promise.all([pb.waitForNavigation(), pb.evaluate(() => document.getElementById('venta').requestSubmit())]);
      const b = new URLSearchParams(envios[0].body);
      igual([b.get('renglones.0.producto.codigo'), b.get('renglones.1.producto.codigo'), b.get('renglones.1.precio')], ['P001', 'TOR-14', '2.15']);
      await pb.goto('http://wc.test/demo/anidado.html');
      await esperar(pb, () => document.getElementById('renglones')?._f1Inicializada === true);
    });

    await prueba('Rutas: dotted sin data-form-fields aplana objetos (renglones.0.producto.sys_pk)', async () => {
      const m = await pb.evaluate(() => { const t = document.getElementById('renglones'); t.removeAttribute('data-form-fields');
        return Object.fromEntries(new FormData(document.getElementById('venta'))); });
      igual([m['renglones.0.producto.sys_pk'], m['renglones.0.producto.codigo'], m['renglones.0.calc.peso'], m['renglones.1.sys_guid'], 'renglones.0.producto' in m],
        ['1', 'P001', '1', 'b'.repeat(32), false]);
    });

    await prueba('Rutas: json envía objetos anidados; data-form-fields con rutas arma el objeto', async () => {
      const r = await pb.evaluate(() => { const t = document.getElementById('renglones'), f = document.getElementById('venta');
        t.setAttribute('data-form-format', 'json');
        const todo = JSON.parse(new FormData(f).get('renglones'));
        t.setAttribute('data-form-fields', 'producto.codigo,cantidad');
        const corto = JSON.parse(new FormData(f).get('renglones'));
        return { p0: todo[0].producto, c0: todo[0].calc, corto }; });
      igual(r, { p0: RENGLONES_MOTOR[0].producto, c0: { peso: 1 }, corto: [{ sys_pk: 11, producto: { codigo: 'P001' }, cantidad: 2 }, { sys_pk: 12, producto: { codigo: 'TOR-14' }, cantidad: 10 }] });
    });

    await prueba('Rutas: Lookup vaciado quita el renglón del envío (la referencia queda sin datos)', async () => {
      await pb.evaluate(() => { const t = document.getElementById('renglones'); t.setAttribute('data-form-format', 'dotted');
        t.setAttribute('data-form-fields', 'producto.codigo,cantidad,precio'); });
      await clicCelda(pb, 1, 0);
      await pb.keyboard.press('Delete');
      await espera(50);
      await pb.keyboard.press('Enter'); await espera(50);
      // Si Delete no borró, se edita a vacío.
      if ((await datos(pb))[1].producto?.codigo) { await pb.keyboard.press('Backspace'); await pb.keyboard.press('Enter'); }
      await esperar(pb, () => (document.getElementById('renglones').DataArray[1]?.producto?.codigo ?? '') === '');
      const d = (await datos(pb))[1];
      igual(d.producto, { codigo: '' });
      const m = Object.fromEntries(await formData(pb));
      // El renglón conserva cantidad y precio: se envía sin código (el motor lo descarta, así se quita un renglón).
      igual([m['renglones.1.producto.codigo'], m['renglones.0.producto.codigo']], ['', 'P001']);
    });
    await pb.close();
  }

  // ---------- llave de la fila (sys_pk) aunque data-form-fields no la liste
  {
    const pk = await nuevaPagina(browser, { forzarAbierto: false });
    await pk.goto('http://wc.test/demo/anidado.html');
    await esperar(pk, () => document.getElementById('renglones')?._f1Inicializada === true);
    // Fila nueva (sin sys_pk), capturada con el Lookup como lo haría el usuario.
    await clicCelda(pk, 1, 0);
    await pk.keyboard.press('ArrowDown');
    await espera(80);
    await teclear(pk, 'tue-14');
    await pk.keyboard.press('Enter');
    await esperar(pk, () => document.getElementById('renglones').DataArray[2]?.producto?.codigo === 'TUE-14');
    await espera(50);

    await prueba('Llave: POST dotted con data-form-fields sin sys_pk lleva renglones.N.sys_pk; la fila nueva no', async () => {
      envios = [];
      await Promise.all([pk.waitForNavigation(), pk.evaluate(() => document.getElementById('venta').requestSubmit())]);
      igual(envios.length, 1);
      const b = new URLSearchParams(envios[0].body);
      igual([b.get('renglones.0.sys_pk'), b.get('renglones.1.sys_pk'), b.has('renglones.2.sys_pk'), b.get('renglones.2.producto.codigo'),
        b.has('renglones.0.sys_guid'), b.has('renglones.0.producto.sys_pk')],
        ['11', '12', false, 'TUE-14', false, false]);
      await pk.goBack();
      await esperar(pk, () => document.getElementById('renglones')?._f1Inicializada === true);
    });

    await pk.goto('http://wc.test/demo/anidado.html');
    await esperar(pk, () => document.getElementById('renglones')?._f1Inicializada === true);
    await clicCelda(pk, 1, 0);
    await pk.keyboard.press('ArrowDown');
    await espera(80);
    await teclear(pk, 'p002');
    await pk.keyboard.press('Enter');
    await esperar(pk, () => document.getElementById('renglones').DataArray[2]?.producto?.codigo === 'P002');
    await espera(50);

    await prueba('Llave: POST json con data-form-fields sin sys_pk lleva sys_pk en cada renglón guardado; la fila nueva no', async () => {
      await pk.evaluate(() => document.getElementById('renglones').setAttribute('data-form-format', 'json'));
      envios = [];
      await Promise.all([pk.waitForNavigation(), pk.evaluate(() => document.getElementById('venta').requestSubmit())]);
      const r = JSON.parse(new URLSearchParams(envios[0].body).get('renglones'));
      igual(r.map(x => [x.sys_pk, x.producto.codigo, 'sys_pk' in x]), [[11, 'P001', true], [12, 'TOR-14', true], [undefined, 'P002', false]]);
      igual(Object.keys(r[0]), ['sys_pk', 'producto', 'cantidad', 'precio']);
    });

    await pk.goto('http://wc.test/demo/anidado.html');
    await esperar(pk, () => document.getElementById('renglones')?._f1Inicializada === true);

    await prueba('Llave: data-form-key="" la desactiva, data-form-key y key eligen otra; listada no se repite', async () => {
      const r = await pk.evaluate(() => {
        const t = document.getElementById('renglones'), f = document.getElementById('venta');
        const fd = () => Object.fromEntries(new FormData(f));
        const res = {};
        t.setAttribute('data-form-key', ''); res.sin = 'renglones.0.sys_pk' in fd();
        t.setAttribute('data-form-key', 'sys_guid'); const a = fd(); res.guid = [a['renglones.0.sys_guid'] === 'a'.repeat(32), 'renglones.0.sys_pk' in a];
        t.removeAttribute('data-form-key'); t.setAttribute('key', 'producto.sys_pk'); const b = fd();
        res.key = [b['renglones.1.producto.sys_pk'], 'renglones.1.sys_pk' in b];
        t.removeAttribute('key'); t.setAttribute('data-form-fields', 'sys_pk,producto.codigo');
        res.listada = new FormData(f).getAll('renglones.0.sys_pk');
        t.removeAttribute('data-form-fields'); res.todos = fd()['renglones.1.sys_pk'];
        return res; });
      igual(r, { sin: false, guid: [true, false], key: ['3', false], listada: ['11'], todos: '12' });
    });
    await pk.close();
  }

  // ---------- captura completa en la página declarativa
  const page = await nuevaPagina(browser);
  await page.goto('http://wc.test/src/demo-declarativo.html');
  await esperar(page, () => document.getElementById('renglones')?._f1Inicializada === true);

  await prueba('Carga: form-associated, una fila vacía para capturar y nada que enviar', async () => {
    const r = await page.evaluate(() => {
      const t = document.getElementById('renglones'), f = document.getElementById('venta');
      return { fa: EditTable.formAssociated === true, enForm: t.form === f, enElements: [...f.elements].includes(t),
        features: ['form', 'lookup', 'formula'].every(x => EditTable.features.includes(x)),
        filas: t.DataArray.length, envia: t.FormRows, lookupEnColumns: t.Columns[0].type, importeRO: t.Columns[4].readonly };
    });
    igual(r, { fa: true, enForm: true, enElements: true, features: true, filas: 1, envia: [], lookupEnColumns: 'Text', importeRO: 'true' });
    const fd = await formData(page);
    ok(!fd.some(([k]) => k.startsWith('renglones')), 'no debe enviar renglones vacíos: ' + JSON.stringify(fd));
  });

  await prueba('Lookup: código exacto + Enter elige sin lista y copia data-fill; fórmula al día', async () => {
    busquedas.length = 0;
    await clicCelda(page, 0, 0);
    await teclear(page, 'p001');
    await page.keyboard.press('Enter');
    await esperar(page, () => document.getElementById('renglones').DataArray[0]?.producto === 'P001');
    const d = (await datos(page))[0];
    igual([d.producto, d.descripcion, Number(d.precio), Number(d.cantidad), d.importe], ['P001', 'Martillo de uña 16 oz', 120.5, 1, 120.5]);
    ok(busquedas.includes('p001'), 'la URL lleva @search: ' + JSON.stringify(busquedas));
    await espera(100);
    igual(await celda(page, 0, 0), 'P001');
    igual(await celda(page, 0, 1), 'Martillo de uña 16 oz');
    igual(await celda(page, 0, 4), '$120.50');
  });

  await prueba('Fórmula: cambiar cantidad recalcula importe y el total del pie (summary="sum")', async () => {
    await clicCelda(page, 0, 2);
    await teclear(page, '3');
    await page.keyboard.press('Enter');
    await esperar(page, () => document.getElementById('renglones').DataArray[0]?.importe === 361.5);
    await espera(80);
    igual(await celda(page, 0, 4), '$361.50');
    const pie = await page.evaluate(() => [...document.getElementById('renglones').shadowRoot.querySelector('tfoot').rows[0].cells].map(c => c.textContent.trim()));
    ok(pie.includes('$361.50'), 'total en el pie: ' + JSON.stringify(pie));
  });

  await prueba('Lookup: texto con varios resultados abre la lista (input-key) y se elige con el teclado', async () => {
    // Fila nueva: flecha abajo en la última fila (AutoAddRow).
    await clicCelda(page, 0, 0);
    await page.keyboard.press('ArrowDown');
    await espera(80);
    igual((await datos(page)).length, 2, 'AutoAddRow agrega la fila 2');
    await teclear(page, 'tor');
    await page.keyboard.press('Enter');
    await esperar(page, () => [...document.getElementById('renglones').shadowRoot.querySelectorAll('input-key')].some(ik => ik.IsOpen));
    await espera(250);
    await page.keyboard.press('ArrowDown');
    await espera(80);
    await page.keyboard.press('Enter');
    await esperar(page, () => /^TOR-/.test(document.getElementById('renglones').DataArray[1]?.producto ?? ''));
    const d = (await datos(page))[1];
    ok(d.producto === 'TOR-14' || d.producto === 'TOR-38', 'eligió un tornillo: ' + d.producto);
    const p = PRODUCTOS.find(x => x.codigo === d.producto);
    igual([d.descripcion, Number(d.precio), d.importe], [p.descripcion, p.precio1, p.precio1]);
  });

  await prueba('Lookup: Esc en la lista no cambia la fila ni la celda', async () => {
    const antes = (await datos(page))[1];
    await clicCelda(page, 1, 0);
    await teclear(page, 'tor');   // con una tecla, el editor empieza vacío y reemplaza el texto
    await page.keyboard.press('Enter');
    await esperar(page, () => [...document.getElementById('renglones').shadowRoot.querySelectorAll('input-key')].some(ik => ik.IsOpen));
    await espera(150);
    await page.keyboard.press('Escape');
    await esperar(page, () => ![...document.getElementById('renglones').shadowRoot.querySelectorAll('input-key')].some(ik => ik.IsOpen));
    await espera(100);
    igual((await datos(page))[1], antes);
    igual(await celda(page, 1, 0), antes.producto);
  });

  await prueba('Lookup: Enter sin cambiar el texto no vuelve a buscar ni pisa el precio editado', async () => {
    await clicCelda(page, 1, 3);
    await teclear(page, '9');
    await page.keyboard.press('Enter');
    await esperar(page, () => String(document.getElementById('renglones').DataArray[1]?.precio) === '9');
    busquedas.length = 0;
    await clicCelda(page, 1, 0);
    await page.keyboard.press('Enter');   // abre el editor con el valor actual
    await espera(60);
    await page.keyboard.press('Enter');   // confirma sin cambios
    await espera(250);
    igual(busquedas, []);
    const d = (await datos(page))[1];
    igual([String(d.precio), d.importe], ['9', 9]);
  });

  await prueba('Sin límite de renglones: se capturan 6 más (filas nuevas al final)', async () => {
    for (let i = 0; i < 6; i++)
    {
      const n = (await datos(page)).length;
      await clicCelda(page, n - 1, 0);
      await page.keyboard.press('ArrowDown');
      await espera(60);
      await teclear(page, i % 2 ? 'p002' : 'tue-14');
      await page.keyboard.press('Enter');
      await esperar(page, (k) => !!document.getElementById('renglones').DataArray[k]?.producto, n);
    }
    const d = await datos(page);
    igual(d.length, 8);
    igual(d.filter(x => x.producto).length, 8);
    igual((await page.evaluate(() => document.getElementById('renglones').FormRows.length)), 8);
  });

  await prueba('Formulario dotted: FormData y el POST llevan renglones.N.campo; la fila vacía no va', async () => {
    // Una fila vacía al final (AutoAddRow) no se envía.
    const n = (await datos(page)).length;
    await clicCelda(page, n - 1, 0);
    await page.keyboard.press('ArrowDown');
    await espera(80);
    igual((await datos(page)).length, 9);
    const fd = await formData(page);
    const m = Object.fromEntries(fd);
    igual([m['folio'], m['cliente.codigo'], m['renglones.0.producto'], m['renglones.0.cantidad'], m['renglones.0.importe'], m['renglones.0.precio']],
      ['V2-000001', 'C001', 'P001', '3', '361.5', '120.5']);
    ok(m['renglones.7.producto'] && !('renglones.8.producto' in m), 'ocho renglones, sin el vacío');
    envios = [];
    await Promise.all([page.waitForNavigation(), page.evaluate(() => document.getElementById('venta').requestSubmit())]);
    igual(envios.length, 1);
    const body = new URLSearchParams(envios[0].body);
    igual([body.get('renglones.0.producto'), body.get('renglones.0.importe'), body.get('renglones.7.producto'), body.has('renglones.8.producto')],
      ['P001', '361.5', (await Promise.resolve(m['renglones.7.producto'])), false]);
  });

  await page.close();

  // ---------- json, DataArray cambiado desde fuera, disabled, reset
  const p2 = await nuevaPagina(browser);
  await p2.goto('http://wc.test/src/demo-declarativo.html');
  await esperar(p2, () => document.getElementById('renglones')?._f1Inicializada === true);

  await prueba('Formato json: un campo renglones con el JSON; DataArray asignado desde fuera recalcula fórmulas', async () => {
    const r = await p2.evaluate(() => {
      const t = document.getElementById('renglones'), f = document.getElementById('venta');
      t.setAttribute('data-form-format', 'json');
      t.DataArray = [{ producto: 'P002', descripcion: 'Desarmador', cantidad: 2, precio: '45.90' }, { producto: '', cantidad: '1' }];
      t._printRows();
      const fd = new FormData(f);
      return { todos: fd.getAll('renglones').length, json: JSON.parse(fd.get('renglones')), dotted: [...fd.keys()].some(k => k.startsWith('renglones.')) };
    });
    igual(r, { todos: 1, json: [{ producto: 'P002', descripcion: 'Desarmador', cantidad: 2, precio: '45.90', importe: 91.8 }], dotted: false });
    igual(await celda(p2, 0, 4), '$91.80');
  });

  await prueba('DataArray cambiado sin la tabla: el envío toma el valor de ese momento (formdata)', async () => {
    const r = await p2.evaluate(() => {
      const t = document.getElementById('renglones'), f = document.getElementById('venta');
      t.DataArray[0].cantidad = 10;
      return JSON.parse(new FormData(f).get('renglones'))[0].importe;
    });
    igual(r, 459);
  });

  await prueba('data-form-fields limita los campos enviados', async () => {
    const r = await p2.evaluate(() => {
      const t = document.getElementById('renglones'), f = document.getElementById('venta');
      t.setAttribute('data-form-fields', 'producto,cantidad');
      const v = JSON.parse(new FormData(f).get('renglones'));
      t.removeAttribute('data-form-fields');
      return v;
    });
    igual(r, [{ producto: 'P002', cantidad: 10 }]);
  });

  await prueba('disabled (fieldset): fuera del envío y de solo lectura; al habilitar regresa', async () => {
    const r = await p2.evaluate(() => {
      const t = document.getElementById('renglones'), f = document.getElementById('venta'), fs = document.getElementById('detalle');
      fs.disabled = true;
      const a = { envia: new FormData(f).has('renglones'), ro: t.ReadOnly, disabled: t.matches(':disabled') };
      fs.disabled = false;
      const b = { envia: new FormData(f).has('renglones'), ro: t.ReadOnly };
      return [a, b];
    });
    igual(r, [{ envia: false, ro: true, disabled: true }, { envia: true, ro: false }]);
  });

  await prueba('disabled: no se puede editar una celda', async () => {
    await p2.evaluate(() => { document.getElementById('detalle').disabled = true; });
    const antes = (await datos(p2))[0].descripcion;
    await clicCelda(p2, 0, 1).catch(() => { });
    await teclear(p2, 'XYZ');
    await p2.keyboard.press('Enter');
    await espera(100);
    igual((await datos(p2))[0].descripcion, antes);
    await p2.evaluate(() => { document.getElementById('detalle').disabled = false; });
  });

  await prueba('readonly en el host: no edita pero sí envía', async () => {
    const p3 = await nuevaPagina(browser);
    await p3.goto('http://wc.test/src/demo-declarativo.html');
    await p3.evaluate(() => { });
    // readonly se lee al cargar (como siempre): se crea otra tabla con readonly y datos.
    const r = await p3.evaluate(() => new Promise(res => {
      const t = document.createElement('edit-table');
      t.setAttribute('name', 'otros'); t.setAttribute('readonly', '');
      t.setAttribute('data', '[{"a":"1","b":"2"}]');
      t.innerHTML = '<edit-thead><edit-tr><edit-th field="a">A</edit-th><edit-th field="b">B</edit-th><edit-th field="c" formula="a+b">C</edit-th></edit-tr></edit-thead>';
      document.getElementById('venta').appendChild(t);
      setTimeout(() => res({ ro: t.ReadOnly, v: JSON.parse(new FormData(document.getElementById('venta')).get('otros')), filas: t.DataArray.length }), 50);
    }));
    igual(r, { ro: true, v: [{ a: '1', b: '2', c: 3 }], filas: 1 });
    await p3.close();
  });

  await prueba('form.reset() regresa las filas con que se cargó', async () => {
    const r = await p2.evaluate(() => new Promise(res => {
      const f = document.getElementById('venta'), t = document.getElementById('renglones');
      f.reset();
      setTimeout(() => res({ filas: t.DataArray.length, vacia: t.FormRows.length, envia: new FormData(f).get('renglones') }), 30);
    }));
    igual(r, { filas: 1, vacia: 0, envia: '[]' });
  });

  await prueba('Sin name: no participa en el formulario ni crea fila vacía (compatibilidad)', async () => {
    const r = await p2.evaluate(() => new Promise(res => {
      const t = document.createElement('edit-table');
      t.innerHTML = '<edit-thead><edit-tr><edit-th field="a">A</edit-th></edit-tr></edit-thead>';
      document.getElementById('venta').appendChild(t);
      setTimeout(() => {
        const keys = [...new FormData(document.getElementById('venta')).keys()];
        document.getElementById('venta').reset();
        res({ filas: t.DataArray.length, keys: keys.filter(k => k !== 'folio' && k !== 'fecha' && k !== 'cliente.codigo' && !k.startsWith('renglones')) });
      }, 50);
    }));
    igual(r, { filas: 0, keys: [] });
  });
  await p2.close();

  // ---------- row-buttons: botones visibles de agregar y quitar renglón
  {
    const p0 = await nuevaPagina(browser);
    await p0.goto('http://wc.test/src/demo-declarativo.html');
    await esperar(p0, () => document.getElementById('renglones')?._f1Inicializada === true);
    await prueba('row-buttons: sin el atributo no hay barra (compatibilidad)', async () => {
      igual(await p0.evaluate(() => [!!document.getElementById('renglones').shadowRoot.querySelector('.et-row-bar'), document.getElementById('renglones').RowButtons]), [false, false]);
      ok(await p0.evaluate(() => EditTable.features.includes('rowbuttons')), 'features incluye rowbuttons');
    });
    await prueba('empty-search: sin el atributo, F4 con la celda vacía no busca (como antes)', async () => {
      busquedas.length = 0;
      await clicCelda(p0, 0, 0);
      await p0.keyboard.press('F4');
      await espera(500);
      igual(busquedas, []);
      await p0.keyboard.press('Escape');
    });
    await p0.close();

    const pb = await nuevaPagina(browser);
    await pb.goto('http://wc.test/demo/botones.html');
    await esperar(pb, () => document.getElementById('renglones')?._f1Inicializada === true);
    const boton = async (cls) => {
      const box = await pb.evaluate((c) => { const b = document.getElementById('renglones').shadowRoot.querySelector(c); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, cls);
      await pb.mouse.click(box.x, box.y);
      await espera(80);
    };
    const estado = () => pb.evaluate(() => {
      const t = document.getElementById('renglones'), sr = t.shadowRoot, b = sr.querySelector('.et-row-bar');
      return { barra: !!b, oculta: b ? b.hidden : null, agregar: sr.querySelector('.et-row-add')?.disabled, quitar: sr.querySelector('.et-row-del')?.disabled,
               textos: [...sr.querySelectorAll('.et-row-btn span')].map(x => x.textContent), filas: t.DataArray.length, actual: t.CurrentRowIndex(),
               antesDeTabla: !!(b && b.nextElementSibling && b.nextElementSibling.contains(sr.querySelector('table'))) };
    });
    await prueba('row-buttons: barra arriba de la tabla con Agregar y Quitar; Quitar apagado sin renglón actual', async () => {
      const e = await estado();
      igual([e.barra, e.oculta, e.textos, e.agregar, e.quitar, e.filas, e.antesDeTabla], [true, false, ['Agregar renglón', 'Quitar renglón'], false, true, 1, true]);
    });
    await prueba('row-buttons: Agregar con el último renglón vacío lo enfoca sin agregar otro', async () => {
      await boton('.et-row-add');
      const e = await estado();
      igual([e.filas, e.actual, e.quitar], [1, 0, false]);
    });
    await prueba('row-buttons: Agregar tras capturar agrega un renglón al final y lo enfoca', async () => {
      await clicCelda(pb, 0, 2);
      await teclear(pb, '3');
      await pb.keyboard.press('Enter');
      await esperar(pb, () => String(document.getElementById('renglones').DataArray[0]?.cantidad) === '3');
      await boton('.et-row-add');
      const e = await estado();
      igual([e.filas, e.actual], [2, 1]);
    });
    await prueba('row-buttons: Quitar borra el renglón actual, actualiza el envío y emite datachange', async () => {
      await pb.evaluate(() => {
        const t = document.getElementById('renglones');
        t.DataArray = [{ producto: 'P001', descripcion: 'Uno', cantidad: '1', precio: '10' }, { producto: 'P002', descripcion: 'Dos', cantidad: '2', precio: '20' }, { producto: 'TOR-14', descripcion: 'Tres', cantidad: '3', precio: '30' }];
        t._printRows();
        window.__dc = 0; t.addEventListener('datachange', () => window.__dc++);
      });
      await clicCelda(pb, 1, 1);
      await boton('.et-row-del');
      const r = await pb.evaluate(() => new Promise(res => setTimeout(() => {
        const t = document.getElementById('renglones');
        res({ prod: t.DataArray.map(x => x.producto), envia: new FormData(document.getElementById('venta')).getAll('renglones.1.producto'), dc: window.__dc > 0, actual: t.CurrentRowIndex() });
      }, 60)));
      igual(r, { prod: ['P001', 'TOR-14'], envia: ['TOR-14'], dc: true, actual: 1 });
    });
    await prueba('row-buttons: quitar el único renglón deja uno vacío para capturar', async () => {
      await pb.evaluate(() => { const t = document.getElementById('renglones'); t.DataArray = [{ producto: 'P001', cantidad: '1' }]; t._printRows(); });
      await clicCelda(pb, 0, 0);
      await boton('.et-row-del');
      const r = await pb.evaluate(() => { const t = document.getElementById('renglones'); return { filas: t.DataArray.length, envio: t.FormRows.length }; });
      igual(r, { filas: 1, envio: 0 });
    });
    await prueba('row-buttons: con disabled (o fieldset disabled) la barra se oculta y vuelve al quitarlo', async () => {
      await pb.evaluate(() => document.getElementById('detalle').disabled = true);
      await espera(60);
      const a = (await estado()).oculta;
      await pb.evaluate(() => document.getElementById('detalle').disabled = false);
      await espera(60);
      const b = (await estado()).oculta;
      await pb.evaluate(() => { const t = document.getElementById('renglones'); t.setAttribute('disabled', ''); });
      await espera(60);
      const c = (await estado()).oculta;
      await pb.evaluate(() => document.getElementById('renglones').removeAttribute('disabled'));
      await espera(60);
      igual([a, b, c, (await estado()).oculta], [true, false, true, false]);
    });
    await prueba('empty-search: F4 con la celda vacía del Lookup busca «%» (todos) en vez de pedir texto', async () => {
      const pe = await nuevaPagina(browser);
      await pe.goto('http://wc.test/demo/botones.html');
      await esperar(pe, () => document.getElementById('renglones')?._f1Inicializada === true);
      busquedas.length = 0;
      await clicCelda(pe, 0, 0);
      await pe.keyboard.press('F4');
      await espera(500);
      ok(busquedas.includes('%'), 'búsquedas: ' + JSON.stringify(busquedas));
      await pe.close();
    });
    await prueba('row-buttons: textos propios, ayuda vacía y RowButtons=false la quita', async () => {
      const r = await pb.evaluate(() => new Promise(res => {
        const t = document.createElement('edit-table');
        t.setAttribute('name', 'otra'); t.setAttribute('row-buttons', 'true'); t.setAttribute('row-add-text', 'Agregar herramienta');
        t.setAttribute('row-delete-text', 'Quitar herramienta'); t.setAttribute('row-buttons-hint', '');
        t.innerHTML = '<edit-thead><edit-tr><edit-th field="a">A</edit-th></edit-tr></edit-thead>';
        document.getElementById('venta').appendChild(t);
        setTimeout(() => {
          const sr = t.shadowRoot;
          const x = { textos: [...sr.querySelectorAll('.et-row-btn span')].map(s => s.textContent), ayudaOculta: sr.querySelector('.et-row-hint').hidden };
          t.RowButtons = false;
          x.despues = !!sr.querySelector('.et-row-bar');
          t.remove();
          res(x);
        }, 60);
      }));
      igual(r, { textos: ['Agregar herramienta', 'Quitar herramienta'], ayudaOculta: true, despues: false });
    });
    await pb.close();
  }

  // ---------- Select: show-option-text y Enter
  {
    const ps = await nuevaPagina(browser);
    await ps.goto('http://wc.test/demo/select.html');
    await esperar(ps, () => document.getElementById('renglones')?._f1Inicializada === true);
    await ps.evaluate(() => { const t = document.getElementById('renglones'); t.UpdateDataMember(0, 's', '1', true); t.UpdateRow(0); });
    await prueba('show-option-text: la celda del Select muestra el texto de options y el envío lleva la llave', async () => {
      igual([await celda(ps, 0, 1), await celda(ps, 1, 1), await celda(ps, 0, 2)], ['Activo', 'Baja', '1']);
      igual(await ps.evaluate(() => document.getElementById('renglones').FormRows.map(r => String(r.e))), ['1', '2']);
    });
    await prueba('Select: Enter confirma la opción (como Tab) y el editor abre con la llave', async () => {
      await clicCelda(ps, 1, 1);
      await ps.keyboard.press('Enter');
      await espera(120);
      igual(await ps.evaluate(() => document.getElementById('renglones').shadowRoot.querySelector('select')?.value), '2');
      await ps.keyboard.press('ArrowUp');
      await ps.keyboard.press('Enter');
      await espera(150);
      igual([await ps.evaluate(() => [!!document.getElementById('renglones').shadowRoot.querySelector('select'), String(document.getElementById('renglones').DataArray[1].e)]), await celda(ps, 1, 1)], [[false, '1'], 'Activo']);
    });
    await ps.close();
  }

  // ---------- Lookup sin induxsoft.controls.js
  const p4 = await nuevaPagina(browser);
  await p4.goto('http://wc.test/demo/solo-editable.html');
  await esperar(p4, () => document.getElementById('renglones')?._f1Inicializada === true);
  await prueba('Lookup sin input-key: coincidencia exacta o única', async () => {
    ok(!(await p4.evaluate(() => !!customElements.get('input-key'))), 'input-key no debe estar definido');
    await clicCelda(p4, 0, 0);
    await teclear(p4, 'TUE');
    await p4.keyboard.press('Enter');
    await esperar(p4, () => document.getElementById('renglones').DataArray[0]?.producto === 'TUE-14');
    const d = (await datos(p4))[0];
    igual([d.descripcion, Number(d.precio), d.importe], ['Tuerca hexagonal 1/4', 0.95, 0.95]);
  });
  await prueba('Lookup sin input-key: varios resultados no eligen y la celda conserva el valor', async () => {
    await clicCelda(p4, 0, 0);
    await teclear(p4, 'tor');
    await p4.keyboard.press('Enter');
    await espera(300);
    igual((await datos(p4))[0].producto, 'TUE-14');
    igual(await celda(p4, 0, 0), 'TUE-14');
  });
  await p4.close();
}
finally { await browser.close(); }

const fallas = resultados.filter(r => !r[1]).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas bien`);
process.exit(fallas ? 1 : 0);
