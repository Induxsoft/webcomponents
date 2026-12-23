# Contrato de la biblioteca «Office moderno» (`InduxsoftOffice`) · versión 1.0

*2026-12-08. Estado: **congelado** (biblioteca `InduxsoftOffice` 1.0.0, `edit-table` 2.0.0-beta.5). Es el contrato 0.1 sin cambios en lo publicado, más los agregados de la sección 20. Desde aquí solo se agrega: nada se renombra ni se quita.*

La biblioteca da a una app web el aspecto y el manejo de Microsoft 365 (2024+): cinta de opciones, menú **Archivo** tipo *backstage*, barra de acceso rápido, barra de estado, paneles acoplables, pestañas de documentos, diálogos, menú contextual, atajos (Ctrl+…, F‑teclas, Alt + *KeyTips*), temas claro/oscuro y modo táctil. Está pensada para AppDesk (WebView2 en Windows) pero funciona en cualquier navegador moderno (Chromium 110+, Firefox 115+, Safari 16+).

Reglas de la biblioteca: **JS y CSS puros**, sin dependencias ni frameworks, sin compilación obligatoria; los íconos vienen incluidos; nada sensible (el repo es público).

---

## 1. Archivos e inclusión

```html
<link rel="stylesheet" href="webcomponents/src/office/induxsoft.office.css">
<script src="webcomponents/src/js/induxsoft.controls.editable.js"></script>   <!-- solo si la app usa edit-table -->
<script src="webcomponents/src/office/induxsoft.office.js"></script>
```

| Archivo | Qué es |
|---|---|
| `src/office/induxsoft.office.js` | Toda la biblioteca en un solo script clásico (no módulo): define `window.InduxsoftOffice`. Se genera concatenando `src/office/js/*.js`; esos fuentes también se pueden cargar sueltos en desarrollo. |
| `src/office/induxsoft.office.css` | Toda la hoja de estilos (prefijo `ox-`). |
| `src/office/icons/*.svg` | Íconos sueltos (para quien los quiera como archivo). La biblioteca **no** los descarga: ya los trae dentro del JS. |
| `src/office/precache.json` | Lista de los archivos anteriores para el `precache` de AppDesk (§17). |
| `examples/office/index.html` | Galería navegable con todos los controles. |

`InduxsoftOffice.version` da la versión de la biblioteca (`"1.0.0"`…); `InduxsoftOffice.contract` la del contrato (`"1.0"`). Si en la página ya hay una versión igual o más nueva, el script no se vuelve a definir (igual que `InduxsoftTheme`).

## 2. Arranque

```js
const app = InduxsoftOffice.createApp(document.getElementById('app'), definicion);
```

`createApp(host, def)` dibuja dentro de `host` (lo llena de alto y ancho; normalmente `<body>` o un `<div>` de `100vh`) esta estructura:

```
┌ barra de título: marca · acceso rápido · título · buscar (opcional) · extremo derecho (usuario, …)
├ pestañas: Archivo | Inicio | Insertar | … | [contextuales] ··········· [contraer ⌃]
├ cinta (tarjeta)
├ ┌ panel izq ┐┌ pestañas de documentos ┐┌ panel der ┐
│ │           ││ área de trabajo         ││           │
│ └───────────┘└─────────────────────────┘└───────────┘
│   panel inferior
└ barra de estado
```

Devuelve el objeto `app` (§15). Una página tiene **una** app.

## 3. Definición de la app

Es un objeto que puede venir de un JSON (todo lo que no es función es JSON válido). Las funciones son opcionales y siempre tienen un equivalente declarativo.

```js
{
  id: 'induxsoft.cfdiexplorer',        // obligatorio; prefijo de lo que se guarda en localStorage
  title: 'CFDI Explorer',              // texto fijo o función () => texto; también es document.title
  appMark: { text: 'CE', color: '#0f6cbd' },   // cuadro de la marca (o { icon: 'nombre' } o { src: 'logo.svg' })
  theme: 'auto',                       // 'auto' (sigue al sistema) | 'claro' | 'oscuro'      (§12)
  density: 'auto',                     // 'auto' | 'normal' | 'tactil'                         (§12)
  accent: '#0f6cbd',                   // opcional; color de acento
  quickAccess: ['file.save', 'edit.undo', 'edit.redo'],                                       // (§6)
  search: { placeholder: 'Buscar (Alt+Q)', command: 'app.search' },                           // opcional
  titleEnd: [ { type: 'button', command: 'app.account', icon: 'usuario', label: 'Cuenta' } ], // opcional
  backstage: { … },                    // §7
  ribbon: { tabs: [ … ], contextual: [ … ] },                                                 // §4
  panes: [ … ],                        // §9
  documents: { … },                    // §10
  statusbar: { … },                    // §8
  commands: { 'file.save': { … } },    // §5; también se pueden registrar después
  keymap: { 'Ctrl+Shift+S': 'file.saveAs' }   // atajos sueltos además de los de los controles (§11)
}
```

## 4. Cinta

### 4.1 Pestañas

