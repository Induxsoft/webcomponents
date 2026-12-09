// Galería de InduxsoftOffice: una app de ejemplo («Comprobantes demo») que usa todos los controles del contrato 0.1.
// Datos ficticios. Parámetros de la URL: ?theme=claro|oscuro|auto  &density=normal|tactil  &backstage=inicio
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const $ = (s) => document.querySelector(s);

  // ---------- datos ficticios ----------
  const nombres = ['Abarrotes La Ceiba', 'Papelería Centro', 'Ferretería El Clavo', 'Servicios Contables Demo', 'Transportes del Sur',
    'Farmacia San Miguel', 'Restaurante Los Arcos', 'Taller Mecánico Ruiz', 'Consultores Asociados', 'Distribuidora Norte'];
  function filas(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const sub = Math.round(((i * 7919) % 50000 + 350) * 100) / 100;
      out.push({
        folio: 'A-' + String(1001 + i), fecha: `2026-11-${String(1 + (i % 28)).padStart(2, '0')}`,
        rfc: 'XAXX0101010' + String(i % 10).padStart(2, '0'), nombre: nombres[i % nombres.length],
        tipo: i % 5 === 0 ? 'Egreso' : 'Ingreso', estado: i % 9 === 0 ? 'Cancelado' : 'Vigente',
        subtotal: sub, iva: Math.round(sub * 16) / 100, total: Math.round(sub * 116) / 100
      });
    }
    return out;
  }

  // ---------- estado de la demo ----------
  const st = { bold: false, italic: false, underline: false, align: 'izq', vista: 'tabla', fuente: 'Segoe UI', tamano: 11,
    color: '#c00000', fondo: '#ffff00', regla: true, cuadricula: false, estilo: 'normal', zoom: 100, historial: [] };
  const log = (t) => { const el = $('#bitacora'); if (el) { const li = document.createElement('li'); li.textContent = `${new Date().toLocaleTimeString()} · ${t}`; el.prepend(li); } };
  const demo = (label) => (arg) => log(`${label}${arg !== undefined ? ' (' + (typeof arg === 'object' ? JSON.stringify(arg) : arg) + ')' : ''}`);

  // ---------- definición ----------
  const def = {
    id: 'induxsoft.galeria-office',
    title: () => `Comprobantes demo — Galería InduxsoftOffice ${InduxsoftOffice.version}`,
    appMark: { text: 'CD', color: '#0f6cbd' },
    theme: q.get('theme') || 'auto',
    density: q.get('density') || 'normal',
    quickAccess: ['file.save', 'edit.undo', 'edit.redo', { command: 'ox.theme', arg: 'oscuro', icon: 'modo-oscuro', label: 'Tema oscuro' }, 'ox.density'],
    search: { placeholder: 'Buscar (Alt+Q)', command: 'demo.search' },
    titleEnd: [{ type: 'button', command: 'demo.cuenta', icon: 'usuario', label: 'Usuario Demo' }],

    backstage: {
      title: 'Archivo',
      items: [
        { id: 'inicio', label: 'Inicio', icon: 'inicio', page: { type: 'home', greeting: 'Buenas tardes',
          templates: [{ label: 'Comprobante en blanco', icon: 'archivo-nuevo', command: 'file.new' }, { label: 'Nómina', icon: 'nomina', command: 'file.new', arg: 'nomina' }],
          recent: () => [{ label: 'Recibidos noviembre 2026', description: 'Hoy, 15:20', icon: 'excel', command: 'demo.abrir', arg: 1 },
            { label: 'Emitidos octubre 2026', description: 'Ayer', icon: 'excel', command: 'demo.abrir', arg: 2 }] } },
        { id: 'nuevo', label: 'Nuevo', icon: 'archivo-nuevo', page: { type: 'custom', title: 'Nuevo', render: (el) => { el.innerHTML = '<p>Página propia de la app: aquí van las plantillas.</p>'; } } },
        { id: 'abrir', label: 'Abrir', icon: 'abrir', page: { type: 'list', title: 'Abrir', items: () => [
          { label: 'Recibidos noviembre 2026', description: 'C:\\Comprobantes\\2026-11', icon: 'carpeta', command: 'demo.abrir', arg: 1 },
          { label: 'Emitidos octubre 2026', description: 'C:\\Comprobantes\\2026-10', icon: 'carpeta', command: 'demo.abrir', arg: 2 }] } },
        { id: 'guardar', label: 'Guardar', icon: 'guardar', command: 'file.save' },
        { id: 'guardar-como', label: 'Guardar como', icon: 'guardar-como', command: 'file.saveAs' },
        { id: 'imprimir', label: 'Imprimir', icon: 'imprimir', command: 'file.print' },
        { id: 'exportar', label: 'Exportar', icon: 'exportar', page: { type: 'list', title: 'Exportar', items: [
          { label: 'Libro de Excel (.xlsx)', description: 'Las filas de la tabla activa', icon: 'excel', command: 'table.export.xlsx' },
          { label: 'Valores separados por comas (.csv)', icon: 'csv', command: 'table.export.csv' }] } },
        '-',
        { id: 'info', label: 'Información', icon: 'informacion', page: { type: 'info', title: 'Información', render: (el) => { el.innerHTML = '<p><b>Comprobantes demo</b>: app de ejemplo de la biblioteca. Datos ficticios.</p>'; } } },
        { id: 'cerrar', label: 'Cerrar', icon: 'cerrar', command: 'ox.document.close' },
        { id: 'cuenta', label: 'Cuenta', icon: 'usuario', position: 'bottom', page: { type: 'custom', title: 'Cuenta', render: (el) => { el.innerHTML = '<p>Usuario Demo · usuario@ejemplo.com</p>'; } } },
        { id: 'opciones', label: 'Opciones', icon: 'configuracion', position: 'bottom', page: { type: 'options' } }
      ]
    },

    ribbon: {
      tabs: [
        { id: 'inicio', label: 'Inicio', keytip: 'O', groups: [
          { id: 'portapapeles', label: 'Portapapeles', collapseIcon: 'pegar', launcher: { command: 'demo.portapapeles', label: 'Opciones del portapapeles' }, controls: [
            { type: 'split', command: 'table.paste', label: 'Pegar', icon: 'pegar', size: 'large', keytip: 'V', items: [
              { command: 'table.paste', label: 'Pegar', icon: 'pegar', description: 'Pega a partir de la celda activa' },
              { command: 'demo.pegarValores', label: 'Pegar valores', icon: 'portapapeles', description: 'Solo el texto, sin formato' },
              '-', { command: 'demo.portapapeles', label: 'Pegado especial…', icon: 'pegar-especial' }] },
            { command: 'edit.cut', label: 'Cortar', icon: 'cortar', keytip: 'X' },
            { command: 'table.copy', label: 'Copiar', icon: 'copiar', keytip: 'C' },
            { command: 'table.copyWithHeaders', label: 'Copiar con encabezados', icon: 'portapapeles', keytip: 'E' }] },
          { id: 'fuente', label: 'Fuente', collapseIcon: 'fuente', launcher: { command: 'demo.fuente', label: 'Fuente…' }, controls: [
            { type: 'stack', direction: 'row', controls: [
              { type: 'combo', id: 'fuente-nombre', command: 'demo.fuenteNombre', label: 'Fuente', width: 140, editable: true, options: ['Segoe UI', 'Aptos', 'Calibri', 'Arial', 'Consolas', 'Times New Roman'] },
              { type: 'combo', id: 'fuente-tam', command: 'demo.fuenteTam', label: 'Tamaño', width: 48, options: ['8', '9', '10', '11', '12', '14', '16', '18', '24', '36'] }] },
            { type: 'stack', direction: 'row', controls: [
              { type: 'toggle', command: 'demo.bold', label: 'Negrita', icon: 'negrita', size: 'small', shortcut: 'Ctrl+N', keytip: '1' },
              { type: 'toggle', command: 'demo.italic', label: 'Cursiva', icon: 'cursiva', size: 'small', shortcut: 'Ctrl+K', keytip: '2' },
              { type: 'toggle', command: 'demo.underline', label: 'Subrayado', icon: 'subrayado', size: 'small', shortcut: 'Ctrl+S', keytip: '3' },
              { type: 'separator' },
              { type: 'color', command: 'demo.color', label: 'Color de fuente', icon: 'color-texto', value: '#c00000', size: 'small', keytip: 'FC' },
              { type: 'color', command: 'demo.fondo', label: 'Color de relleno', icon: 'color-fondo', value: '#ffff00', size: 'small', keytip: 'H' }] }] },
          { id: 'parrafo', label: 'Párrafo', collapseIcon: 'alin-izq', controls: [
            { type: 'stack', direction: 'row', controls: [
              { type: 'toggle', command: 'demo.align', arg: 'izq', label: 'Alinear a la izquierda', icon: 'alin-izq', size: 'small' },
              { type: 'toggle', command: 'demo.align', arg: 'centro', label: 'Centrar', icon: 'alin-centro', size: 'small' },
              { type: 'toggle', command: 'demo.align', arg: 'der', label: 'Alinear a la derecha', icon: 'alin-der', size: 'small' },
              { type: 'toggle', command: 'demo.align', arg: 'just', label: 'Justificar', icon: 'alin-just', size: 'small' }] },
            { type: 'stack', direction: 'row', controls: [
              { type: 'button', command: 'demo.bordes', label: 'Bordes', icon: 'bordes', size: 'small' },
              { type: 'menu', label: 'Más', icon: 'mas', size: 'small', items: [{ command: 'demo.x', label: 'Opción A' }, { command: 'demo.x', label: 'Opción B', items: [{ command: 'demo.x', label: 'Subopción 1' }, { command: 'demo.x', label: 'Subopción 2' }] }] }] }] },
          { id: 'estilos', label: 'Estilos', collapseIcon: 'chispa', controls: [
            { type: 'gallery', id: 'galeria-estilos', command: 'demo.estilo', columns: 4, rows: 1, itemSize: 'large', items: [
              { id: 'normal', label: 'Normal', arg: 'normal', preview: '<span style="font-size:13px">AaBbCc</span>' },
              { id: 'titulo1', label: 'Título 1', arg: 'titulo1', preview: '<span style="font-size:16px;color:#0f4761">AaBbCc</span>' },
              { id: 'titulo2', label: 'Título 2', arg: 'titulo2', preview: '<span style="font-size:14px;color:#0f4761">AaBbCc</span>' },
              { id: 'enfasis', label: 'Énfasis', arg: 'enfasis', preview: '<i style="font-size:13px">AaBbCc</i>' },
              { id: 'cita', label: 'Cita', arg: 'cita', preview: '<span style="font-size:13px;color:#555">«AaBb»</span>' },
              { id: 'codigo', label: 'Código', arg: 'codigo', preview: '<code style="font-size:12px">AaBbCc</code>' }] }] },
          { id: 'edicion', label: 'Edición', collapseIcon: 'buscar', controls: [
            { command: 'table.find', label: 'Buscar', icon: 'buscar', keytip: 'FD' },
            { command: 'demo.reemplazar', label: 'Reemplazar', icon: 'reemplazar', shortcut: 'Ctrl+L', keytip: 'R' },
            { type: 'menu', label: 'Seleccionar', icon: 'seleccionar-todo', keytip: 'SL', items: [
              { command: 'table.selectAll', label: 'Seleccionar todo', icon: 'seleccionar-todo', shortcut: 'Ctrl+A' },
              { command: 'table.clearSelection', label: 'Quitar selección' }] }] }
        ] },
        { id: 'insertar', label: 'Insertar', keytip: 'B', groups: [
          { id: 'comprobantes', label: 'Comprobantes', controls: [
            { command: 'demo.nuevaFactura', label: 'Factura', icon: 'factura', size: 'large', shortcut: 'Ctrl+Shift+F', tooltip: { title: 'Nueva factura', description: 'Crea un comprobante de ingreso en blanco con los datos de la empresa.' } },
            { command: 'demo.nuevoPago', label: 'Recibo de pago', icon: 'pago', size: 'large' },
            { type: 'menu', label: 'Nómina', icon: 'nomina', size: 'large', items: [{ type: 'header', label: 'Periodo' }, { command: 'demo.x', arg: 'semanal', label: 'Semanal' }, { command: 'demo.x', arg: 'quincenal', label: 'Quincenal' }, { command: 'demo.x', arg: 'mensual', label: 'Mensual' }] }] },
          { id: 'tablas', label: 'Tablas', controls: [
            { command: 'table.rowAdd', label: 'Insertar fila', icon: 'fila-insertar', size: 'large' },
            { command: 'table.rowDelete', label: 'Eliminar fila', icon: 'fila-eliminar' },
            { command: 'table.columns', label: 'Columnas…', icon: 'columnas' }] },
          { id: 'ilustraciones', label: 'Ilustraciones', controls: [
            { type: 'menu', label: 'Gráfico', icon: 'grafica-barras', size: 'large', items: [{ command: 'demo.x', arg: 'barras', label: 'Barras', icon: 'grafica-barras' }, { command: 'demo.x', arg: 'lineas', label: 'Líneas', icon: 'grafica-lineas' }, { command: 'demo.x', arg: 'pastel', label: 'Pastel', icon: 'grafica-pastel' }] },
            { command: 'demo.x', arg: 'codigo', label: 'Código de barras', icon: 'codigo-barras' },
            { command: 'demo.x', arg: 'etiqueta', label: 'Etiqueta', icon: 'etiqueta' }] }
        ] },
        { id: 'datos', label: 'Datos', keytip: 'A', groups: [
          { id: 'obtener', label: 'Obtener datos', controls: [
            { command: 'demo.descargar', label: 'Descargar del SAT', icon: 'descargar', size: 'large', keytip: 'D' },
            { command: 'demo.importar', label: 'Importar XML', icon: 'importar', size: 'large' },
            { command: 'demo.actualizar', label: 'Actualizar', icon: 'actualizar', shortcut: 'F5' }] },
          { id: 'ordenar', label: 'Ordenar y filtrar', controls: [
            { command: 'table.sortAsc', label: 'Ordenar A→Z', icon: 'ordenar-asc' },
            { command: 'table.sortDesc', label: 'Ordenar Z→A', icon: 'ordenar-desc' },
            { command: 'table.filter.clear', label: 'Quitar filtro', icon: 'filtro-quitar' },
            { type: 'separator' },
            { command: 'table.groupBy', label: 'Agrupar', icon: 'agrupar', size: 'large' },
            { command: 'table.ungroup', label: 'Desagrupar', icon: 'desagrupar', size: 'large' }] },
          { id: 'periodo', label: 'Periodo', controls: [
            { type: 'select', command: 'demo.mes', label: 'Mes', width: 110, options: [['1', 'Enero'], ['2', 'Febrero'], ['3', 'Marzo'], ['10', 'Octubre'], ['11', 'Noviembre'], ['12', 'Diciembre']] },
            { type: 'spin', command: 'demo.ejercicio', label: 'Ejercicio', min: 2014, max: 2030, step: 1, width: 70 },
            { type: 'checkbox', command: 'demo.cancelados', label: 'Incluir cancelados' }] },
          { id: 'exportar', label: 'Exportar', controls: [
            { type: 'menu', label: 'Exportar', icon: 'exportar', size: 'large', items: [
              { command: 'table.export.xlsx', label: 'Excel', icon: 'excel', description: 'Libro .xlsx con las filas visibles' },
              { command: 'table.export.csv', label: 'CSV', icon: 'csv', description: 'Texto separado por comas' }] },
            { command: 'table.print', label: 'Imprimir tabla', icon: 'imprimir' }] }
        ] },
        { id: 'vista', label: 'Vista', keytip: 'W', groups: [
          { id: 'mostrar', label: 'Mostrar', controls: [
            { type: 'checkbox', command: 'ox.pane', arg: 'carpetas', label: 'Panel de carpetas' },
            { type: 'checkbox', command: 'ox.pane', arg: 'propiedades', label: 'Propiedades' },
            { type: 'checkbox', command: 'ox.pane', arg: 'bitacora', label: 'Bitácora' }] },
          { id: 'zoom', label: 'Zoom', controls: [
            { command: 'demo.zoom', arg: 10, label: 'Acercar', icon: 'zoom-mas', size: 'large', shortcut: 'Ctrl+Plus' },
            { command: 'demo.zoom', arg: -10, label: 'Alejar', icon: 'zoom-menos', size: 'large', shortcut: 'Ctrl+Minus' },
            { command: 'demo.zoom', arg: 0, label: '100 %', icon: 'lista' }] },
          { id: 'apariencia', label: 'Apariencia', controls: [
            { type: 'menu', label: 'Tema', icon: 'modo-oscuro', size: 'large', items: [
              { command: 'ox.theme', arg: 'auto', label: 'Usar la configuración del sistema' },
              { command: 'ox.theme', arg: 'claro', label: 'Claro', icon: 'modo-claro' },
              { command: 'ox.theme', arg: 'oscuro', label: 'Oscuro', icon: 'modo-oscuro' }] },
            { type: 'toggle', command: 'ox.density', label: 'Modo táctil', icon: 'tactil', size: 'large' },
            { type: 'toggle', command: 'ox.ribbon.toggle', label: 'Contraer cinta', icon: 'cinta', shortcut: 'Ctrl+F1' }] },
          { id: 'ventana', label: 'Ventana', controls: [
            { command: 'ox.document.next', label: 'Siguiente documento', icon: 'pestana' },
            { command: 'demo.pantalla', label: 'Pantalla completa', icon: 'pantalla-completa' }] }
        ] },
        { id: 'ayuda', label: 'Ayuda', keytip: 'Y', groups: [
          { id: 'ayuda', label: 'Ayuda', controls: [
            { command: 'app.help', label: 'Ayuda', icon: 'ayuda', size: 'large', shortcut: 'F1' },
            { command: 'ox.help.shortcuts', label: 'Atajos de teclado', icon: 'teclado', size: 'large' },
            { command: 'demo.dialogos', label: 'Probar diálogos', icon: 'ventana', size: 'large' }] },
          { id: 'dialogos', label: 'Diálogos', controls: [
            { command: 'demo.alert', label: 'Aviso', icon: 'informacion' },
            { command: 'demo.confirm', label: 'Confirmación', icon: 'advertencia' },
            { command: 'demo.prompt', label: 'Pedir texto', icon: 'editar' },
            { command: 'demo.nomodal', label: 'Diálogo no modal', icon: 'ventana' },
            { command: 'demo.progreso', label: 'Avance en la barra de estado', icon: 'sincronizar' }] }
        ] }
      ],
      contextual: [
        { id: 'tabla', label: 'Herramientas de tabla', color: 'verde', when: 'table.active', tabs: [
          { id: 'tabla-diseno', label: 'Diseño de tabla', keytip: 'JT', groups: [
            { id: 't-filas', label: 'Filas', controls: [
              { command: 'table.rowAdd', label: 'Insertar fila', icon: 'fila-insertar', size: 'large' },
              { command: 'table.rowDelete', label: 'Eliminar fila', icon: 'fila-eliminar', size: 'large' }] },
            { id: 't-vista', label: 'Vista', controls: [
              { command: 'table.columns', label: 'Columnas', icon: 'columnas', size: 'large' },
              { command: 'table.layout.reset', label: 'Restablecer diseño', icon: 'actualizar' },
              { command: 'table.find', label: 'Buscar en la tabla', icon: 'buscar' }] },
            { id: 't-exp', label: 'Exportar', controls: [
              { command: 'table.export.xlsx', label: 'Excel', icon: 'excel', size: 'large' },
              { command: 'table.export.csv', label: 'CSV', icon: 'csv', size: 'large' }] }] }] },
        { id: 'factura', label: 'Comprobante', color: 'morado', when: 'demo.comprobante', tabs: [
          { id: 'comprobante', label: 'Comprobante', groups: [
            { id: 'c-acciones', label: 'Acciones', controls: [
              { command: 'demo.timbrar', label: 'Timbrar', icon: 'timbrar', size: 'large' },
              { command: 'demo.cancelar', label: 'Cancelar', icon: 'cancelar-cfdi', size: 'large' },
              { command: 'demo.validar', label: 'Validar', icon: 'validar', size: 'large' }] }] }] }
      ]
    },

    panes: [
      { id: 'carpetas', title: 'Carpetas', side: 'left', width: 240, minWidth: 180, content: (el) => { el.innerHTML = '<ul class="demo-arbol"><li><b>2026</b><ul><li>Noviembre<ul><li>Recibidos</li><li>Emitidos</li></ul></li><li>Octubre</li></ul></li><li>2025</li></ul>'; } },
      { id: 'propiedades', title: 'Propiedades', side: 'right', width: 280, content: (el) => { el.innerHTML = '<dl class="demo-props"><dt>Folio</dt><dd>A-1001</dd><dt>Estado</dt><dd>Vigente</dd><dt>Total</dt><dd>$ 406.00</dd></dl>'; } },
      { id: 'bitacora', title: 'Bitácora', side: 'bottom', height: 140, visible: false, content: (el) => { el.innerHTML = '<ul id="bitacora" class="demo-bitacora"></ul>'; } }
    ],

    documents: { tabs: true, newCommand: 'file.new', guardOnClose: true },

    statusbar: {
      left: [{ id: 'listo', type: 'text', text: 'Listo' }, { id: 'empresa', type: 'text', text: 'Empresa Demo SA de CV', icon: 'empresa', command: 'demo.empresa' }],
      right: [{ id: 'suma', type: 'table-summary' }, { id: 'conexion', type: 'text', text: 'En línea', icon: 'nube' }, { id: 'zoom', type: 'zoom', min: 50, max: 200 }]
    },

    keymap: { 'Ctrl+Shift+S': 'file.saveAs', 'Alt+Q': 'demo.search' },

    commands: {
      'file.new': { label: 'Nuevo', icon: 'archivo-nuevo', shortcut: 'Ctrl+U', run: () => nuevoDoc() },
      'file.save': { label: 'Guardar', icon: 'guardar', shortcut: 'Ctrl+G', run: () => { const d = app.documents && app.documents.active; if (d) app.documents.setDirty(d.id, false); log('Guardar'); }, enabled: () => !!(app.context.get('document.dirty')) },
      'file.saveAs': { label: 'Guardar como', icon: 'guardar-como', run: demo('Guardar como') },
      'file.print': { label: 'Imprimir', icon: 'imprimir', shortcut: 'Ctrl+P', run: demo('Imprimir') },
      'edit.undo': { label: 'Deshacer', icon: 'deshacer', shortcut: 'Ctrl+Z', run: demo('Deshacer'), enabled: () => st.historial.length > 0 },
      'edit.redo': { label: 'Rehacer', icon: 'rehacer', shortcut: 'Ctrl+Y', run: demo('Rehacer'), enabled: () => false },
      'edit.cut': { label: 'Cortar', icon: 'cortar', run: demo('Cortar'), enabled: () => false },
      'app.help': { label: 'Ayuda', icon: 'ayuda', shortcut: 'F1', run: () => app.alert('La ayuda de la app va aquí.') },
      'demo.search': { label: 'Buscar', run: (t) => { if (t) log('Buscar en la app: ' + t); } },
      'demo.cuenta': { label: 'Usuario Demo', run: () => app.backstage && app.backstage.open('cuenta') },
      'demo.abrir': { run: (n) => { nuevoDoc(n === 2 ? 'Emitidos octubre 2026' : 'Recibidos noviembre 2026'); app.backstage && app.backstage.close(); } },
      'demo.portapapeles': { label: 'Pegado especial', run: demo('Pegado especial') },
      'demo.pegarValores': { label: 'Pegar valores', run: demo('Pegar valores') },
      'demo.fuente': { label: 'Fuente', run: () => app.dialog({ title: 'Fuente', icon: 'fuente', content: '<p>Diálogo del iniciador del grupo Fuente.</p>', buttons: [{ id: 'ok', label: 'Aceptar', primary: true }, { id: 'cancel', label: 'Cancelar', cancel: true }] }) },
      'demo.fuenteNombre': { run: (v) => { st.fuente = v; log('Fuente: ' + v); }, value: () => st.fuente },
      'demo.fuenteTam': { run: (v) => { st.tamano = Number(v) || st.tamano; log('Tamaño: ' + v); }, value: () => String(st.tamano) },
      'demo.bold': { label: 'Negrita', run: () => { st.bold = !st.bold; st.historial.push('b'); }, checked: () => st.bold },
      'demo.italic': { label: 'Cursiva', run: () => { st.italic = !st.italic; }, checked: () => st.italic },
      'demo.underline': { label: 'Subrayado', run: () => { st.underline = !st.underline; }, checked: () => st.underline },
      'demo.color': { run: (c) => { st.color = c; log('Color ' + c); }, value: () => st.color },
      'demo.fondo': { run: (c) => { st.fondo = c; log('Relleno ' + c); }, value: () => st.fondo },
      'demo.align': { run: (a) => { st.align = a; }, checked: (a) => st.align === a },
      'demo.bordes': { label: 'Bordes', run: demo('Bordes') },
      'demo.estilo': { run: (e) => { st.estilo = e; log('Estilo ' + e); }, checked: (e) => st.estilo === e },
      'demo.reemplazar': { label: 'Reemplazar', run: () => app.prompt('Reemplazar por', { value: '' }).then((v) => log('Reemplazar: ' + v)) },
      'demo.nuevaFactura': { label: 'Factura', run: () => { nuevoDoc('Factura nueva', true); } },
      'demo.nuevoPago': { label: 'Recibo de pago', run: demo('Recibo de pago') },
      'demo.x': { run: demo('Opción') },
      'demo.descargar': { label: 'Descargar del SAT', run: () => progreso() },
      'demo.importar': { label: 'Importar XML', run: demo('Importar XML') },
      'demo.actualizar': { label: 'Actualizar', run: demo('Actualizar') },
      'demo.mes': { run: (v) => { st.mes = v; log('Mes ' + v); }, value: () => st.mes || '11' },
      'demo.ejercicio': { run: (v) => { st.ejercicio = v; log('Ejercicio ' + v); }, value: () => st.ejercicio || 2026 },
      'demo.cancelados': { run: () => { st.cancelados = !st.cancelados; }, checked: () => !!st.cancelados },
      'demo.zoom': { run: (n) => { st.zoom = n === 0 ? 100 : Math.max(50, Math.min(200, st.zoom + n)); app.statusbar && app.statusbar.set('zoom', { value: st.zoom }); log('Zoom ' + st.zoom); }, value: () => st.zoom },
      'demo.pantalla': { label: 'Pantalla completa', run: () => document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}) },
      'demo.empresa': { label: 'Cambiar empresa', run: demo('Cambiar empresa') },
      'demo.dialogos': { label: 'Probar diálogos', run: () => app.dialog({ title: 'Descargar comprobantes', icon: 'descargar', width: 'md',
        content: (el) => { el.innerHTML = '<div class="ox-form"><div class="ox-field"><label>RFC</label><input class="ox-input" value="XAXX010101000"></div><div class="ox-field"><label>Periodo</label><select class="ox-select"><option>Noviembre 2026</option></select></div><label class="ox-check-label"><input type="checkbox" class="ox-check" checked> Incluir cancelados</label></div>'; },
        buttons: [{ id: 'ok', label: 'Descargar', primary: true }, { id: 'cancel', label: 'Cancelar', cancel: true }] }).then((r) => log('Diálogo: ' + r)) },
      'demo.alert': { label: 'Aviso', run: () => app.alert('Se guardaron los cambios.', { kind: 'ok' }) },
      'demo.confirm': { label: 'Confirmación', run: () => app.confirm('¿Eliminar 3 comprobantes?\nEsta acción no se puede deshacer.', { danger: true }).then((r) => log('Confirmar: ' + r)) },
      'demo.prompt': { label: 'Pedir texto', run: () => app.prompt('Nombre del libro', { value: 'Libro 1' }).then((r) => log('Texto: ' + r)) },
      'demo.nomodal': { label: 'No modal', run: () => app.dialog({ title: 'Buscar y reemplazar', icon: 'buscar', modal: false, width: 'sm', content: '<div class="ox-form"><div class="ox-field"><label>Buscar</label><input class="ox-input"></div></div>', buttons: [{ id: 'close', label: 'Cerrar', cancel: true }] }) },
      'demo.progreso': { label: 'Avance', run: () => progreso() },
      'demo.timbrar': { label: 'Timbrar', run: () => app.alert('Ejemplo: aquí se timbraría el comprobante (no se timbra nada).') },
      'demo.cancelar': { label: 'Cancelar', run: demo('Cancelar CFDI') },
      'demo.validar': { label: 'Validar', run: demo('Validar') }
    }
  };

  // ---------- documentos de ejemplo ----------
  let nDoc = 0;
  function tablaHtml(id) {
    return `<edit-table id="${id}" multi-select="checkbox" style="width:100%;height:100%">
<edit-thead><edit-tr>
<edit-th type="NoEditable" field="folio" width="90px">Folio</edit-th>
<edit-th type="NoEditable" field="fecha" width="100px">Fecha</edit-th>
<edit-th type="NoEditable" field="rfc" width="130px">RFC</edit-th>
<edit-th type="NoEditable" field="nombre" minwidth="200px">Nombre</edit-th>
<edit-th type="NoEditable" field="tipo" width="80px">Tipo</edit-th>
<edit-th type="NoEditable" field="estado" width="90px">Estado</edit-th>
<edit-th type="Number" field="subtotal" textalign="end" format="true" decs="2" prefix="$" thousandssep="true" summary="sum">Subtotal</edit-th>
<edit-th type="Number" field="iva" textalign="end" format="true" decs="2" prefix="$" thousandssep="true" summary="sum">IVA</edit-th>
<edit-th type="Number" field="total" textalign="end" format="true" decs="2" prefix="$" thousandssep="true" summary="sum">Total</edit-th>
</edit-tr></edit-thead></edit-table>`;
  }
  function nuevoDoc(titulo, comprobante) {
    nDoc += 1;
    const id = 'doc-' + nDoc;
    const el = document.createElement('div');
    el.className = 'demo-doc';
    if (comprobante) {
      el.innerHTML = '<div class="demo-hoja"><h2>Factura (borrador)</h2><p>Documento de ejemplo: al estar activo aparece la pestaña contextual <b>Comprobante</b>.</p></div>';
    } else {
      el.innerHTML = tablaHtml('tabla-' + nDoc);
      const t = el.querySelector('edit-table');
      const datos = filas(40 + nDoc * 5);
      const cargar = () => { t.DataArray = datos; if (t._printRows) t._printRows(); };
      if (t.isConnected) setTimeout(cargar, 0); else requestAnimationFrame(() => setTimeout(cargar, 0));
      t.addEventListener('fieldupdated', () => app.documents && app.documents.setDirty(id, true));
    }
    if (app.documents && app.documents.add) {
      app.documents.add({ id, title: titulo || ('Recibidos ' + nDoc), icon: comprobante ? 'factura' : 'excel', closable: true, content: el, data: { comprobante: !!comprobante } });
      app.documents.activate(id);
    } else (app.workspace || document.body).append(el);
    return id;
  }
  function progreso() {
    if (!app.statusbar) return;
    let v = 0;
    const t = setInterval(() => {
      v += 10;
      app.statusbar.progress('descarga', { value: v, max: 100, label: 'Descargando comprobantes' });
      if (v >= 100) { clearInterval(t); app.statusbar.progress('descarga', null); app.statusbar.message('Se descargaron 120 comprobantes', { kind: 'ok', timeout: 4000 }); }
    }, 200);
  }

  // ---------- arranque ----------
  let app;
  function start() {
    app = InduxsoftOffice.createApp(document.getElementById('app'), def);
    window.app = app;
    app.on('documentactivate', (e) => { const doc = app.documents.get ? app.documents.get(e.id) : null; app.context.set('demo.comprobante', !!(doc && doc.data && doc.data.comprobante)); });
    nuevoDoc('Recibidos noviembre 2026');
    nuevoDoc('Emitidos octubre 2026');
    if (app.documents && app.documents.activate) app.documents.activate('doc-1');
    if (q.get('backstage') && app.backstage) app.backstage.open(q.get('backstage'));
    if (q.get('tab') && app.ribbon) app.ribbon.activate(q.get('tab'));
    document.documentElement.dataset.galeriaLista = '1';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
