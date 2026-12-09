# Cómo incluir InduxsoftOffice en una app de AppDesk

Guía práctica para las apps V12 de escritorio (CFDI Explorer, FactuDesk, Contabilidad, Nómina, Códice). El contrato completo está en [`contrato-1.0.md`](contrato-1.0.md); la galería con todos los controles, en [`examples/office/index.html`](../../examples/office/index.html).

## 1. Copiar la biblioteca a la app

La biblioteca son dos archivos generados (no hace falta compilar nada en la app):

| Archivo del repo | Dónde ponerlo en la app (sugerido) |
|---|---|
| `src/office/induxsoft.office.js` | `/lib/office/induxsoft.office.js` |
| `src/office/induxsoft.office.css` | `/lib/office/induxsoft.office.css` |
| `src/js/induxsoft.controls.editable.js` (si usas tablas) | `/lib/office/induxsoft.controls.editable.js` |
| `src/js/induxsoft.controls.excel.js` (si exportas a Excel) | `/lib/office/induxsoft.controls.excel.js` |

**Cópialos dentro de la app** (no los cargues desde otro dominio): así viajan en el `precache`, funcionan sin red y la app no cambia de versión sin que tú lo decidas. Anota en la app qué versión copiaste (`InduxsoftOffice.version` y `EditTable.version`).

> En los sitios V12 de fenix3 que ya usan `edit-table`, **no** reemplaces su copia: la nueva app lleva la suya en su propia carpeta.

## 2. Página mínima

```html
<!DOCTYPE html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CFDI Explorer</title>
<link rel="manifest" href="/manifest.json">
<link rel="stylesheet" href="/lib/office/induxsoft.office.css">
<script src="/lib/office/induxsoft.controls.editable.js"></script>
<script src="/lib/office/induxsoft.controls.excel.js"></script>
<script src="/lib/office/induxsoft.office.js"></script>
</head>
<body id="app">
<script src="/js/app.js"></script>
</body>
</html>
```

En `app.js`:

```js
const app = InduxsoftOffice.createApp(document.getElementById('app'), {
  id: 'induxsoft.cfdiexplorer',           // el mismo app_id que en appdesk.apps.install
  title: 'CFDI Explorer',
  appMark: { text: 'CE', color: '#0f6cbd' },
  theme: 'auto',                          // sigue a Windows
  ribbon: { tabs: [ /* … */ ] },
  commands: { /* … */ }
});
```

El orden importa: `editable.js` antes de `induxsoft.office.js`, para que la tabla tome el tema de la cinta.

## 3. Precache (app que abre sin red)

En la llamada a `appdesk.apps.install` (manual del programador §3.4–3.5) agrega los archivos de la biblioteca a tu lista. `src/office/precache.json` dice cuáles son: `files` (siempre) y `withTables` (`editable.js` y `excel.js`, si la app usa tablas o exporta a Excel; sin ellos la app abre sin red pero sin tablas). Ejemplo con todo:

```js
const PRECACHE = [
  '/', '/index.html', '/js/app.js', '/manifest.json', '/icono-256.png',
  '/lib/office/induxsoft.office.js',
  '/lib/office/induxsoft.office.css',
  '/lib/office/induxsoft.controls.editable.js',
  '/lib/office/induxsoft.controls.excel.js'
];
await appdesk.apps.install({ app_id: 'induxsoft.cfdiexplorer', manifest: '/manifest.json',
                             version: APP_VERSION, precache: PRECACHE });
```

- Los íconos van **dentro** del JS: no hay que precachear SVG sueltos.
- La biblioteca no usa Service Workers, `fetch` ni fuentes web (usa Segoe UI de Windows): no hay nada más que guardar.
- Si cambias de versión de la biblioteca, sube `APP_VERSION` para que AppDesk vuelva a descargar el precache (§3.8). Conviene poner la versión en la URL (`induxsoft.office.js?v=1.0.0`) y usar esa misma URL en el precache: AppDesk guarda la URL con su query.

## 4. Lo que la biblioteca hace con AppDesk (y lo que no)

- **Teclas:** AppDesk entrega a la página F1…F12, Ctrl+P, Ctrl+N, Ctrl+S, etc. (manual §5). La biblioteca los registra desde los `shortcut` de la definición. No uses Alt+F4, Alt+Inicio, Alt+← / Alt+→ (reservados): la biblioteca los ignora con un aviso en consola.
- **Probado con pulsación real en AppDesk 3.0.12 / WebView2 158 (2026-12-09):** llegan a la página y el host no hace nada propio con Ctrl+N, Ctrl+G, Ctrl+P (no abre la impresión), Ctrl+S, Ctrl+F (no abre la búsqueda), Ctrl+C/V/Z/Y, F1, F3, F5 (no recarga), F6, F7, F10, F11 (no pone pantalla completa), Ctrl+F1, Ctrl+F4 (no cierra la ventana), Ctrl+Tab, Ctrl+Mayús+Tab, Ctrl+/, Ctrl++ / Ctrl+- / Ctrl+0 (no hacen zoom), Alt, Alt+letra y Mayús+F10. Ctrl+A fuera de un campo o tabla ya no selecciona toda la interfaz (1.0.2).
- **Cerrar con cambios sin guardar:** con `documents.guardOnClose: true`, la biblioteca escucha `windows.closing` y pregunta «Guardar / No guardar / Cancelar»; «Guardar» ejecuta tu comando `file.save`.
- **Avisos:** `app.statusbar.message(texto, { notify: true })` usa además `appdesk.notify` (notificación de Windows).
- **Ventanas:** para un diálogo en ventana propia de Windows usa `appdesk.windows.open(url, { modal: true })` (manual §5.1); los diálogos de la biblioteca (`app.dialog`) viven dentro de la página.
- **JS cifrado (apps de pago, manual §16):** cifra solo tu código; la biblioteca es pública y se sirve sin cifrar.
- **Sesión del perfil (`@sid`, manual §18.4):** la biblioteca no la toca; tu app la lee de su URL como siempre.

## 5. Probar

- En el navegador: abre la página con un servidor estático (o `file://`). Todo funciona igual, salvo lo que depende de `window.appdesk`.
- Tema y modo táctil: Archivo › Opciones › Apariencia, o `?` en tu propia URL si lo implementas como la galería (`?theme=oscuro&density=tactil`).
- En AppDesk de Windows: instala la app con su `precache`, desconecta la red y ábrela.