```js
ribbon: {
  tabs: [
    { id: 'inicio', label: 'Inicio', keytip: 'H', groups: [ … ] },
    { id: 'datos',  label: 'Datos',  keytip: 'A', groups: [ … ], visible: true }
  ],
  // Pestañas contextuales: aparecen solo cuando aplican, con color y título de conjunto (como «Herramientas de tabla»).
  contextual: [
    { id: 'tabla', label: 'Herramientas de tabla', color: 'verde', when: 'table.active',
      tabs: [ { id: 'tabla-diseno', label: 'Diseño de tabla', keytip: 'JT', groups: [ … ] } ] }
  ],
  collapsed: false,          // estado inicial; el usuario lo cambia (doble clic en pestaña, Ctrl+F1) y se recuerda
  simplified: false          // reservado (cinta simplificada de una línea): 0.2
}
```

- `keytip`: 1 o 2 letras; si falta se asigna solo. «Archivo» siempre es `F`.
- `visible`: booleano o función. En las contextuales manda `when`: el id de un **contexto** (§5.4) o una función.
- `color` de contextual: `azul`, `verde`, `naranja`, `morado`, `rojo`, `gris`.

### 4.2 Grupos

```js
{ id: 'portapapeles', label: 'Portapapeles', keytip: 'ZC',
  launcher: { command: 'edit.pasteSpecial', label: 'Más opciones de portapapeles' },   // botón ⧉ de la esquina
  collapseIcon: 'pegar',      // ícono cuando la ventana es angosta y el grupo se pliega en un solo botón
  priority: 2,                // al faltar espacio se pliegan primero los de número más alto (por omisión: el orden inverso)
  controls: [ … ] }
```

### 4.3 Controles

Propiedades comunes a todos:

| Propiedad | Tipo | Qué es |
|---|---|---|
| `type` | texto | `button` (por omisión), `toggle`, `split`, `menu`, `gallery`, `combo`, `select`, `spin`, `checkbox`, `color`, `label`, `separator`, `stack`, `custom` |
| `id` | texto | Único en la app. Si falta, se usa `command` (+ `arg`). Sirve para `app.ribbon.get(id)` y para las pruebas (`data-ox-id`). |
| `label` | texto | Texto visible y nombre accesible. |
| `icon` | texto | Nombre de un ícono de la biblioteca (§16), `url(…)` de un SVG propio, o `null`. |
| `size` | texto | `large` (32 px, texto abajo), `medium` (16 px con texto), `small` (16 px, solo ícono). Por omisión `medium`. Al faltar espacio, la cinta baja `large`→`medium`→`small` en los grupos de menor prioridad. |
| `keytip` | texto | 1–3 letras. Si falta, se asigna. |
| `shortcut` | texto | Atajo que se muestra en la descripción y **se registra** (§11): `Ctrl+S`, `Ctrl+Shift+F`, `F5`, `Alt+F2`, `Supr`. |
| `command` | texto | Id del comando a ejecutar (§5). |
| `arg` | cualquiera | Argumento para el comando (JSON). |
| `enabled` / `checked` / `visible` | bool o función `(ctx) => bool` | Si no se dan, se toman del comando (`enabled` del comando; `checked` del comando; visible = siempre). Si el comando no existe, el control sale deshabilitado. |
| `tooltip` | texto u objeto | `{ title, description, image }` (descripción enriquecida, como Office). Por omisión: `label (atajo)`. |

Por tipo:

| `type` | Propiedades propias | Notas |
|---|---|---|
| `button` | — | |
| `toggle` | — | Muestra el estado `checked` (fondo marcado y `aria-pressed`). |
| `split` | `items` | Parte principal ejecuta `command`; la flecha abre el menú `items`. |
| `menu` | `items` | Botón con flecha que abre un menú. |
| `gallery` | `items`, `columns`, `rows`, `itemSize` (`small`/`large`), `inline` (bool) | Galería en línea con flechas y botón «Más» (como Estilos de Word); `inline:false` = solo desplegable. Cada item: `{ id, label, icon | preview(html) , arg }`; el elegido se marca con `checked`. |
| `combo` | `options` (lista o función), `value` (función o id de comando), `width`, `editable` (bool) | Al confirmar (Intro o elegir), ejecuta `command` con el texto. |
| `select` | `options`: `[valor]` o `[[valor, texto]]`, `value`, `width` | Lista cerrada. |
| `spin` | `value`, `min`, `max`, `step`, `unit`, `width` | Número con flechas. |
| `checkbox` | — | Casilla con texto; estado = `checked`. |
| `color` | `value` (`#rrggbb`), `palette` (`office`/`estandar`/lista) | Botón dividido con barra de color, como «Color de fuente». Ejecuta `command` con `#rrggbb`. |
| `label` | — | Texto fijo (`label`). |
| `separator` | — | Línea vertical entre columnas del grupo. |
| `stack` | `controls`, `direction` (`row`/`column`) | Agrupa controles chicos: `row` = fila de botones solo ícono (B I U); `column` = columna de hasta 3. |
| `custom` | `render(el, ctx)` | Escape para lo que no cubra el contrato: la app dibuja dentro de `el`. |

**Elementos de menú** (`items` de `menu`, `split`, backstage y menú contextual):

