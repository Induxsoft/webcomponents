# Induxsoft Controls

Descripción de las funciones y propiedades de los Web Components:

- **[EditSelect](#EditSelect)** (Input select editable)
- **[InputKey](#InputKey)** (Control de búsqueda y selección de datos)
- **[CheckList](#CheckList)** (Lista de verificación)
- **[StackEdit](#StackEdit)** (Pila de elementos ordenables)
- **[EditTable](#EditTable)** (Tabla editable)
- **[OpCanva](#OpCanva)** (Editor de elementos de un plano)
- **[DateRange](#DateRange)** (Controles de rango de fechas)
- **[SafeInput](#SafeInput)** (Entrada con validación personalizada)
- **[MediaList](#MediaList)** (Lista de archivos multimedia)
- **[InduxsoftOffice](docs/office/contrato-1.0.md)** (Interfaz de escritorio estilo Microsoft 365: cinta, Archivo, paneles, diálogos; [guía para AppDesk](docs/office/guia-appdesk.md), [galería](examples/office/index.html))
___

<a name="EditSelect"></a>

## EditSelect

#### Métodos:
- **setValue(value, allowFocus)**: Establece el valor del select.
   - value: (text) Valor a establecer.
   - allowFocus: (bool - opcional, def: true) Establece el foco y la selección automática el input editable.
- **getValue()**: Retorna el valor del select.

#### Atributos del componente:
 - **edit-options**: (bool - opcional, def: false) Establece que las opciones puedan ser editables.
 - **manual-text**: (opcional, def: "Escribir manualmente...") Establece el texto a mostrar para la opción editable.
 - **control-styles**: (opcional) Establece los estilos personalizados que se le aplicarán al control (ej: input{border:1px solid red;}).

#### Ejemplo:

```
<edit-select id="micontrol1" name="opcion" edit-options="true" manual-text="Editar manualmente" value="" control-styles="">
    <option value="1">Opción 1</option>
    <option value="2">Opción 2</option>
    <option value="3">Opción 3</option>
    <option >Opción 4</option>
</edit-select>
```
___

<a name="InputKey"></a>

## InputKey:


#### Propiedades:
 - **data**: (array obj) Establece los datos a usar en la selección de registros.
 - **searchData**: (text) Establece el campo a considerar en la búsqueda de un registro.
 - **columns**: (text, def:*) Establece los campos a mostrar en la tabla de resultados de búsqueda.
 - **colcaptions**: (text, def:*) Establece los encabezados de la tabla de resultados de búsqueda.
 - **change_event**: Se dispara cuando se establece un nuevo valor al componente.

#### Métodos:
 - **findValue(id)**: Retorna un elemento dentro del objeto de datos que coincida con el valor especificado establecido en la propiedad searchData y el identificador proporcionado.
   - id: (text) cadena con el valor a buscar.
 - **getValue()**: Retorna el objeto seleccionado en la tabla de datos.
 - **setValue(value)**: Establece el valor del control.
   - value: (obj - opcional): Objeto con la información a establecer.
 - **clear()**: limpia la información del objeto seleccionado y los controles del componente.
 - **addEventListener(ename, func)**: Sobrescribe el escuchador de eventos del componente con el definido por el usuario en la propiedad 'change_event'.
   - ename: (text) Nombre del evento.
   - func: (obj) función a disparar con el evento.

#### Atributos del componente:
 - **data-key**: (requerido) Establece el campo a guardar al seleccionar un registro.
 - **data-search**: (requerido) Establece el campo a considerar en la búsqueda de un registro.
 - **data-text**: (opcional) Establece el campo a mostrar en la descripción del registro seleccionado.
 - **data-value**: (opcional) Establece los datos a usar en la selección de registros (ej: [{sys_pk:1,codigo:'001',nombre:'Bob'}, ...]).
 - **data-source**: (opcional) Establece el endpoint para la obtención de registros.
 - **columns**: (opcional) Establece los campos a mostrar en la tabla de resultados de búsqueda (ej: "codigo,nombre", def: valores de todos los campos).
 - **colcaptions**: (opcional) Establece los encabezados de la tabla de resultados de búsqueda (ej: "Código, Nombre", def: nombre de todos los campos).
 - **add-url**: (opcional) Establece el endpoint para la adición de nuevos registros.
 - **edit-url**: (opcional) Establece el endpoint para la edición del registro seleccionado.
 - **search-value**: (opcional) Texto a mostrar por defecto en el campo de búsqueda.
 - **text-value**: (opcional) Texto a mostrar por defecto en el campo de descripción.
 - **box-title-text**: (opcional) Texto a mostrar en el título del buscador.
 - **box-placeholder-text**: (opcional) Texto a mostrar en el placeholder del buscador.
 - **box-nodata-text**: (opcional) Texto a mostrar cuando no haya datos para mostrar.
 - **empty-search**: (opcional) Con la caja de búsqueda vacía (F4 o el botón sin texto) busca este valor en lugar de mostrar «Escribe para buscar»: así se puede ver el catálogo sin saber qué teclear. Vacío o `true` es `%`, la convención de V12 para «todos» (en el enlace CRUD-L del motor `element`, `f.codigo__like=%` devuelve la primera página). Sin el atributo, como antes.
 - **disabled**: (bool, opcional, def: "false") Desabilita los controles del componente.
 - **required**: (bool, opcional, def: "false") Establece que el campo tenga datos antes de enviarse el formulario.
 - **control-styles**: (opcional) Establece los estilos personalizados que se le aplicarán al control (ej: input{border:1px solid red;}).

#### Claves en URL's:
 - **@search**: (opcional) Valor del parámetro a buscar establecido en el campo de búsqueda del componente.
 - **@key**: (opcional) Valor "data-key" del registro seleccionado.
 - **@text**: (opcional) Descripción "data-text" del registro seleccionado.

#### Ejemplo:

```
<input-key 
    id="micontrol2"
    name="cliente"
    data-key="sys_pk"
    data-search="codigo"
    data-text="nombre"
    data-value='[{"sys_pk":1, "codigo":"001", "nombre":"Bob"}]'
    columns="codigo,nombre"
    colcaptions="Código,Nombre"
    box-title-text="Seleccione un cliente"
    box-placeholder-text="Buscar cliente"
    box-nodata-text="No se encontraron clientes">
</input-key>
```
___

<a name="CheckList"></a>

## CheckList:

#### Propiedades:
 - **data**: (array obj) Datos de la lista.
 - **locked**: (bool - opcional, def: false) Elementos marcados ya no pueden desmarcarse.
 - **doneStyle**: (number - opcional - def: 0) Visualización de elementos marcados: 0-Permanecen en su sitio, 1-Desaparecen, 2-Se apilan en una lista en la parte inferior.
 - **canRemove**: (bool - opcional, def: false) Pueden eliminarse elementos.
 - **canEdit**: (bool - opcional, def: false) Pueden editarse elementos.
 - **canMove**: (bool - opcional, def: false) Pueden moverse elementos.
 - **canCheck**: (bool - opcional, def: true) Pueden marcarse como completados o actualizar su progreso.
 - **onItemChanged**: Se dispara cuando se modifica un elemento.
 - **onItemChecked**: Se dispara cuando se completa (o desmarca) un elemento.
 - **onItemMoved**: Se dispara cuando un elemento ha sido movido a otra posición en el árbol de lista.

#### Métodos:
 - **_refreshView()**: Actualiza la interfaz de la lista.
 - **setData(obj)**: Establece los datos de la lista.
   - obj: (array obj) Array de objetos a mostrarse en la lista.
 - **getData(withoutmeta)**: Retorna los datos de la lista.
   - withoutmeta: (bool - opcional, def: false) Devuelve los datos sin la propiedad meta.
 - **getItem(id, withoutindex)**: Retorna la información de un elemento de la lista.
   - id: (text) Identificador del elemento.
   - withoutindex: (bool - opcional, def: true) Elimina la información del índice del elemento.

#### Atributos del componente:
 - **data**: (opcional) datos de la lista.
 - **data-locked**: (bool - opcional, def: false) Elementos marcados ya no pueden desmarcarse.
 - **data-done-style**: (number - opcional, def: 0) Visualización de elementos marcados: 0-Permanecen en su sitio, 1-Desaparecen, 2-Se apilan en una lista en la parte inferior.
 - **can-remove**: (bool - opcional, def: false) Pueden eliminarse elementos
 - **can-edit**: (bool - opcional, def: false) Pueden editarse elementos
 - **can-move**: (bool - opcional, def: false) Pueden moverse elementos
 - **can-check**: (bool - opcional, def: true) Pueden marcarse como completados o actualizar su progreso.

#### Ejemplo:

```
<check-list 
    id="micontrol3"
    data=""
    data-locked="false" 
    data-done-style="1" 
    can-remove="true" 
    can-edit="true" 
    can-move="true" 
    can-check="true">
</check-list>
```
___

<a name="StackEdit"></a>

## StackEdit

#### Propiedades:
 - **data**: (array obj) Datos de la pila.
 - **captionA**: (text) Campo a mostrar en la esquina superior derecha de los elementos de la pila.
 - **captionB**: (text) Campo a mostrar en la esquina superior izquierda de los elementos de la pila.
 - **captionC**: (text) Campo a mostrar en la esquina inferior derecha de los elementos de la pila.
 - **captionD**: (text) Campo a mostrar en la esquina inferior izquierda de los elementos de la pila.
 - **title**: (text) Campo a mostrar como título de los elementos de la pila.
 - **subtitle**: (text) Campo a mostrar como subtítulo de los elementos de la pila.
 - **colorField**: (text) Color del texto de los elementos de la pila (def: #000).
 - **backColorField**: (text) Color de fondo de los elementos de la pila (def: #FFF).
 - **onElementClick**: Se dispara cuando se hace clic en un elementos de la pila.

#### Métodos:
 - **_refreshView()**: Actualiza la interfaz de la pila.
 - **setData(obj)**: Establece los datos de la pila.
   - obj: (Array obj - opcional) Array de objetos a mostrarse en la pila.
 - **getData()**: Retorna los datos de la pila.
 - **_getItem(id)**: Retorna la información de un elemento de la pila.
   - id: (text) Identificador del elemento.

#### Atributos del componente:
 - **data**: (opcional) datos de la pila.
 - **caption-a**: (opcional) Campo a mostrar en la esquina superior izquierda de los elementos de la pila.
 - **caption-b**: (opcional) Campo a mostrar en la esquina superior derecha de los elementos de la pila.
 - **caption-c**: (opcional) Campo a mostrar en la esquina inferior izquierda de los elementos de la pila.
 - **caption-d**: (opcional) Campo a mostrar en la esquina inferior derecha de los elementos de la pila.
 - **title**: (opcional) Campo a mostrar como título de los elementos de la pila.
 - **subtitle**: (opcional) Campo a mostrar como subtítulo de los elementos de la pila.
 - **color-field**: (opcional, def: #000) Color del texto de los elementos de la pila.
 - **backcolor-field**: (opcional, def: #FFF) Color de fondo de los elementos de la pila.
 - **control-styles**: (opcional) Establece los estilos personalizados que se le aplicarán al control (ej: input{border:1px solid red;}).
 - **styles-field**: (opcional) Especifica el campo en el objeto del array (data) con los estilos para cada contenedor de los elementos de la pila.

#### Ejemplo:
```
<stack-edit 
    id="micontrol4"
    caption-a="a" 
    caption-b="b"
    caption-c="c"
    caption-d="d" 
    title="title" 
    subtitle="subtitle" 
    color-field="#000" 
    backcolor-field="#FFF"
    styles-field="styles"
    data='[{"a":"01-01-2001","b":"Activo","c":"Verde","d":"Uno","title":"Item Verde","subtitle":"Este es un item de color Verde"}]'>
</stack-edit>
```
___

<a name="EditTable"></a>

## EditTable

#### Propiedades:
 - **[Events](https://github.com/Induxsoft/EdiTable.js#eventos)**: Eventos que se disparan en los procesos de los controles.
 - **TheadRowIndex**: (number, def:0) Establece el índice de la fila en la tabla que es el encabezado de la misma.
 - **AutoAddRow**: (bool, def:true) Permite la inserción de filas nuevas en la tabla de forma automática.
 - **AutoDelRow**: (bool, def:true) Permite la inserción entre filas así como su eliminación.
 - **EverMove**: (bool, def:true) Si es true, desplazamiento a la izquierda en la primera celda sube una fila y se mueve a la última, a la derecha en la última baja una fila y va a la primer celda.
 - **PagOffSet**: (number, def:10) Número de desplazamiento de filas con AvPag PrevPag.
 - **DataArray**: (Array obj) Array de objetos asociado a las filas.
 - **ColumnsDefaultType**: (text, def:"Text") Disponibles: Text, Number, Date, DateTime, Memo, Check, Select, Custom, NoEditable
 - **Columns**: (Array obj) Array de objetos con información de las filas.
 - **ShowAsTree**: (bool, def:false) Establece la vista de la tabla en arbol.
 - **CanMoveRow**: (bool, def:false, si ShowAsTree es true def: true) Establece que las filas puedan ser movidas de posición.
 - **TreeOptions**: (obj) Objeto de configuración de los campos a considerar para las operaciones de la vista en arbol. Si no se establece se inicia con las propiedades asignadas o por defecto de (Key, ParentKey y Childs).
 - **Key**: (text, def: "id") Campo que contiene el identificador de la fila.
 - **ParentKey**: (text, def: "idp") Campo que contiene el identificador de la fila padre.
 - **Childs**: (text, def: "__items") Campo que almacena una lista de filas hijas.
 - **ButtonOnClick**: Se dispara cuando se da click en el botón creado por la propiedad button en el atributo de las columna.
 - **onTdPaint**: Se dispara al crearse el elemento td de la fila.
 - **NumFormat**: (obj) Objeto con la configuración de caracter para la separación de miles y decimales para columnas con el atributo format en true.
 - **hiddeSelector**: (bool, def: false) Oculta el selector de edición de la celda.
 - **hiddeRowSelector**: (bool, def: false) Oculta el selector de selección de la fila.

#### Métodos:
 - **DeleteCurrentRow()**: Elimina la fila seleccionada.
 - **UpdateRow(row)**: Actualiza los valores que se muestran de la fila especificada. Retorna *true* si se completó la tarea, en caso contrario: *false*.
   - row: (number) Índice de la fila.
 - **UpdateData()**: Actualiza los objetos del dataArray con los valores todas las filas de la tabla.
 - **UpdateDataMember(row, field, value, stopfire)**: Actualiza el objeto del dataArray de la fila especificada. Retorna la información del **objeto** de la fila especificada.
   - row: (number) Índice de la fila.
   - field: (text) Nombre del campo a actualizar.
   - value: (text) Valor del campo a actualizar.
   - stopfire: (bool - opcional, def: false) Detiene la ejecución del evento descendiente *FieldUpdated* del elemento en cuestión.
 - **AddRow()**: Agrega una nueva fila a la tabla.
 - **RowIndexOfTd(td)**: Retorna el índice del elemento *tr* de la celda especificada, -1 si la celda es *undefined* o *null*.
   - td: (HTMLTableCellElement) Referencia a un elemento *td* de la tabla.
 - **CurrentRowIndex()**: Retorna el índice de la fila *tr* de la celda *td* actualmente seleccionada, -1 si no hay niguna celda selccionada.
 - **CurrentColIndex()**: Retorna de índice de la celda *td* actualmente seleccionada en relación a su fila, -1 si la celda es *null*, o no pertenece a una fila *tr*.
 - **CellFocus(td)**: Establece el foco a la celda *td* especificada.
   - td: (HTMLTableCellElement) Referencia a un elemento *td* de la tabla.
 - **pasteText(tsv, opts)** (2.0.0-beta.5, `EditTable.features` incluye `'paste'`): pega texto separado por tabuladores (el formato de Excel) a partir de la celda activa. Cada celda pasa por el mismo camino que una edición del usuario (*BeforeUpdateCell*, *ConfirmEdition* con `e.paste = true`, *FieldUpdated*); se saltan las columnas que el usuario no podría editar y se convierte según el tipo (Number, Date, Check, Select). Devuelve `{rows, cells, skipped, added}`.
   - opts.at: (obj - opcional) `{row, col}` donde empezar; por omisión, la celda activa.
   - opts.addRows: (bool - opcional) agrega filas si el texto trae más que las que quedan (solo con AutoAddRow).
   - opts.headers: (bool - opcional) la primera línea son títulos de columna; por omisión se detecta.
   - opts.fill: (bool - opcional) un solo valor con varias filas seleccionadas llena esa columna en todas.
   - Evento **BeforePaste** (cancelable): `e.detail.text` se puede cambiar antes de pegar.
 - **addEventListener(tipo, fn)** (2.0.0-beta.6): los eventos de *Events* (`EdiTable.Const.Events`: `entercell`, `fieldupdated`, `beforepaste`…) siguen yendo al manejo propio, uno por evento, como siempre. `rowopen`, `datachange`, `rowdragstart` y `rowchange` son eventos DOM del host y se registran siempre.
   - Eventos DOM estándar que pasan al host sin `native-events="true"`: `focus`, `blur`, `focusin`, `focusout`, `dragstart`, `drag`, `dragend`, `dragenter`, `dragover`, `dragleave`, `drop`, `pointer*`, `mousedown`, `mouseup`, `mousemove`, `mouseover`, `mouseout`, `mouseenter`, `mouseleave`, `touch*`, `wheel`, `copy`, `cut`, `paste` y `contextmenu`.
   - El clic y el teclado (`click`, `dblclick`, `auxclick`, `keydown`, `keyup`, `keypress`) y `input`, `beforeinput` y `change` siguen ignorándose salvo con `native-events="true"` (hay páginas que ya los registran y no deben empezar a recibirlos).
   - Un nombre que no es de la tabla ni DOM estándar se ignora y se avisa una vez por nombre en la consola, a nivel *debug* («Verbose» en DevTools): `[edit-table] evento no reconocido: …; usa native-events="true"`.
 - **RowDrag** / atributo **row-drag="external"** (2.0.0-beta.6, `EditTable.features` incluye `'rowDrag'`): las filas se pueden arrastrar hacia otro elemento de la página (un árbol, una carpeta, otra lista) **sin reordenarse**. Si `can-move-row` está activo (también el predeterminado de `show-tree`), manda `can-move-row` y `row-drag` no hace nada.
   - Al empezar el arrastre se dispara en el host `rowdragstart` (CustomEvent, `bubbles`, `composed`, cancelable) con `e.detail = { rows, indices, dataTransfer, originalEvent }`: las filas seleccionadas (multi-select, solo las que pasan el filtro) si la fila arrastrada está en la selección, o solo esa fila. El consumidor llena `dataTransfer` (`setData`, `effectAllowed`, `setDragImage`); `e.preventDefault()` cancela el arrastre. De antemano va `application/x-edit-table-rows` con los índices en JSON.
   - Funciona con filas virtuales, árbol, grupos y paginación: `draggable` se pone en la fila solo al presionar sobre ella y se quita al soltar. No arrastra desde controles (el editor de la celda, casillas, botones) ni desde la columna de selección; mientras dura el arrastre, las filas llevan la clase `et-row-dragsrc`. Con `row-drag` arrastrar sobre una fila no selecciona texto.
   - El atributo no se observa: se lee en cada arrastre si la tabla cargó con él. Para encenderlo después en una tabla que no lo traía, asignar `RowDrag = 'external'`; `RowDrag = null` vuelve al atributo y cualquier otro valor lo apaga.
   ```js
   tabla.addEventListener('rowdragstart', (e) => {
       e.detail.dataTransfer.setData('text/plain', e.detail.rows.map(r => r.uuid).join('\n'));
       e.detail.dataTransfer.effectAllowed = 'copy';
   });
   ```

#### Atributos del componente:
 - **data**: (opcional) datos de la tabla (ej: [{"title1":"value1"},...]).
 - **control-styles**: (opcional) Establece los estilos personalizados que se le aplicarán al control (ej: input{border:1px solid red;}).
 - **show-tree**: (opcional): Establece la vista de la tabla en arbol (true/false, def: false).
 - **parentkey**: (opcional): Campo que contiene el identificador de la fila padre (def: idp).
 - **key**: (opcional): Campo que contiene el identificador de la fila (def: id).
 - **childs-field**: (opcional): Campo que almacena una lista de filas hijas (def: __items).
 - **can-move-row**: (opcional): Establece que las filas puedan ser movidas (true/false, def: false, si show-tree es true def: true).
 - **hidde-selector**: (opcional): Oculta el selector de edición de la celda (true/false, def: false).
 - **hide-row-selector**: (opcional): Oculta el selector de selección de la fila (true/false, def: false).
 - **row-drag**: (opcional, 2.0.0-beta.6): `external` hace arrastrables las filas hacia fuera de la tabla sin reordenarlas (evento `rowdragstart`; ver *RowDrag*). Con `can-move-row` activo no tiene efecto.
 - **native-events**: (opcional): `true` deja pasar a `addEventListener` cualquier evento que no sea de la tabla (por ejemplo `click` y `keydown`).
 - **row-buttons**: (opcional, 2.0.0-beta.8, `EditTable.features` incluye `'rowbuttons'`): `true` pinta arriba de la tabla la barra de acciones de los detalles de V12 (como «Agregar» y «Remover» de ventas): un texto de ayuda a la izquierda y los botones **Agregar renglón** y **Quitar renglón** a la derecha, para quien no conoce los atajos (flecha abajo en el último renglón, Ctrl+Insert, Ctrl+Supr).
   - *Agregar* enfoca el último renglón si ya está vacío o agrega uno al final y lo enfoca (respeta *AutoAddRow*). *Quitar* borra el renglón actual por el mismo camino que Ctrl+Supr (*BeforeRowDelete*, *RowDeleted*, totales, `datachange`, valor del formulario) y está apagado si no hay renglón actual (respeta *AutoDelRow*). En una tabla de formulario (`name`), quitar el único renglón deja uno vacío para capturar.
   - La barra se oculta cuando la tabla es de solo lectura o está deshabilitada (`readonly`, `disabled`, `<fieldset disabled>`, o la compuerta `when` de `element.client.js`) y no se imprime.
   - **row-add-text** / **row-delete-text**: textos de los botones (def. «Agregar renglón» / «Quitar renglón»; p. ej. «Agregar herramienta»). **row-buttons-hint**: texto de ayuda (`""` lo oculta).
   - Métodos **AddRowFromButton()** y **DeleteRowFromButton()** (lo mismo que los botones) y propiedad **RowButtons** (encender o apagar después de cargar). Sin el atributo no se dibuja nada.
 - **Teclear sin pausa** (2.0.0-beta.10, `EditTable.features` incluye `'keyqueue'`; pruebas: `node tests/tecleo/run.mjs`): las teclas que llegan mientras se abre el editor de una celda se repiten en orden también en las celdas siguientes («7 Enter 9 Enter» captura dos), con cualquier `enter-mode`. Las que falten se descartan si el foco sale de la tabla. En una columna `Number`, `-` y `.` como primera tecla se conservan (`-5`, `.5`); si la página ya los vuelve a escribir desde *InputCreated*, no se duplican. Desde 2.0.0-beta.11 también esperan las teclas que llegan mientras Enter, F2 o Supr abren la celda: «Enter Tab» sin pausa en un `Select` (o en cualquier columna) daba un `TypeError` y sacaba el foco de la tabla. No requiere atributos.
 - **shortcut-propagation**: (opcional, 2.0.0-beta.10; propiedad **ShortcutPropagation**): `true` deja que Ctrl (o Meta) con una letra que la tabla no usa llegue a la página cuando hay una celda marcada, para atajos como Ctrl+S; la acción del navegador sigue cancelada. Ctrl+C, V, X y A no cambian. Sin el atributo, esas teclas se quedan en la tabla.
 - **Salir de la rejilla con el teclado** (2.0.0-beta.9, `EditTable.features` incluye `'tabexit'`; pruebas: `node tests/foco/run.mjs`):
   - Sin atributo no cambia nada.
   - **tab-exit**: (opcional) `true` cambia lo que hacen Tab y Esc, como en las hojas de cálculo. También se activa con `data-et-tab-exit="true"` en un ancestro (por ejemplo `<html>` o `<body>`); `tab-exit="false"` en una tabla la deja como antes. Se lee al cargar; la propiedad **TabExit** lo cambia después.
     - La tabla es una parada de Tab (`tabindex="0"` en el host si no trae uno): al llegar con Tab o Mayús+Tab entra a la celda donde estaba, o a la primera. Un `focus()` desde código no entra a ninguna celda.
     - **Mayús+Tab** va a la izquierda y sube de renglón (antes iba a la derecha, igual que Tab).
     - **Tab** en la última celda del último renglón sale al siguiente control. Antes bajaba y agregaba un renglón vacío; los renglones se siguen agregando con flecha abajo en el último. **Mayús+Tab** en la primera celda del primer renglón sale al anterior. Con secuencia de captura (`tab-order`, `tab-skip`), lo mismo en su última y su primera celda. Con `row-buttons`, Mayús+Tab desde la primera celda pasa por sus botones.
     - **Ctrl+Tab** y **Ctrl+Mayús+Tab** salen al siguiente y al anterior desde cualquier celda, donde el navegador entrega esas teclas a la página (WebView2 sí; Chrome y Firefox las usan para cambiar de pestaña). En un memo, Ctrl+Tab sigue confirmando y pasando a la celda siguiente.
     - **Esc** en una celda que no se está editando suelta el foco al siguiente control; **Mayús+Esc**, al anterior. Con un editor abierto, Esc lo cancela como siempre. El Esc no llega a la página, pero el segundo Esc ya lo atiende el control al que salió: en un modal o en una pantalla que se cierra con Esc, dos Esc seguidos la cierran. Se saltan los controles deshabilitados, ocultos y con `tabindex="-1"`; dentro de un `<dialog>` modal solo cuenta lo del diálogo; si no hay nada después, el foco se suelta.
     - Al salir se confirma la edición abierta; si no se puede (validación), el foco se queda en la celda.
   - Método **FocusOut(dir)**: saca el foco hacia el siguiente control (`1`) o el anterior (`-1`), con o sin `tab-exit`.

#### Atributos de las columnas del componente:
 - **type**: (opcional, def: Text) Tipo de celda: Text,Number,Date,DateTime,Memo,Check,Select,Custom,NoEditable (def:Text).
 - **field**: (opcional) Nombre del campo donde se guardará el valor de la celda.
 - **default**: (opcional) Valor por defecto de la celda al iniciarse.
 - **options**: (opcional) Datos de las opciones de una columna de tipo Select (ej: {"a":"Opción 1","b":"Opción 2","c":"Opción 3"}).
 - **button**: (opcional): Muestra un botón de función personalizada en la celda de la columna indicada (true/false, def:false).
 - **buttondata**: (opcional): Contenido HTML del botón de función personalizada (def: svg/icon(...)).
 - **textalign**: (opcional): Establece la alineación del texto de la columna (ej: "start/left, center, end/right").
 - **format**: (opcional): Establece el formateo de números para columnas de tipo Number y NoEditable (true/false, def: false).
 - **decs**: (opcional): Cantidad de decimales a redondear cuando el atributo format es true.
 - **prefix**: (opcional): Prefijo del contenido de la celda cuando el atributo format es true (ej: $).
 - **sufix**: (opcional): Sufijo del contenido de la celda cuando el atributo format es true (ej: MXN).
 - **thousandssep**: (opcional): Establece la separación de miles cuando el atributo format es true (true/false, def: false).
 - **show-option-text**: (opcional, 2.0.0-beta.8, columnas `Select` sin `keyfield`): `true` hace que la celda muestre el texto de `options` («Activo») en lugar de la llave guardada (`1`); el dato, el envío y el editor siguen usando la llave. Sin el atributo la celda muestra la llave, como siempre.
 - En una columna `Select`, **Enter** confirma la opción y pasa a la celda siguiente, como en las de texto (antes solo Tab o un clic; Ctrl+Enter sigue igual). 2.0.0-beta.8.

#### Captura en formularios sin JavaScript (form, Lookup y formula):
Todo es opcional: sin estos atributos la tabla se comporta como antes. Página de prueba: [`src/demo-declarativo.html`](src/demo-declarativo.html) (una venta con renglones, sin JS propio); pruebas: `node tests/declarativo/run.mjs` (puppeteer-core).

- **El componente es *form-associated*** (`static formAssociated = true`, `ElementInternals`). Atributos del host:
  - **name**: (opcional) con él la tabla participa en su `<form>` (envío, `new FormData(form)`, `form.reset()`). Sin `name` no envía nada.
  - **data-form-format**: (opcional, def: `json`) `json` envía un solo campo `name` con el JSON de las filas (`[{"producto":"P001","cantidad":"3",…}]`); `dotted` envía un campo por valor: `renglones.0.producto=P001&renglones.0.cantidad=3&renglones.1.producto=…` (el formato que convierte a colecciones el enlace CRUD-L).
  - **data-form-fields**: (opcional) lista de campos que se envían (ej: `producto,cantidad,precio`); por omisión, todos los de la fila salvo los que empiezan con `__`.
  - **data-form-key**: (opcional) con `data-form-fields`, la **llave de la fila** se envía siempre aunque no esté en la lista, para que el servidor identifique las filas guardadas (sin ella, el motor de V12 borra y reinserta los renglones en `update`). Por omisión es el atributo `key` de la tabla si se declaró y, si no, `sys_pk`; `data-form-key="campo"` elige otra (puede ser ruta) y `data-form-key=""` lo desactiva. Solo va si la fila la trae con valor (las filas nuevas no la envían) y no se repite si ya está listada. Sin `data-form-fields` se envían todos los campos y no hace falta.
  - Las **filas vacías** (sin valores, o solo con el `default` de sus columnas) no se envían; las columnas `formula` se envían con su valor al día. Si al cargar no hay filas, la tabla deja una vacía para empezar a capturar; con *AutoAddRow* (por omisión) la flecha abajo en la última fila agrega otra, **sin límite**.
  - **disabled** (en la tabla o en un `<fieldset disabled>`): de solo lectura y fuera del envío. **readonly** (se lee al cargar): de solo lectura, pero sí se envía. **form.reset()** regresa las filas con que se cargó.
  - Propiedad **FormRows** (solo lectura): las filas tal como se enviarían. Propiedad **form**: el formulario asociado.
- **SetLookupDefaults(field, attrs)** (2.0.0-beta.8): completa los atributos de una columna Lookup que el `edit-th` no declaró (`data-source`, `data-text`, `columns`, `empty-search`…), para que un cliente los derive del modelo (lo usa `element.client.js` 0.3). Lo declarado gana; devuelve los nombres que puso o `null` si `field` no es Lookup.
- **Columna de búsqueda** `edit-th type="Lookup"`:
  - **data-source**: endpoint con `@search` (la misma convención que *InputKey*: el texto va codificado y en minúsculas salvo `search-case="keep"`), o **data-source-array** con los registros en JSON.
  - **data-key**: (def: el `field`) campo del registro que se guarda en `field`. **data-search**: (def: data-key) campo en que se busca. **data-text**: descripción que muestra la lista.
  - **data-fill**: (opcional) `destino:origen,…`: al elegir, copia campos del registro a otras columnas de la fila (ej: `descripcion:descripcion,precio:precio1`).
  - Con `induxsoft.controls.js` cargado, la búsqueda usa un *InputKey* interno (headless, anclado a la celda; `autoselect="exact"` por omisión): con un texto que coincide exacto o con un solo resultado elige sin abrir la lista; si hay varios, abre la lista (flechas, Enter, Esc). F4 o el botón de la celda (`button="true"` por omisión) abren la lista. Se pasan al InputKey `columns`, `colcaptions`, `autoselect`, `search-case`, `request-timeout`, `strict`, `empty-search` (F4 con la celda vacía lista el catálogo), `box-*-text`, `theme`, `palette`, `density` y `texts` de la columna. Sin `induxsoft.controls.js` solo elige la coincidencia exacta o el resultado único. Confirmar sin cambiar el texto no vuelve a buscar (no pisa lo que se editó en las columnas de `data-fill`); con el texto vacío se limpia el campo.
- **Columnas calculadas** `edit-th formula="cantidad*precio"`: expresión con los campos de la fila, números, `+ - * / %`, paréntesis y las funciones `round(x[, decimales])`, `abs`, `min`, `max`, `floor`, `ceil`. No usa `eval`: un parser propio (`EditTable.Formula.compile(expr)` / `EditTable.Formula.evaluate(expr, fila)`) rechaza cualquier otra cosa. Un campo vacío o que no es número vale 0; el texto `1,234.50` vale 1234.5; dividir entre 0 deja la celda vacía. Se recalcula al cambiar cualquier campo de la fila y al dibujar las filas (`_printRows`); la columna es de solo lectura salvo `readonly="false"`. Para el total en el pie, **summary="sum"** (ver arriba).
- **Campos con ruta** (documentos con referencias como objeto, p. ej. el `read` del motor: `{"producto": {"sys_pk":1,"codigo":"P001",…}, "cantidad":2}`): `field="producto.codigo"` lee y escribe `fila.producto.codigo` y crea el objeto si falta. Valen también en `data-fill` (destino y origen: `data-fill="producto.sys_pk:sys_pk,producto.descripcion:descripcion,precio:precio1"`), en `formula` (`cantidad * producto.peso`), en `data-form-fields` (`producto.codigo,cantidad,precio`) y en el orden, totales y agrupación. Al enviar, `dotted` aplana los objetos (`renglones.0.producto.codigo=P001`) y `json` manda objetos anidados. Una fila con objetos es vacía si ninguna de sus hojas tiene valor. En una columna Lookup con ruta, `data-key` vale por omisión la última parte (`codigo`) y, si se elige otra referencia (o se vacía), el objeto (`producto`) se queda solo con la llave y los destinos de `data-fill` que caen en él, sin datos de la anterior (`sys_pk`). Una llave propia que contiene punto (`{"producto.codigo": …}`) gana sobre la ruta: sin rutas, todo es igual que antes.
- **Evento rowchange** (DOM, `bubbles` y `composed`; se puede escuchar en el `<form>`): tras cada cambio real de un campo de una fila (todo lo que pasa por `UpdateDataMember`: edición, Lookup, API), ya con las `formula` de la fila al día. `detail`: `{ index, row, field }` (`row` es el objeto de `DataArray`). La elección de un Lookup emite uno solo (`field` = el de la columna). No se emite al cargar, al recalcular fórmulas, con `stopfire` ni si el valor no cambió; altas y bajas de filas se ven con `datachange`. Sirve para que un cliente externo (p. ej. `element.client.js`) recalcule los totales de la raíz leyendo `DataArray`/`FormRows`.
- **shadow-mode**: (opcional, def: `closed`) `shadow-mode="open"` abre el shadow DOM (`table.shadowRoot`) para depurar o para pruebas automáticas. Se lee al inicializar.
- `EditTable.features` incluye `'form'`, `'lookup'` y `'formula'`.

```
<form method="post" action="/guardar">
  <edit-table name="renglones" data-form-format="dotted">
    <edit-thead><edit-tr>
      <edit-th field="producto" type="Lookup" data-source="/productos?q=@search" data-key="codigo" data-text="descripcion"
               data-fill="descripcion:descripcion,precio:precio1">Producto</edit-th>
      <edit-th field="descripcion">Descripción</edit-th>
      <edit-th field="cantidad" type="Number" default="1">Cantidad</edit-th>
      <edit-th field="precio" type="Number" format="true" decs="2">Precio</edit-th>
      <edit-th field="importe" type="Number" formula="round(cantidad*precio, 2)" summary="sum" format="true" decs="2">Importe</edit-th>
    </edit-tr></edit-thead>
  </edit-table>
  <button>Guardar</button>
</form>
```

#### Ejemplo:
```
<edit-table id="micontrol5" style="width: 100%;">
    <edit-thead>
        <edit-tr>
            <edit-th type="Text" field="uno">Título 1</edit-th>
            <edit-th type="Text" field="dos" default="Valor 2">Título 2</edit-th>
            <edit-th type="Select" keyfield="opcion_clave" options='{"a":"Opción 1","b":"Opción 2","c":"Opción 3"}'>Título 2</edit-th>
            <edit-th type="Text" field="cuatro">Título 4</edit-th>
        </edit-tr>
    </edit-thead>
</edit-table>
```

___

<a name="OpCanva"></a>

## OpCanva

#### Propiedades:

 - **scale**: (number, def:354) Valor numérico que representa la proporción de las dimensiones reales de un objeto a la representación gráfica del canva.
 - **dpi**: (number, def:96) Valor numérico que representa la densidad de pixeles por pulgada en el canva.
 - **zoom**: (number, def:100) Valor numérico que define el % de acercamiento o alejamiento de los objetos del canva.
 - **design**: (bool, def:true) Valor booleano que define si se podrá mover y redimensionar los objetos del canva.
 - **unit**: (text, def: cm) Unidad de medida para representar objetos dentro del canva ["cm","m","in","ft","yd"].
 - **fit**: (number. def:1) Valor numérico que representa el ajuste de posición y tamaño de los objetos del canva.
 - **lx**: (number, def:5000) Establece la longitud en 'X' o ancho del canva.
 - **ly**: (number, def:2500) Establece la longitud en 'Y' o alto del canva.
 - **backgroundColor**: (text/css, def:#FFF) Color de fondo del canva.
 - **backgroundPic**: (text, def:none) URL de una imagen para visualizarse como el fondo del canva.
 - **data**: (Array obj) Datos de los objetos del canva.
 - **clickEvent**: Se dispara cuando se hace clic en un elemento del canva, envía como parámetro los datos del elemento.
 - **resizingEvent** Se dispara cuando se redimensiona un elemento del canva, envía como parámetro los datos del elemento, la dimensión en alto y la dimensión en ancho.

#### Métodos:
 - **setData(data)**: Establece los valores de los elementos del canva.
   - data: (Array obj) Valor a establecer.
 - **getData()**: Retorna los datos de los elementos del canva.
 - **getItem(id)**: Retorna los datos del elemento especificado.
   - id: (number) identificador del elemento.
 - **addItem(obj)**: Agrega un elemento al canva.
   - obj: (object) Datos del elemento a agregar.
 - **removeItem(id)**: Eliminar un elemento del canva.
   - id: (number) Identificador del elemento.
 - **setScale(scale, refreshView = true)** Establece la escala del canva.
   - scale (number) valor de escala.
   - refreshView (bool) indica si se refresca la vista del canva.
 - **getScale()** Obtiene la escala del canva.
 - **setDpi(dpi, refreshView = true)** Establece el dpi del canva.
   - dpi (number) valor del dpi.
   - refreshView (bool) indica si se refresca la vista del canva.
 - **getDpi()** Obtiene el valor de dpi del canva.
 - **setUnit(unitSymbol, refreshView = true)** Establece la unidad de medida del canva.
   - unitSymbol (text) valor de la lista de unidades disponibles: ["cm","m","in","ft","yd"].
   - refreshView (bool) indica si se refresca la vista del canva.
 - **getUnit()** Obtiene la unidad de medida establecida en el canva.
 - **setZoom(z, refreshView = true)** Establece el valor del zoom del canva.
   - z (number) valor del zoom
   - refreshView (bool) indica si se refresca la vista del canva.
 - **getZoom()** Obtiene el valor establecido de zoom del canva.
 - **setFit(fit, refreshView = true)** Establece el valor de ajuste de posición y tamaño de los elementos del canva.
   - fit (number) valor de ajuste
   - refreshView (bool) indica si se refresca la vista del canva.
 - **getFit()** Obtiene el valor establecido del fit.
 - **setLXY(lx,ly, refreshView = true)** Establece el alto y ancho del contenedor de los elementos del canva.
   - lx (number) valor en ancho.
   - ly (number) valor en alto.
   - refreshView (bool) indica si se refresca la vista del canva.
 - **getLX()** Obtien el valor en ancho del contenedor de elementos del canva.
 - **getLY** Obtiene el valor en alto del contenedor de elementos del canva.

#### Atributos del componente:
 - **scale**: (number - opcional) Valor numérico que representa la proporción de las dimensiones reales de un objeto a la representación gráfica del canva (def: 354).
 - **dpi**: (number - opcional) Valor numérico que representa la densidad de pixeles por pulgada en el canva (def: 96).
 - **zoom**: (number - opcional) Valor numérico que define el % de acercamiento o alejamiento de los objetos del canva (def: 100).
 - **design**: (bool - opcional) Valor booleano que define si se podrá mover y redimensionar los objetos del canva (def: true).
 - **unit**: (text) Unidad de medida para representar objetos dentro del canva ["cm","m","in","ft","yd"] (def: cm).
 - **fit** (number - opcional) Valor numérico que representa el ajuste de posición y tamaño de los objetos del canva (def: 1).
 - **lx** (number - opcional) Establece la longitud en 'X' o ancho del canva (def: 5000).
 - **ly** (number - opcional) Establece la longitud en 'Y' o alto del canva (def: 2500)
 - **background-color** (text/css - opcional) Color de fondo del canva (def: #FFF). 
 - **background-pic** (text- opcional) URL de una imagen para visualizarse como el fondo del canva.
 - **data** (text/json - opcional) Datos de los objetos del canva.

#### Ejemplo:

```
<op-canva
    id="micontrol6"
    scale="354"
    dpi="96"
    zoom="100"
    design="true"
    unit="m"
    fit="1"
    lx="50"
    ly="25"
    background-color="#F5F5F5"
    background-pic=""
    data='[{"x":4,"y":4,"lx":20,"ly":10,"id":"556d852dbee9486ab432eb04411a2df5","overlapping":true,"locked":false,"sizable":true,"html":"<h4>HTML1</h4>","title":"My Title1","subtitle":"Subtitle text1","caption-a":"A1","caption-b":"B1","caption-c":"C1","caption-d":"D1","background-color":"green","background-image":"","color":"#FFF"},
    {"x":13,"y":10,"lx":15,"ly":8,"id":"556d852dbee9486ab432eb04411a2df6","overlapping":false,"locked":false,"sizable":true,"html":"<h4>HTML2</h4>","title":"My Title2","subtitle":"Subtitle text2","caption-a":"A2","caption-b":"B2","caption-c":"C2","caption-d":"D2","background-color":"#FFF","color":"#555"}]'>
</op-canva>
```

___

<a name="DateRange"></a>

## DateRange

#### Métodos:
- **setData(obj)**: Establece el valor de la fecha inicial y final.
   - obj: (Object) Valor a establecer.
- **getData()**: Retorna el valor de la fecha inicial y final.

#### Atributos del componente:
 - **hidden-input-name-start**: (text - opcional) Nombre del elemento input que guardará el valor de la fecha inicial.
 - **hidden-input-name-end**: (text - opcional) Nombre del elemento input que guardará el valor de la fecha final.
 - **start**: (text - opcional) Fecha inicial en formato: YYYY-mm-dd.
 - **end**: (text - opcional) Fecha final en formato: YYYY-mm-dd
 - **data**: (text/json - opcional) JSON con la información de fecha final e inicial, ej: {"start":"2023-01-01","end":"2023-12-31"}

#### Ejemplo:

```
<date-range
    id="micontrol7"
    hidden-input-name-start="dt_start"
    hidden-input-name-end="dt_end"
    start=""
    end=""
    data='{"start":"2023-01-01","end":"2023-12-31"}'>
</date-range>
```


___

<a name="SafeInput"></a>

## SafeInput

#### Propiedades:

 - **onChanging**: Se dispara al confirmar la edición del input, envía como parámetro el valor anterior y el nuevo valor del input, Si se establece se deberá retornar una promesa que devuelva en resolve un valor booleano que indica que se cancela la edición si es true, y se confirma la edición si es false.

#### Métodos:
- Sin métodos

#### Atributos del componente:
 - **type**: (text - opcional) Tipo de input [text,email,number,textarea,date,time,datetime,select] (def: text).
 - **data-select**: (text/json - opcional) Objeto de datos clave-valor que establecen las opciones del input cuando es de tipo select, ej: {"val1":"text1", "val2":"text2"}.
 - **name**: (text - opcional) Nombre del elemento input.
 - **placeholder**: (text - opcional) Texto a mostrar en la caja de entrada (input).
 - **hidden-input**: (bool - opcional) Define si se crea un elemento input oculto fuera el web component para ser tomado por formularios o selectores (def: false).

#### Ejemplo:

```
<safe-input 
    id="micontrol8"
    type="text"
    input-name="nombre"
    value="Example value"
    placeholder="Safe-Input"
    hidden-input="true">
</safe-input>
```


___

<a name="MediaList"></a>

## MediaList

#### Propiedades:

 - **canArrange**: Pueden ordenar elementos (true/false, def: true)
 - **canDrag**: Pueden arrastrar elementos (true/false, def: true)
 - **canDrop**: Pueden colocar elementos (true/false, def: true)
 - **canDelete**: Pueden eliminar elementos (true/false, def: true)
 - **highlightFirst**: Marcar el primer elemento (true/false, def: true)
 - **mediaProp**: Nombre del campo que indica la ubicación del recurso (def: url)
 - **miniatureProp**: Nombre del campo que indica la ubicación de la miniatura del recurso (def: mini)
 - **backColorMedia**: Color de fondo de los elementos media (ej: #FFF o white, def: #FFF)
 - **outlineSelected**: Remarcar el elemento seleccionado (true/false, def: false)
 - **maxSizeMedia**: Valor que se aplica al alto y ancho máximo de los elementos (ej: 12rem, def: 8rem)
 - **onClicking**: Se dispara al hacer click sobre un elemento de la lista, envía como parámetro los datos del elemento.

#### Métodos:
 - **setData(data)**: Establece los valores de los elementos de la lista.
   - data: (Array obj) Valores a establecer.
 - **getData(withoutid=true)**: Retorna los datos de los elementos de la lista.
   - withoutid: (bool) Indica si el valor devuelto por la función retornará el id de cada elemento.
 - **addMedia(mediaData)**: Agrega un elemento a la lista
   - mediaData: (obj) Datos del elemento a agregar.
 - **removeMediaByIndex(index)**: Elimina un elemento de la lista.
   - index: (number) Indice del elemento a eliminar.
 - **refreshView()**: Actualiza la vista de lista.

#### Atributos del componente:
 - **data**: (opcional): Datos de la lista (ej: [{"url":"imagen.png", "mini":"miniimagen.png", ...}, ...] ).
 - **can-arrange**: (opcional): Pueden ordenar elementos (true/false, def: true)
 - **can-drag**: (opcional): Pueden arrastrar elementos (true/false, def: true)
 - **can-drop**: (opcional): Pueden colocar elementos (true/false, def: true)
 - **can-delete**: (opcional): Pueden eliminar elementos (true/false, def: true)
 - **highlight-first**: (opcional): Marcar el primer elemento (true/false, def: true)
 - **media-prop**: (opcional): Nombre del campo que indica la ubicación del recurso (def: url)
 - **miniature-prop**: (opcional): Nombre del campo que indica la ubicación de la miniatura del recurso (def: mini)
 - **back-color-media**: (opcional): Color de fondo de los elementos media (ej: #FFF o white, def: #FFF)
 - **outline-selected**: (opcional): Remarcar el elemento seleccionado (true/false, def: false)
 - **max-size-media**: (opcional): Valor que se aplica al alto y ancho máximo de los elementos (ej: 12rem, def: 8rem)

#### Ejemplo:

```
<media-list
    id="micontrol9"
    data='[{"url":"", "mini":""}]'
    can-arrange="true"
    can-drag="true"
    can-drop="true"
    can-delete="true"
    highlight-first="true"
    media-prop="url"
    miniature-prop="mini">
</media-list>
```

## InduxsoftExcel (exportar a Excel)

`src/js/induxsoft.controls.excel.js` genera archivos **XLSX** (y CSV) en el navegador, **sin dependencias**. Es una biblioteca general: sirve para arreglos de objetos, tablas HTML normales y `edit-table`, y **no depende de EdiTable ni supone que esté cargado** (el componente tampoco la carga). Ejemplo: `examples/excel-demo.html`. Pruebas: `node tests/excel/run.mjs` (ver `tests/excel/README.md`).

```html
<script src="src/js/induxsoft.controls.excel.js"></script>
<script>
  InduxsoftExcel.download(miArreglo, 'clientes');                  // arreglo -> clientes.xlsx
  InduxsoftExcel.download('#ventas', 'ventas');                    // <table> por selector
  const blob = InduxsoftExcel.fromEditTable(document.getElementById('productos'));
</script>
```

Se expone como `window.InduxsoftExcel` (o `globalThis` fuera del navegador) y como `module.exports` (CommonJS, p. ej. Node 18+ con `require`). Con ESM, impórtalo por efecto (`import './induxsoft.controls.excel.js'`) y usa `globalThis.InduxsoftExcel`; el archivo no usa `export` para no romper la carga con `<script>`.

### Funciones

Todas las `from*` son **sincrónicas** y devuelven un `Blob` XLSX (ZIP sin compresión). Las variantes `*Async` devuelven `Promise<Blob>` comprimido con DEFLATE.

| Función | Qué recibe |
|---|---|
| `fromArray(rows, opts)` | Arreglo de objetos planos. |
| `fromTable(tableOrSelector, opts)` | `<table>` HTML o selector CSS. Si recibe un `edit-table`, delega en `fromEditTable`. |
| `fromEditTable(table, opts)` | `edit-table`. Se reconoce por *duck typing* (`DataArray` y `Columns`), sin `instanceof` ni referencias a la clase. |
| `fromData({columns, rows, summary}, opts)` | La forma base; las tres anteriores la usan. |
| `fromDataAsync`, `fromArrayAsync`, `fromTableAsync`, `fromEditTableAsync` | Lo mismo, con DEFLATE. |
| `workbook([{name, source, opts}, ...])` | Libro de varias hojas; `source` puede ser arreglo, tabla, `edit-table`, selector u objeto `{columns, rows}`. Devuelve `{toBlob(), toBlobAsync(opts), download(nombre)}`. Los nombres repetidos se desambiguan: `Arreglo`, `Arreglo (2)`. |
| `download(sourceOrBlob, fileName, opts)` | Descarga un `Blob` o convierte cualquier fuente a XLSX y la descarga. Agrega `.xlsx` si el nombre no termina en `.xlsx` ni `.csv`. |
| `toCSV(source, opts)` | String CSV (RFC 4180, CRLF) de cualquier fuente. |
| `exportEditTable(table, opts)` | Atajo: `download(table, export-name o id)`. |
| `getEditTableData(table, opts)` | El objeto `{columns, rows, summary}` que se arma desde un `edit-table`. |

En realidad las cuatro `from*` aceptan cualquier fuente y deciden por su tipo; los nombres distintos son para que el código se lea mejor.

### `fromData`: columnas

`columns: [{field, title, type, format, width, decs, prefix, sufix, thousandssep, numFmt, options, value, hidden}]` (o una lista de nombres de campo).

- `type`: `Text`, `Memo`, `Number`, `Date`, `DateTime`, `Check`, `Select`, `Custom`, `NoEditable` (como EdiTable; sin distinguir mayúsculas). `NoEditable` con `format="true"` se trata como número.
- **Números** (`Number`): se guardan como número. `format: 'true'` con `decs`, `thousandssep`, `prefix` y `sufix` se traduce a formato de Excel: `prefix:'$', decs:2, thousandssep:'true'` → `"$"#,##0.00`. Si no hay `format` pero sí alguno de esos atributos, también se aplica. `numFmt`, o un `format` que no sea `true`/`false`/`relative`, se usa tal cual como código de Excel (p. ej. `'0.000%'`). Un texto como `"$ 1,234.50 MXN"` se limpia a 1234.5; si no es número, queda como texto.
- **Fechas** (`Date`, `DateTime`): se guardan como serial de Excel con formato `dd/mm/yyyy` o `dd/mm/yyyy hh:mm` (opciones `dateFormat` y `dateTimeFormat`). Aceptan `Date` e ISO (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm[:ss]`, también con espacio); se toman en hora local, sin zona. Lo que no es fecha queda como texto.
- **Check y booleanos**: por omisión se escriben como texto `Sí`/`No` (lo mismo que muestra EdiTable y legible en cualquier Excel); con `raw: true` o `booleans: 'bool'`, como booleano de Excel. Textos `sí`, `si`, `true`, `1`, `on`, etc. cuentan como verdadero.
- **Select**: si el valor es una llave de `options`, se exporta el texto de la opción (con `raw: true`, la llave).
- `field` admite rutas con punto (`cliente.nombre`) y `value: row => ...` calcula el valor.
- `width`: CSS (`120px`, `10rem`, `15ch`) o número de caracteres. Si no hay, se estima por el contenido (entre 6 y `maxWidth`, 60 por omisión).
- `summary: {field: valor}` agrega una fila de totales en negritas; si la primera columna no tiene valor, lleva `Total` (`summaryLabel`).
- Texto: se quitan los caracteres de control inválidos en XML, se escapan `& < > "`, se conservan los espacios y saltos de línea, y se corta a 32,767 caracteres (límite de Excel).

### `fromArray`

- Sin `opts.columns`, las columnas son las llaves en orden de aparición revisando **todas** las filas, y el tipo se infiere por los valores: número (también texto numérico del locale), fecha (`Date`, ISO o fecha del locale; `DateTime` si alguna trae hora), booleano (`Check`) o texto. Si se mezclan tipos, la columna es texto. Los objetos anidados se escriben como JSON.
- `opts.columns` acepta objetos de columna o nombres de campo; las columnas sin `type` también se infieren.
- `opts.summary` agrega la fila de totales.

### `fromTable`

- `thead` es el encabezado (puede tener varias filas), `tbody` el cuerpo y `tfoot` los totales en negritas. Sin `thead`, si la primera fila es solo de `th`, se toma como encabezado.
- `colspan` y `rowspan` se vuelven celdas combinadas de Excel.
- Omite filas y columnas ocultas (`display:none`, atributo `hidden`, clases `no-print` y `hide-on-print`); `includeHidden: true` las incluye. Una columna está oculta si lo está su `th` de la última fila del encabezado o todas sus celdas.
- Toma el texto visible (`innerText`). `data-value` da el valor crudo (número con punto decimal o fecha ISO). `data-type="number|date|datetime|text|bool"` en la celda o en el `th` de la columna fuerza el tipo; `data-format` da el código de formato de Excel.
- Sin `data-type`, reconoce números escritos según el locale (`$1,234.56`, `-1,234.5`, `12.5%`, `1.234,56 €`) y conserva su formato (`"$"#,##0.00`, `0.0%`...). Los enteros con cero a la izquierda (`00123`) quedan como texto. También reconoce fechas ISO y fechas del locale.
- Nombre de hoja por omisión: `export-name`, `id` o `caption` de la tabla.

### Locale (R7)

Los números y fechas **escritos como texto** (`fromTable` y `fromArray`) se leen así:

1. la opción `locale` (BCP 47), o `decimal`, `thousands` y `dateOrder` (`'DMY'`, `'MDY'`, `'YMD'`);
2. el atributo `lang` del elemento o del ancestro más cercano, **solo si trae región** (`es-MX`, `es-CO`, `en-US`). Un `lang` sin región (`es`, `en`) cuenta como no declarado y se sigue buscando hacia arriba;
3. `document.documentElement.lang`, con la misma regla de la región;
4. si nada de lo anterior lo declara, **se infiere por el contenido de cada columna**: si algún valor trae los dos separadores, el último es el decimal (`1.234,56` → coma decimal) y fija el formato de toda la columna; si no, un valor como `1,234,567` o `1.234.567` (separador, tres dígitos y el mismo separador) indica el de miles;
5. si sigue siendo ambiguo (`12,5` o `1,234` solos): `'es-MX'` (punto decimal, coma de miles, día/mes/año).

`navigator.language` **no participa** salvo con `locale: 'auto'`: es el idioma de la interfaz del navegador, no el del contenido (Chrome en "Español" reporta `es`, que con `Intl` da el formato de España).

Los separadores y el orden de la fecha del locale salen de `Intl.NumberFormat(locale).formatToParts(1234567.5)` y `Intl.DateTimeFormat(locale).formatToParts(...)` (con 1234567.5 porque `es-ES` no agrupa los números de cuatro cifras). Siempre se aceptan ISO 8601 y `data-value`.

Fechas: `d/m/aaaa`, `m/d/aaaa` y `aaaa/m/d`, con `/`, `.` o `-`. Si alguna fecha de la columna no puede ser ambigua (primer número mayor que 12, o el segundo), ese orden se fija para **toda la columna**; si ninguna lo resuelve, decide el locale de los pasos 1–3 o, en su defecto, `es-MX` (día/mes/año).

En `fromEditTable` no se interpreta texto: se usan los valores de `DataArray` (y `table.Locale`, si existe, cuenta como locale declarado). El delimitador por omisión de `toCSV` sigue al locale de los pasos 1–3 y 5 (la inferencia por contenido no aplica al CSV). El XLSX no depende del locale porque guarda valores.

### `fromEditTable`

- Con la versión 2 del componente usa `table.getExportData(opts)`.
- Con la versión 1 arma el objeto desde `table.Columns` (title, field, type, format, decs, prefix, sufix, thousandssep, width), `table.hideColumns` y `table.DataArray`. Excluye las columnas `no-print`/`hide-on-print`, las ocultas (salvo `includeHidden`) y las de tipo `Badges`.
- Select con `keyfield`: exporta el texto (`field`); con `raw`, la llave (`keyfield`). Sin `keyfield`: el texto de la opción.
- `selectedOnly`: usa `getSelectedRows()` si existe (versión 2); en la versión 1, la fila actual.
- Nombre de hoja por omisión: atributo `export-name` o `id`.

### Opciones

| Opción | Por omisión | Efecto |
|---|---|---|
| `sheetName` | según la fuente, o `Hoja1` | Se sanea: máx. 31 caracteres, sin `[]:*?/\` ni apóstrofo al inicio o al final. |
| `selectedOnly` | `false` | Solo filas seleccionadas (`edit-table`). |
| `includeSummary` | `true` si hay `summary` | `false` quita la fila de totales. |
| `includeHidden` | `false` | Incluye columnas (y en tablas, filas) ocultas. |
| `raw` | `false` | Valores sin traducir: llave de Select, booleanos de Excel; en CSV, punto decimal. |
| `booleans` | `'text'` | `'bool'` escribe booleanos de Excel. `trueText`/`falseText` cambian `Sí`/`No`. |
| `dateFormat`, `dateTimeFormat` | `dd/mm/yyyy`, `dd/mm/yyyy hh:mm` | Formato de fecha de Excel. |
| `freeze`, `autoFilter` | `true` | Fijar el encabezado y poner autofiltro. |
| `maxWidth` | `60` | Ancho máximo estimado, en caracteres. |
| `locale`, `decimal`, `thousands`, `dateOrder` | ver R7 | Lectura de texto. `locale: 'auto'` usa `navigator.language`. |
| `compress` | `true` | Solo en `*Async`: `false` usa STORE. |
| `fileName` | | Nombre para `download`/`exportEditTable`. |
| `delimiter` (CSV) | `;` si el locale usa coma decimal, si no `,` | Fuerza el delimitador. |
| `bom` (CSV) | `false` | Antepone BOM UTF-8 para que Excel abra bien los acentos. |

### Lo que genera y por qué

- **ZIP propio** con CRC32. Las funciones sincrónicas usan **STORE** (sin compresión): no hay API sincrónica de compresión en el navegador y así no se necesita ninguna biblioteca. Las `*Async` usan `CompressionStream('deflate-raw')` (unas 9 veces más chico) y, si el navegador no la tiene, regresan a STORE.
- **SpreadsheetML mínimo**: `[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/worksheets/sheetN.xml`, `xl/styles.xml` y `xl/sharedStrings.xml`. Se usa **sharedStrings** (no `inlineStr`) porque cada texto distinto se guarda una vez por libro: con textos repetidos el archivo es más chico, y es la forma que más programas leen. `docProps/core.xml` se omite (es opcional).
- Encabezado en negritas, panel fijado bajo el encabezado, autofiltro (con `_xlnm._FilterDatabase`), anchos de columna, celdas combinadas y fila de totales en negritas.
- Rendimiento medido en Chromium headless: 20,000 filas × 10 columnas en unos 0.3–0.5 s (sincrónico, 7.4 MB) y 0.4–0.8 s (asíncrono, 0.85 MB).

### CSV

`toCSV(source, opts)` devuelve texto RFC 4180: campos entre comillas si llevan el delimitador, comillas o saltos de línea; comillas duplicadas; líneas con CRLF. Los números van sin separador de miles y con el separador decimal del locale (con `raw`, punto); las fechas `Date` como `AAAA-MM-DD[ HH:mm:ss]`; los booleanos `Sí`/`No`. Para descargarlo: `InduxsoftExcel.download(new Blob([csv], {type: 'text/csv'}), 'archivo.csv')`.
