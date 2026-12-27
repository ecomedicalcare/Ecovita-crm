/**
 * pacs-d6c · OHIF con la cara de Ecognia (tools/pacs-nube, plan https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1).
 * Reemplaza la configuración «de usuario» del plugin OHIF de Orthanc ("OHIF.UserConfiguration"); la parte de DICOMweb la
 * sigue poniendo el plugin. Basado en la que trae Orthanc 26.11.1 (licencia MIT, © Sébastien Jodogne y Open Health
 * Imaging Foundation). Se abre solo desde Ecognia con la clave de UN estudio: sin lista de estudios ni aviso de
 * «uso de investigación». Colores de la guía de marca (docs/marca-ecognia.md, tema noche) y la letra del sistema.
 */
(function marcaEcognia() {
  // Variables de tema de OHIF (HSL sin «hsl()»), con la paleta Ecognia noche
  var css = [
    ':root, .dark {',
    '  --background: 224 63% 12%;',      /* noche #0B1530 */
    '  --card: 223 59% 15%;',            /* tarjeta #101D3D */
    '  --popover: 221 59% 14%;',         /* #0F1D3A */
    '  --muted: 223 59% 15%;',
    '  --primary: 175 84% 32%;',         /* aguamarina #0D9488 */
    '  --highlight: 171 77% 64%;',       /* acento oscuro #5EEAD4 */
    '  --secondary: 243 57% 50%;',       /* índigo #4338CA */
    '  --muted-foreground: 213 30% 75%;',
    '}',
    'body, button, input, select, textarea { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }',
  ].join('\n');
  var s = document.createElement('style');
  s.setAttribute('data-ecognia', 'marca');
  s.textContent = css;
  document.head.appendChild(s);
  document.title = 'Visor · Ecognia';
  // Español por defecto (OHIF trae la traducción); quien lo cambie en el menú lo conserva
  try {
    if (!localStorage.getItem('i18nextLng')) localStorage.setItem('i18nextLng', 'es');
    // El recorrido de bienvenida de OHIF solo viene en inglés: se marca como visto
    var vistos = JSON.parse(localStorage.getItem('shownTours') || '[]');
    if (vistos.indexOf('basicViewerTour') < 0) localStorage.setItem('shownTours', JSON.stringify(vistos.concat('basicViewerTour')));
  } catch (e) { /* sin almacenamiento */ }
})();

window.config = {
  extensions: [],
  modes: [],
  customizationService: {},
  showStudyList: false,
  investigationalUseDialog: { option: 'never' },
  whiteLabeling: {
    createLogoComponentFn: function (React) {
      return React.createElement('span', {
        style: { color: '#E6FFFB', fontWeight: 600, fontSize: '15px', letterSpacing: '0.01em', whiteSpace: 'nowrap', marginLeft: '8px' },
      }, 'Ecognia · Visor avanzado');
    },
  },
  maxNumberOfWebWorkers: 3,
  omitQuotationForMultipartRequest: true,
  showWarningMessageForCrossOrigin: false,
  showCPUFallbackMessage: true,
  showLoadingIndicator: true,
  strictZSpacingForVolumeViewport: true,
  maxNumRequests: { interaction: 100, thumbnail: 75, prefetch: 25 },
  httpErrorHandler: function (error) {
    // 403: la clave venció (30 minutos) o es de otro estudio
    if (error && error.status === 403 && !window.__avisoClave) {
      window.__avisoClave = true;
      alert('La clave del visor venció o no abre este estudio. Vuelve a abrirlo desde Ecognia.');
    }
  },
  hotkeys: [
    { commandName: 'incrementActiveViewport', label: 'Siguiente visor', keys: ['right'] },
    { commandName: 'decrementActiveViewport', label: 'Visor anterior', keys: ['left'] },
    { commandName: 'rotateViewportCW', label: 'Girar a la derecha', keys: ['r'] },
    { commandName: 'rotateViewportCCW', label: 'Girar a la izquierda', keys: ['l'] },
    { commandName: 'invertViewport', label: 'Invertir', keys: ['i'] },
    { commandName: 'flipViewportHorizontal', label: 'Voltear horizontal', keys: ['h'] },
    { commandName: 'flipViewportVertical', label: 'Voltear vertical', keys: ['v'] },
    { commandName: 'scaleUpViewport', label: 'Acercar', keys: ['+'] },
    { commandName: 'scaleDownViewport', label: 'Alejar', keys: ['-'] },
    { commandName: 'fitViewportToWindow', label: 'Ajustar a la ventana', keys: ['='] },
    { commandName: 'resetViewport', label: 'Restablecer', keys: ['space'] },
    { commandName: 'nextImage', label: 'Imagen siguiente', keys: ['down'] },
    { commandName: 'previousImage', label: 'Imagen anterior', keys: ['up'] },
    { commandName: 'setToolActive', commandOptions: { toolName: 'Zoom' }, label: 'Zoom', keys: ['z'] },
  ],
};