```js
{ id, label, icon, command, arg, shortcut, keytip, checked, enabled, visible,
  description,              // segunda línea gris (menús grandes, como «Pegar»)
  items: [ … ] }            // submenú
'-'                         // separador
{ type: 'header', label }   // título de sección
```

## 5. Comandos

Toda acción pasa por un comando con id. Los controles, atajos, KeyTips, menús contextuales y la barra de acceso rápido invocan comandos; **la app nunca escucha clics de la cinta**.

### 5.1 Registro

```js
app.commands.register('file.save', {
  label: 'Guardar', icon: 'guardar', shortcut: 'Ctrl+S',     // valores por omisión para los controles que lo usen
  run: async (arg, ctx) => { … },                            // obligatorio; puede ser async
  enabled: (arg, ctx) => documentoActual?.dirty === true,    // opcional (por omisión: true)
  checked: (arg, ctx) => false,                              // opcional
  value:   (ctx) => …                                        // opcional: para combo/select/spin/color
});
app.commands.register({ 'edit.undo': {…}, 'edit.redo': {…} });   // varios a la vez
app.commands.unregister('file.save');
await app.commands.run('file.save', arg);   // respeta enabled; devuelve lo que devuelva run
app.commands.state('file.save', arg);       // { exists, enabled, checked, value }
app.commands.invalidate();                   // vuelve a evaluar enabled/checked/value de toda la interfaz
```

- **Cuándo se reevalúa el estado:** después de cada `run`, al cambiar de pestaña, de documento o de tabla activa, al cambiar un contexto (§5.4), con `invalidate()` y en `focusin`/`selectionchange` (agrupado en un microtask). La app llama `invalidate()` cuando cambia algo que la biblioteca no ve (p. ej. llegó una respuesta del servidor).
- Si `run` lanza un error, se publica el evento `error` (§14) y se muestra en la barra de estado; la biblioteca no muestra diálogos por su cuenta.
- `ctx` = `{ app, source: 'ribbon'|'qat'|'shortcut'|'keytip'|'menu'|'context'|'api', control, table, document }` (`table` = la `edit-table` activa, §13).

### 5.2 Convención de ids

`área.acción` en inglés y minúsculas con camelCase: `file.new`, `file.open`, `file.save`, `file.saveAs`, `file.print`, `file.export`, `file.close`, `edit.undo`, `edit.redo`, `edit.cut`, `edit.copy`, `edit.paste`, `edit.delete`, `edit.selectAll`, `edit.find`, `edit.replace`, `view.zoomIn`, `view.zoomOut`, `view.pane`, `app.options`, `app.help`, `app.about`. Las de la biblioteca empiezan con `ox.` (§5.3) y las de tabla con `table.` (§13). Cada app usa su propio prefijo para lo demás (`cfdi.descargar`, `nomina.calcular`…).

### 5.3 Comandos que ya trae la biblioteca

| Id | Hace |
|---|---|
| `ox.backstage` | Abre Archivo (arg: id de página). |
| `ox.ribbon.toggle` | Contrae o fija la cinta (Ctrl+F1). |
| `ox.theme` | Cambia el tema (arg: `auto`/`claro`/`oscuro`); `checked` con el arg actual. |
| `ox.density` | Cambia la densidad (arg: `auto`/`normal`/`tactil`). |
| `ox.pane` | Muestra u oculta un panel (arg: id). |
| `ox.document.next` / `ox.document.prev` / `ox.document.close` | Pestañas de documentos (Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+F4). |
| `ox.keytips` | Muestra los KeyTips (lo mismo que Alt o F10). |
| `ox.help.shortcuts` | Diálogo con la lista de atajos de la app (generado de la definición). |

### 5.4 Contextos

Banderas con nombre que usan `when` de las pestañas contextuales y la app para lo que quiera:

```js
app.context.set('factura.timbrada', true);
app.context.get('factura.timbrada');
```

La biblioteca mantiene solas: `table.active` (hay una `edit-table` con el foco), `table.selection` (con filas seleccionadas), `document.active`, `document.dirty`, `backstage.open`, `touch`.

## 6. Barra de acceso rápido

`quickAccess`: lista de ids de comando o de objetos `{ command, icon, label, arg }`. Toma ícono, texto y estado del comando. El usuario puede ocultar botones y ponerla debajo de la cinta (menú ⌄); se recuerda en `localStorage` con la clave `<id>.ox.qat`. Por omisión va en la barra de título.

## 7. Archivo (*backstage*)

```js
backstage: {
  title: 'Archivo',
  items: [
    { id: 'inicio', label: 'Inicio', icon: 'inicio', page: { type: 'home' } },
    { id: 'nuevo',  label: 'Nuevo',  icon: 'archivo-nuevo', page: { type: 'custom', render: (el, ctx) => {…} } },
    { id: 'abrir',  label: 'Abrir',  icon: 'abrir', page: { type: 'list', title: 'Recientes', items: () => [ {label, description, icon, command, arg} ] } },
    { id: 'guardar', label: 'Guardar', command: 'file.save' },           // sin página: ejecuta y cierra
    '-',
    { id: 'info', label: 'Información', page: { type: 'info', render: … } },
    { id: 'opciones', label: 'Opciones', icon: 'configuracion', page: { type: 'options' }, position: 'bottom' },
    { id: 'cuenta', label: 'Cuenta', icon: 'usuario', page: { type: 'custom', render: … }, position: 'bottom' }
  ]
}
```

Páginas: `home` (saludo, nuevos y recientes), `list` (lista de elementos con ícono, título y detalle), `info`, `options` (incluye la sección **Apariencia**: tema y modo táctil, sin trabajo de la app), `custom` (la app dibuja). Se abre con el botón Archivo, `Alt+F` o `ox.backstage`; se cierra con Esc o la flecha. Mientras está abierto, el contexto `backstage.open` vale `true`.

## 8. Barra de estado

```js
statusbar: {
  left:  [ { id: 'listo', type: 'text', text: 'Listo' },
           { id: 'empresa', type: 'text', text: () => empresa.nombre, icon: 'empresa', command: 'app.cambiarEmpresa' } ],
  right: [ { id: 'tabla', type: 'table-summary' },          // §13: Promedio · Recuento · Suma de la selección
           { id: 'conexion', type: 'text', text: 'En línea', icon: 'nube' },
           { id: 'zoom', type: 'zoom', min: 50, max: 200 } ]
}
app.statusbar.set('listo', { text: 'Guardando…', icon: 'sincronizar' });
app.statusbar.message('Se descargaron 120 CFDI', { kind: 'ok', timeout: 5000 });   // aviso pasajero a la izquierda
app.statusbar.progress('descarga', { value: 30, max: 120, label: 'Descargando' });  // barra de avance; value:null = indeterminada
```

Tipos de elemento: `text` (con `command` se vuelve botón), `progress`, `zoom`, `table-summary`, `custom` (`render`). El clic derecho sobre la barra abre el menú «Personalizar barra de estado» (ocultar elementos; se recuerda).

## 9. Paneles laterales acoplables

```js
panes: [
  { id: 'carpetas', title: 'Carpetas', side: 'left', width: 260, minWidth: 180, visible: true,
    content: document.getElementById('arbol') },        // elemento existente o función (el) => {…}
  { id: 'propiedades', title: 'Propiedades', side: 'right', width: 300, keytip: 'P' },
  { id: 'detalle', title: 'Detalle', side: 'bottom', height: 200 }
]
app.panes.show('propiedades'); app.panes.hide('propiedades'); app.panes.toggle('propiedades');
app.panes.get('propiedades').el;     // el contenedor donde dibujar
```

Cada panel tiene título, botón cerrar y divisor para cambiar el tamaño (con ratón, táctil y teclado: flechas con foco en el divisor). Cerrado deja una tira con su nombre para reabrirlo. Tamaño y visibilidad se recuerdan (`<id>.ox.panes`). «Acoplable» en 0.1 = izquierda, derecha o abajo (fijado por la app); arrastrar un panel a otro lado y desacoplarlo en ventana flotante queda para 0.2.

## 10. Pestañas de documentos y área de trabajo

```js
documents: { tabs: true, newCommand: 'file.new', empty: (el) => { el.textContent = 'Abra o cree un documento'; } }

const doc = app.documents.add({ id: 'cfdi-ABC', title: 'ABC123.xml', icon: 'xml', closable: true,
                                content: elemento, data: {…} });
app.documents.activate('cfdi-ABC');
app.documents.setDirty('cfdi-ABC', true);       // muestra • en la pestaña y prende el contexto document.dirty
app.documents.close('cfdi-ABC');                // dispara 'documentclosing' (cancelable) antes de cerrar
app.documents.active;  app.documents.list();
```

Con `tabs: false` el área de trabajo es un solo contenedor: `app.workspace` (elemento). Con varias pestañas que no caben, aparece el menú «⌄ más documentos». Ctrl+Tab / Ctrl+Shift+Tab / Ctrl+F4 (y clic con el botón central) funcionan sin trabajo de la app. Integración con AppDesk: si hay documentos sucios, la biblioteca responde a `windows.closing` (manual §5.5) con un diálogo «Guardar / No guardar / Cancelar» que ejecuta `file.save` — solo si la app pone `documents.guardOnClose: true`.

## 11. Teclado

- **Atajos:** los `shortcut` de controles y comandos, más `keymap`, se registran solos. Formato: modificadores `Ctrl`, `Shift`, `Alt` (en ese orden) + tecla (`A`…`Z`, `0`…`9`, `F1`…`F12`, `Supr`, `Insert`, `Inicio`, `Fin`, `RePág`, `AvPág`, `Intro`, `Esc`, `Tab`, flechas `↑ ↓ ← →` o `Up Down Left Right`, `+`, `-`). Un atajo no se dispara si el foco está en un campo de texto y el atajo es de edición de texto (Ctrl+C/V/X/Z/Y/A, Supr, flechas) **salvo** que el comando declare `whileTyping: true`. Dentro de un diálogo modal solo corren los atajos del diálogo.
- **Reservados por AppDesk** (manual §5.6) — no se pueden usar: Alt+F4, Alt+Inicio, Alt+← / Alt+→, F12 con devtools.
- **KeyTips:** Alt (soltar) o F10 muestra las letras sobre las pestañas y la barra de acceso rápido (`1`, `2`, `3`…); al teclear la de una pestaña, se muestran las de sus controles; Esc sube un nivel; con menús abiertos, los elementos también tienen letra. Alt+letra directo (sin soltar) abre la pestaña. `Alt+Q` va a la búsqueda, si hay.
- **Foco:** F6 / Shift+F6 recorren las regiones (cinta → panel izq → documento → panel der → barra de estado). Dentro de la cinta: Tab entre grupos y controles, flechas dentro del grupo, Intro/Espacio ejecuta, flecha abajo abre menús. Todo control tiene foco visible (anillo de 2 px) y nombre accesible; la cinta usa los roles ARIA `tablist`/`tab`/`tabpanel`, `toolbar`, `group`, `menu`/`menuitem`.
- `ox.help.shortcuts` (con `Ctrl+/`; la app puede ponerlo también en su pestaña Ayuda) muestra la tabla de atajos generada.

## 12. Tema, acento y modo táctil

- `theme: 'auto'` sigue `prefers-color-scheme` en vivo. El tema se aplica con `data-et-theme` en `<html>` usando **`InduxsoftTheme`** (el módulo común de este repo), así **`edit-table`, `input-key` y `induxsoft.base.css` toman el mismo tema sin código extra**. La biblioteca define los temas `office-claro` y `office-oscuro` (colores de Microsoft 365) con `InduxsoftTheme.define`; `claro`/`oscuro` en el contrato se refieren a esos.
- El usuario cambia tema y modo táctil desde Archivo › Opciones › Apariencia o `ox.theme`/`ox.density`; se recuerda (`<id>.ox.theme`, `<id>.ox.density`). Lo que pase la app en la definición es el valor inicial si el usuario nunca lo cambió.
- `density: 'tactil'` agranda botones, separaciones y filas (mínimo 40 px de objetivo táctil), como el «Modo táctil» de Office. `auto` = táctil si `(pointer: coarse)` y la pantalla no tiene ratón.
- `accent` cambia el color de acento (botones primarios, pestaña activa, foco); se recomienda dejar el de Office.
- Variables CSS públicas (la app puede leerlas para sus propios elementos): `--ox-bg`, `--ox-surface`, `--ox-surface-2`, `--ox-stroke`, `--ox-text`, `--ox-text-2`, `--ox-accent`, `--ox-accent-soft`, `--ox-hover`, `--ox-pressed`, `--ox-radius`, `--ox-radius-lg`, `--ox-shadow-card`, `--ox-font`, `--ox-control-h`.

## 13. Integración con `edit-table`

La biblioteca trata a las `edit-table` de la página como «tablas» de Office:

```js
app.tables.register(document.getElementById('cfdis'), {
  name: 'CFDI',                                    // para títulos («Exportar CFDI»)
  contextMenu: 'default',                          // 'default' | false | lista de items (§4.3) | (ctx) => items
  summary: ['total', 'iva'],                       // columnas numéricas para Suma/Promedio en la barra de estado (por omisión: todas las numéricas)
  exportName: 'cfdi-recibidos'
});
// o, para todas las de la página: app.tables.auto = true  (por omisión: true)
app.tables.active;           // la edit-table activa (la última que tuvo el foco) o null
```

- **Tabla activa:** la última `edit-table` que recibió el foco; prende los contextos `table.active` y `table.selection` y se pasa en `ctx.table`.
- **Estilo coherente:** la tabla toma el tema por `InduxsoftTheme` (§12); la biblioteca ajusta su paleta (encabezado, selección, foco) a la de Office y la densidad a `normal`/`tactil`.
- **Comandos `table.*` que trae la biblioteca** (actúan sobre la tabla activa; se deshabilitan si no hay): `table.copy` (Ctrl+C, TSV con encabezados si hay filas seleccionadas — `copySelection`), `table.copyWithHeaders`, `table.paste` (Ctrl+V, pega TSV a partir de la celda activa — requiere la mejora de pegar en `edit-table`, ver abajo), `table.selectAll` (Ctrl+A con foco en la tabla), `table.clearSelection`, `table.find` (Ctrl+F: barra de búsqueda de la tabla, `SearchBar`), `table.filter.clear`, `table.sortAsc` / `table.sortDesc` (columna activa), `table.groupBy` (arg: campo; sin arg = panel de agrupar), `table.ungroup`, `table.columns` (selector de columnas), `table.layout.reset`, `table.rowAdd` (Ctrl+Insert), `table.rowDelete` (Ctrl+Supr, con confirmación), `table.export.csv`, `table.export.xlsx` (usa `induxsoft.controls.excel.js` si está cargado), `table.print`.
- **Menú contextual por omisión** de la tabla: Cortar/Copiar/Pegar · Copiar con encabezados · Ordenar ▸ · Filtrar por este valor · Quitar filtro · Agrupar por esta columna · Columnas… · Exportar ▸ (CSV, Excel). La app puede agregar o reemplazar elementos.
- **Barra de estado:** el elemento `table-summary` muestra, como Excel, `Promedio · Recuento · Suma` de las filas seleccionadas en las columnas numéricas (o de la celda activa), y «N de M filas» si hay filtro. El clic derecho permite elegir qué cifras ver.
- **Mejoras a `edit-table` previstas (compatibles):** `pasteText(tsv, { at })` y evento `BeforePaste` cancelable; `features` incluirá `'paste'`. No cambia nada para quien no las use; se prueban con el banco de `tests/` antes de publicar.

## 14. Eventos

```js
const quitar = app.on('command', e => …);   // devuelve la función para quitar el escucha
app.off('command', fn);
```

| Evento | Detalle | Cancelable |
|---|---|---|
| `command` | `{ id, arg, source }` antes de ejecutar | sí (`e.preventDefault()`) |
| `commanddone` | `{ id, arg, result }` | |
| `error` | `{ id, error }` | |
| `tabchange` | `{ tab, previous }` | |
| `backstage` | `{ open, page }` | |
| `themechange` | `{ theme, effective, density }` | |
| `contextchange` | `{ name, value }` | |
| `panechange` | `{ id, visible, size }` | |
| `documentactivate` | `{ id, previous }` | |
| `documentclosing` | `{ id, reason }` | sí |
| `documentclosed` | `{ id }` | |
| `tablechange` | `{ table, previous }` (cambió la tabla activa) | |
| `keytips` | `{ open }` | |

Todos también salen como `CustomEvent` en el `host` con prefijo `ox-` (`ox-command`, `ox-tabchange`…), con `bubbles: true`.

## 15. Objeto `app` (resumen)

| Miembro | Qué es |
|---|---|
| `app.el` | Elemento raíz. |
| `app.workspace` | Contenedor del área de trabajo (sin pestañas de documentos). |
| `app.commands` | §5. |
| `app.context` | §5.4. |
| `app.ribbon` | `.activate(tabId)`, `.active`, `.collapse(bool)`, `.collapsed`, `.get(controlId)` → elemento, `.update(controlId, cambios)` (p. ej. `{ label, options }`), `.setTabs(def)` (reemplaza la cinta), `.refresh()`. |
| `app.backstage` | `.open(pageId)`, `.close()`, `.isOpen`. |
| `app.quickAccess` | `.set(lista)`. |
| `app.statusbar` | §8. |
| `app.panes` | §9. |
| `app.documents` | §10. |
| `app.tables` | §13. |
| `app.dialog(opts)` y atajos | §16 bis. |
| `app.contextMenu(evento | {x, y}, items)` | Abre un menú contextual con elementos de §4.3. |
| `app.theme` / `app.setTheme(t)` / `app.density` / `app.setDensity(d)` | §12. |
| `app.on` / `app.off` | §14. |
| `app.destroy()` | Quita todo y los escuchas globales. |

## 16. Íconos

Set propio en SVG, monocromo, trazo fino (estilo Fluent 2 «Regular», caja de 20 × 20), incluido en la biblioteca y **coloreado con `currentColor`** (se ve bien en claro, oscuro y deshabilitado). Se usan por nombre en `icon`. Los SVG se basan en *Fluent UI System Icons* (licencia MIT, Microsoft; aviso en `src/office/icons/LICENSE`) y llevan nombres en español; los que no existen allí se dibujan aparte con el mismo trazo.

Nombres garantizados desde 0.1 (la lista puede crecer; ninguno se quita):

- **Archivo:** `archivo-nuevo` `abrir` `guardar` `guardar-como` `guardar-todo` `imprimir` `vista-previa` `exportar` `importar` `compartir` `correo` `cerrar` `inicio` `informacion` `historial` `recientes` `carpeta` `carpeta-abrir` `documento` `documentos` `pdf` `xml` `excel` `csv` `zip`
- **Edición:** `deshacer` `rehacer` `cortar` `copiar` `pegar` `pegar-especial` `eliminar` `editar` `agregar` `quitar` `buscar` `reemplazar` `seleccionar-todo` `portapapeles` `renombrar`
- **Tabla y datos:** `tabla` `fila-insertar` `fila-eliminar` `columna-insertar` `columnas` `filtrar` `filtro-quitar` `ordenar-asc` `ordenar-desc` `ordenar` `agrupar` `desagrupar` `sumatoria` `calculadora` `actualizar` `sincronizar` `descargar` `subir` `base-datos`
- **Formato:** `negrita` `cursiva` `subrayado` `alin-izq` `alin-centro` `alin-der` `alin-just` `color-texto` `color-fondo` `bordes` `fuente`
- **Vista:** `zoom-mas` `zoom-menos` `pantalla-completa` `panel-izq` `panel-der` `panel-inferior` `cinta` `modo-claro` `modo-oscuro` `tactil` `teclado` `ventana` `cuadricula` `lista`
- **Negocio:** `factura` `recibo` `timbrar` `cancelar-cfdi` `validar` `sello` `pago` `dinero` `banco` `poliza` `cuenta` `balanza` `libro` `nomina` `empleado` `empleados` `empresa` `usuario` `usuarios` `calendario` `reloj` `reporte` `grafica-barras` `grafica-lineas` `grafica-pastel` `tablero` `etiqueta` `codigo-barras` `impresora` `licencia` `llave` `candado` `nube` `nube-desconectada` `enlace` `notificacion` `mensaje` `telefono`
- **Estado y navegación:** `exito` `advertencia` `error` `ayuda` `configuracion` `opciones` `mas` `menu` `check` `chev-arriba` `chev-abajo` `chev-izq` `chev-der` `flecha-arriba` `flecha-abajo` `flecha-izq` `flecha-der` `atras` `favorito` `pin` `filtro-embudo`

```js
InduxsoftOffice.icon('guardar', 20)      // <span class="ox-ico"> listo para insertar
InduxsoftOffice.icons.names()            // lista
InduxsoftOffice.icons.add('mi-icono', '<svg …>')   // la app agrega los suyos (mismo trazo, viewBox 0 0 20 20)
```

## 16 bis. Diálogos y menú contextual

```js
const r = await app.dialog({
  title: 'Descargar CFDI', icon: 'descargar',
  content: elemento | 'texto' | (el) => {…},
  width: 480,                     // o 'sm' (360) | 'md' (520) | 'lg' (760)
  modal: true,                    // false = no modal: se puede seguir usando la app y mover el diálogo
  buttons: [ { id: 'ok', label: 'Descargar', primary: true },
             { id: 'cancel', label: 'Cancelar', cancel: true } ],
  onButton: (id, dlg) => true     // devolver false evita que cierre (validación)
});                                // r = id del botón, o 'cancel' con Esc / X
await app.alert('Se guardó', { kind: 'ok' });                        // kind: info|ok|warn|error
const si = await app.confirm('¿Eliminar 3 filas?', { danger: true });  // true/false
const nombre = await app.prompt('Nombre del libro', { value: 'Libro 1' });  // texto o null
```

Los modales atrapan el foco, se cierran con Esc y devuelven el foco al control que los abrió. Los no modales se pueden arrastrar por el título y tienen botón minimizar a la barra de estado. Para un diálogo en **ventana propia de Windows** la app usa `appdesk.windows.open({ modal: true })` (manual §5); esa página puede usar la misma biblioteca con `InduxsoftOffice.createDialogPage(def)` (solo título, contenido y botones), para que se vea igual — **pendiente 0.2**.

## 17. Uso en AppDesk

- Funciona igual en el navegador y en AppDesk; no requiere `window.appdesk`. Si existe, se usa para: `windows.closing` (§10), notificaciones de `statusbar.message({ notify: true })` → `appdesk.notify`, y `clipboard.writeText` como respaldo de copiar.
- **Precache:** agrega a tu lista de `precache` (manual §3.5) las entradas de `src/office/precache.json` con la ruta donde publiques la biblioteca (o cópiala dentro de tu app). Son 2 archivos (JS y CSS) más `edit-table` si la usas; los íconos van dentro del JS.
- No usa Service Workers, `fetch` ni almacenamiento fuera de `localStorage` (claves `<id>.ox.*`).

## 18. Ejemplo mínimo

```html
<body>
<div id="app"></div>
<div id="trabajo"><edit-table id="cfdis" multi-select="checkbox">…</edit-table></div>
<script>
const app = InduxsoftOffice.createApp(document.getElementById('app'), {
  id: 'induxsoft.ejemplo', title: 'Ejemplo', appMark: { text: 'E' }, theme: 'auto',
  quickAccess: ['file.save', 'edit.undo', 'edit.redo'],
  backstage: { items: [ { id: 'inicio', label: 'Inicio', icon: 'inicio', page: { type: 'home' } },
                        { id: 'guardar', label: 'Guardar', icon: 'guardar', command: 'file.save' },
                        { id: 'opciones', label: 'Opciones', icon: 'configuracion', page: { type: 'options' }, position: 'bottom' } ] },
  ribbon: { tabs: [ { id: 'inicio', label: 'Inicio', groups: [
    { label: 'Portapapeles', controls: [
      { type: 'split', command: 'table.paste', label: 'Pegar', icon: 'pegar', size: 'large', items: [ { command: 'table.paste', label: 'Pegar' } ] },
      { command: 'edit.cut', label: 'Cortar', icon: 'cortar', shortcut: 'Ctrl+X' },
      { command: 'table.copy', label: 'Copiar', icon: 'copiar' } ] },
    { label: 'Datos', controls: [
      { command: 'table.find', label: 'Buscar', icon: 'buscar', size: 'large' },
      { type: 'menu', label: 'Exportar', icon: 'exportar', size: 'large', items: [
        { command: 'table.export.xlsx', label: 'Excel', icon: 'excel' },
        { command: 'table.export.csv', label: 'CSV', icon: 'csv' } ] } ] } ] } ] },
  documents: { tabs: false },
  statusbar: { left: [ { id: 'listo', text: 'Listo' } ], right: [ { id: 'suma', type: 'table-summary' }, { id: 'zoom', type: 'zoom' } ] },
  commands: {
    'file.save': { label: 'Guardar', icon: 'guardar', shortcut: 'Ctrl+S', run: () => guardar() },
    'edit.undo': { label: 'Deshacer', icon: 'deshacer', shortcut: 'Ctrl+Z', run: () => {}, enabled: () => false },
    'edit.redo': { label: 'Rehacer', icon: 'rehacer', shortcut: 'Ctrl+Y', run: () => {}, enabled: () => false }
  }
});
app.workspace.append(document.getElementById('trabajo'));
</script>
```

## 19. Compatibilidad y cambios

- 0.x: se agregan campos y comandos; renombrar o quitar sube la versión menor y se anota abajo. 1.0 congela el contrato: después solo se agrega.
- Lo que la biblioteca no conozca en la definición se ignora con un aviso en consola (`[ox] campo desconocido: …`), no truena.
- Preguntas o cambios al contrato de las apps (conversaciones C–F): por issue en este repo con la etiqueta `office`, o a la conversación B.

### Pendiente para 0.2 (no usar todavía)
Cinta simplificada, paneles que se arrastran a otro lado o flotan, `createDialogPage` para ventanas de AppDesk, personalizar la cinta por el usuario.

## 20. Agregados en 1.0 (respecto a 0.1)

Todo es opcional; lo de 0.1 funciona igual.

- **Comandos:** `table.cut` (copia la celda activa y la vacía), `table.filter.byValue` (arg `{ field, value }`), `ox.focus.next` / `ox.focus.prev` (F6 / Shift+F6). `Alt+F` abre Archivo; `Ctrl+/` abre la lista de atajos.
- **Evento:** `statuschange` `{ id, value }` (p. ej. el usuario movió el zoom de la barra de estado).
- **`app.ribbon`:** `.el`, `.keytips(open)`. **`app.quickAccess`:** `.list()`.
- **`app.documents`:** `.get(id)`, `.update(id, { title, icon, closable, data, dirty })`, `.dirty`; `close(id, { reason })` devuelve `Promise<boolean>` y, con `guardOnClose`, pregunta Guardar / No guardar / Cancelar también al cerrar una pestaña sucia. Menú contextual de la pestaña: Cerrar / Cerrar los demás / Cerrar todos.
- **`app.panes`:** `.list()`, `.isVisible(id)`; doble clic en el divisor restablece el tamaño.
- **`app.statusbar`:** `.get(id)`; `set` de un id que no existe y trae `type` crea el elemento.
- **`app.dialog`:** la promesa trae `.close(id)` y `.el`; los botones aceptan `danger`; `onButton` puede devolver una promesa.
- **`app.backstage`:** `.page`, `.el`. Página `home`: `greeting`, `templates`, `recent` (lista, función o promesa), `templatesTitle`, `recentTitle`. Página `options`: `sections: [{ title, description, render(el, ctx) }]` además de Apariencia.
- **`app.tables`:** `.options(el)`; definición `tables: { auto, register: [{ id, …opts }] }`. La función de `contextMenu` recibe en `ctx` `row`, `col`, `field`, `value`, `cell` y `defaultItems`. El resumen de la barra de estado también ofrece Recuento numérico, Mínimo y Máximo (clic derecho). `edit-table.focus()` enfoca la celda activa (o la primera).
- **`ctx.control`** (comandos ejecutados desde la cinta): `{ id, type, el, def }`.
- **`edit-table` 2.0.0-beta.5:** `pasteText(tsv, { at, addRows, headers, fill })`, evento cancelable `BeforePaste`, `'paste'` en `EditTable.features` (readme, sección EditTable).

### Comportamientos que conviene saber
- **Teclado:** los atajos de la app corren aunque el foco esté en una `edit-table`, salvo mientras se edita una celda, donde mandan las teclas del editor. `Alt+letra` de pestaña también funciona con el foco en la tabla.
- **`table.active`:** sigue encendido mientras la última tabla enfocada siga visible, aunque el foco pase a la cinta; así los botones de la cinta actúan sobre ella.
- **Archivo:** cubre toda la ventana, incluida la barra de título (Office deja la barra de título visible).
- **Sin implementar en 1.0:** `tooltip.image` y `simplified`; siguen reservados con lo de «Pendiente para 0.2».

## 21. Agregados en 1.1.0

Todo es opcional; una app de 1.0 se ve y funciona igual.

- **Pestañas que no caben:** cuando la fila se queda sin espacio, las últimas pasan a un menú «Más» (antes se cortaban). La activa siempre queda a la vista; las contextuales no se pliegan.
- **Íconos a color:** `icon: 'img("/ruta/ventas.png")'` dibuja la imagen con sus propios colores (PNG o SVG). `url(…)` sigue siendo una máscara de un color.
- **`corners: 'square'`:** quita las esquinas redondeadas de la cinta, los menús, Archivo y los diálogos (`html[data-ox-corners="square"]`).
- **`embedded: true`:** solo la cinta y Archivo, dentro de una página que ya existe. `host` toma el alto de la cinta; no se dibujan área de trabajo ni barra de estado; no se cambian el tema (`data-et-theme`), el esquema de color ni el título de la página. Lo usa el entorno web de V12 (webshell). Si la página tiene tablas propias, conviene `tables: { auto: false }`.
- **`InduxsoftOffice.icons.isColor(nombre)`:** dice si el ícono es `img(…)`.
