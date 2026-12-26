# Documentos médico-legales (documentos_legales.php → /medico-legales)

Fuentes: `documentos_legales.php` (bandeja), `assets/js/documentos_legales.js`, `documentos_legales_actions.php`,
`includes/documentos_legales_helpers.php`, `includes/documentos_legales_pdf.php`, `consentimiento_informado.php` (ver y firmar),
`assets/js/documentos_legales_firma.js`, `assets/js/documentos_legales_sello.js`, `documentos_legales_plantillas.php`,
`documentos_legales_verificar.php` y sus CSS (`documentos_legales*.css`, `consentimiento_informado.css`).
Permisos: `puede_ver_documentos_legales`, `puede_crear_documentos_legales`, `puede_eliminar_documentos_legales`,
`puede_gestionar_plantillas_doc`. Acento del módulo `#4f46e5` (`--ck-acc2 #818cf8`).
Tablas PG: `documentos.medico_legales`, `documentos.medico_legal_plantillas`, `documentos.medico_legal_eventos`.

Rondas: **1** API completa, bandeja, detalle, acciones, PDF y verificación pública · **2** ver y firmar (pad, modo paciente,
representante, testigo, sello estampado) · **3** plantillas (editor, puntos, lectura guiada, orden).

## Inventario del CRM
### Bandeja (documentos_legales.php + documentos_legales.js)
- Encabezado: título, subtítulo, ⋯ (Plantillas · Exportar Excel · Exportar CSV · ZIP de PDFs del filtro · Enviar todo el filtro a la
  papelera) y «Nuevo documento» (perm crear).
- Pulso: Firmados este mes (conteo + «±N que el mes pasado a esta fecha» + sparkline 14 días) · Por firmar (botón → pestaña; «el más
  viejo espera …») · Con procedimiento (% de firmados con estudio + barra) · Lectura promedio (modo paciente, 90 días).
- Pestañas con conteo (respetan los demás filtros): Todos · Por firmar · Firmados · Revocados · Anulados. «Revocado» = firmado con
  `revocado_at`; «Firmados» excluye los revocados.
- Búsqueda (paciente, cédula, DL-AAAA-…, tipo, procedimiento, médico, representante; 320 ms; «/» enfoca) + chips que se quitan;
  sin filtros, atajos: Este mes · Con procedimiento · Modo paciente · Representante.
- Panel de filtros: tipo, procedimiento (incluye «Sin procedimiento»), médico, desde, hasta, quién firmó (representante); rangos
  rápidos (Hoy, 7 días, Este mes, Mes anterior, 90 días, Este año); orden (recientes, antiguos, paciente A–Z, tipo); por página
  10/20/50 (se recuerda); Quitar filtros. Todo va en la URL (`?estado=&q=&tipo=&proc=&medico=&desde=&hasta=&firmante=&modo=&orden=&per=&page=&doc=`).
- Fila: casilla · documento (tipo + código DL) · paciente (edad · sexo, etiqueta Representante) · procedimiento · médico (Dr./Dra.) ·
  fecha (o «Preparado hace…») · estado (+ lectura en modo paciente + «N días» si un por firmar lleva más de `dl_pend_dias`) · acción
  (Firmar → modo paciente si está por firmar; PDF si firmado) · ⋮. Clic en la fila → panel de detalle. Vacíos según el caso.
- Selección con casilla maestra; barra flotante: ZIP de PDFs · Papelera · quitar. «En vivo» cada 60 s.
- Menú ⋮: Ver detalle · Entregar al paciente / Firmar con el pad (por firmar) · Ver documento · Abrir PDF · Enviar por correo ·
  Regenerar PDF · Revocar consentimiento (firmado vigente) · Anular / Cancelar (motivo opcional) · Enviar a la papelera.
- Panel de detalle: código, tipo, estado + integridad (Íntegro / Huella NO coincide / Huella corta), hoja en miniatura con sello
  (VERIFICADO/NO COINCIDE/REVOCADO/ANULADO/POR FIRMAR) y firmas, datos (paciente, procedimiento, médico + CMD, firmó, testigo,
  fecha, lectura, puntos), avisos revocado/anulado, puntos confirmados, huella (12 + SHA-256 completo, copiar enlace), línea de
  tiempo de eventos, vista previa del PDF; pie: PDF · Correo · Verificar · Regenerar · Anular · ⋯.
- Correo: modal con el correo del paciente, PDF adjunto; asunto y mensaje de Configuraciones (`dl_correo_asunto`, `dl_correo_mensaje`
  con {documento} {clinica} {paciente} {codigo}).
- Asistente «Nuevo documento» (3 pasos): paciente (solo registrados; recientes al abrir, coincidencia resaltada, ↑ ↓ Enter) →
  procedimiento (servicios de Ítems) + plantilla (sugerida por palabras clave, lectura guiada, N puntos) + médico → cómo se firma
  (pad · entregar al paciente · dejar por firmar). `?nuevo=1&patient_id=N` lo abre con el paciente.
- Análisis plegable: por período (30 días · 6 · 12 meses; barras apiladas por estado), por tipo (dona), procedimientos y médicos.
### Backend (documentos_legales_actions.php)
- get_lista, get_stats, get_doc, buscar_pacientes (cédula enmascarada •••-1234), exportar_csv (`;`, BOM), exportar_xlsx (membrete
  + hoja Resumen), crear_pendiente, guardar_firma (pendiente o nuevo; reglas `dl_*`; puntos obligatorios; snapshot congelado + huella
  SHA-256; eventos lectura/firmado/pdf; genera PDF), evento (entregado/devuelto/impreso), regenerar_pdf, enviar_email, revocar
  (motivo ≥ 4), anular (motivo opcional), get_plantillas, get_plantilla, guardar_plantilla (HTML saneado), plantilla_orden,
  toggle_activo_plantilla, eliminar_plantilla (bloqueada si tiene documentos), eliminar / eliminar_masivo / eliminar_todo
  (papelera), generar_zip.
- Código `DL-AAAA-NNNNNN` (año de la firma + id). Huella corta = 12 primeros de SHA-256(id|paciente|plantilla|fecha|texto|md5(firma)).
  Huella completa = SHA-256 con además firmante, testigo y puntos (`hash_integridad`).
### PDF (documentos_legales_pdf.php, mPDF)
- Membrete (logo, clínica · comercial, eslogan, RNC/tel/WhatsApp/correo/web, dirección | Documento No., firmado, estado), título +
  descripción + «Documento oficial · procedimiento», banda revocado/anulado, ficha en dos cajas (paciente | documento), cuerpo
  firmado (títulos numerados con barra), declaración expresa, otorgamiento y firmas (quien otorga: paciente o representante + testigo
  · por la institución: médico + director + sello), recuadro de verificación (QR, fecha, IP, modalidad, SHA-256, código), nota legal,
  pie en todas las páginas (clínica · código · verif. · Página X de Y), marca de agua ANULADO/REVOCADO. Papel y color de Configuraciones.
### Verificación pública (documentos_legales_verificar.php)
- `?c=DL-…&h=HUELLA`: auténtico / anulado / revocado / alterado / no encontrado; solo iniciales del paciente, tipo, código,
  procedimiento, médico, «Representante legal», fecha, estado y 16 caracteres del SHA-256.

## Decisiones de la migración
- **Códigos y huellas:** los documentos migrados conservan su código y su huella con los IDs del CRM (`legacy_id` del documento, del
  paciente y de la plantilla) y la fecha en hora de Santo Domingo `AAAA-MM-DD HH:MM:SS`, así los QR ya impresos siguen verificando.
  Los documentos nacidos en Ecognia usan el número `1 000 000 + id` (no chocan con los que el CRM siga creando mientras convivan).
- **PDF:** se arma en el navegador con el mismo diseño (vista para imprimir o «Guardar como PDF» y archivo para correo y ZIP); ya no
  se guardan archivos en el servidor. «Regenerar» vuelve a armarlo con el texto firmado.

## Avance
- [x] Ronda 1 · API, bandeja, detalle, acciones, PDF, verificación pública
- [x] Ronda 2 · ver y firmar (pad, modo paciente, representante, testigo, sello)
- [x] Ronda 3 · plantillas
- [x] doc-4b (19-dic-2026) · diseño de la hoja en Plantillas › Diseño de la hoja (Legales): el documento firmado con el
      interruptor `dl_diseno_nuevo` encendido guarda su diseño (`diseno_id`, fuera de la huella) y sale hoja por hoja en la
      vista, el PDF, el correo y el ZIP; lo firmado antes sale con la hoja de siempre.
- Probado en local con datos ficticios: asistente → por firmar → firma con el pad (menor de edad pide representante) → tarjeta
  «Firmado y sellado» → detalle «Íntegro» → verificación pública «Documento auténtico»; modo paciente completo (leer, confirmar,
  representante, firmar, «¡Listo!» con sello y huella); PDF de 2 páginas con pie y QR; plantillas (editar, guardar, previsualizar y
  probar el sellado); celular 390 px sin ancho de más.

## Correcciones respecto al CRM
- El PDF ya no se guarda en el servidor: se arma con el texto congelado cada vez (no hay PDFs perdidos ni rutas expuestas).
- Ver la pantalla de firma desde Pacientes y Historia ya no abre el CRM (`/medico-legales/:id`, `?nuevo=1&patient_id=N`).
- Eliminar una plantilla la marca como borrada (`deleted_at`) en vez de borrarla, y sigue bloqueado si tiene documentos.
- El editor de plantillas usa Quill 2 con la barra completa (título, fuente, tamaño, formato, color, alineación, listas, sangría,
  cita y tablas); el resto de herramientas «tipo Word» del editor de PACS queda para cuando se migre PACS.

## Parte B · Bandeja M0 a M7 (26-dic-2026)
- **M0 · Inventario.** La bandeja traía 360 líneas propias (`medicolegal.css`, `medicolegal-2.css`); la firma, el kiosco, el
  sello y las plantillas tienen las suyas y van en la ronda siguiente.
- **M1 · Tokens.** `estilos/tokens-medicolegal.css`: el violeta de «revocado», la hoja en miniatura (papel blanco también en
  oscuro), rejillas de filtros, línea de tiempo y asistente, y las animaciones del reloj de arena, la espera y el sello.
  Clases en `medicolegal/clases.ts`; la pastilla del estado es `Estado.tsx` (Insignia del kit).
- **M2 · Piezas del kit.** `Pagina`, `CabeceraPagina` con su menú, `FranjaResumen` (pestañas, cifras y el Resumen con
  estados, tipos y estudios que filtran), filtros con `Buscador` («/»), `Seleccion` y `Fecha`, y la `Tabla` única.
- **M3 · Funciones.** Las mismas: chips y atajos, rangos rápidos, orden y por página en la URL, selección con ZIP y papelera
  (ahora en la barra de la lista en vez de una barra flotante), panel con hoja, huella, línea de tiempo y vista previa,
  asistente de tres pasos, análisis, exportaciones y «en vivo».
- **M4 · Responsive.** 1440 y 390 sin ensanchar la página; la tabla pasa a tarjetas.
- **M5 · Claro y oscuro.** Colores por token; la hoja en miniatura sigue siendo papel.
- **M6 · CSS viejo fuera.** Las dos hojas borradas y `@source not './modulos/medicolegal'`; firma, plantillas y validar
  cargan `modulos-propios.css`. CSS del repo 8 199 → 7 838 líneas.
- **M7 · Cierre.** Capturas revisadas (lista, filtros, panel y asistente, 1440 y 390). La semilla crea 2 plantillas y 5
  documentos ficticios por firmar.

## Parte B · Plantillas médico-legales (26-dic-2026)
- Lista de plantillas con `Lista`, `Interruptor`, `BotonIcono` y `Vacio`; se siguen ordenando arrastrando el asa o con ↑ ↓.
- Formulario con Tailwind: lectura guiada, puntos como fichas, «Exigir leer hasta el final» con el `Interruptor` del kit,
  tags, editor y la vista en vivo fija al lado.
- La hoja de ejemplo (su HTML lo arma `plantillas/hoja.ts`) se estiliza con las utilidades `hoja-dl-papel` y
  `hoja-dl-grande` de `estilos/tokens-medicolegal-hoja.css`, como la hoja del informe de PACS; el editor lleva
  `editor-dl-plantilla`. «Probar el sellado» funciona igual.
- `plantillas-1.css` y `plantillas-2.css` borrados. CSS del repo 7 838 → 7 515 líneas. Siguen la firma, el kiosco y el
  sello (`firma/css/*`), que también usan el editor y el sello de esta pantalla.

## Parte B · Ver y firmar, modo paciente y sello (26-dic-2026)
- **Página y panel con el kit.** `Pagina`, `Vacio` y `Cargando`; el panel lateral usa `Seleccion` (médico), `Alternar`
  (quién firma), `Campo`, `Casilla` (puntos a confirmar), `Aviso` y `Boton`, con Tailwind. Los pasos se marcan solos igual
  (círculo → ✓). El pad de firma va en el `Modal` del kit, con lienzo blanco también en oscuro. «Ir a firmar» flota en
  celular y tableta. Se quitó el acento índigo fijo: la página sigue la paleta de Personalizar.
- **Documento firmado.** El lado con el estado (franja y sello del color del estado, huella con «Íntegro», quién firmó y
  PDF, imprimir e historia) con Tailwind y la `Insignia` del kit.
- **Papel, modo paciente y sello como utilidades.** Son documento y animación armados en parte desde JS (`sello.ts`), así que
  se estilizan por dentro con utilidades en `estilos/tokens-medicolegal-*.css`, como la hoja del informe de PACS:
  `papel-dl` (3 partes), `kiosco-dl` (4), `sello-dl` (3, también en la tarjeta «Firmado y sellado» y en la hoja de las
  plantillas), `cuerpo-dl` (formatos de Quill en el documento terminado) y `editor-dl-quill` (el editor de las
  plantillas). Las clases van juntas en `firma/clases.ts`. Animaciones en `tokens-medicolegal-anim.css`.
- **Borrado.** `firma/css/` completo (8 hojas, 1 674 líneas), con el CSS que ya no usaba nadie (`consent-*`, `docleg-*`,
  `dl-firma-*`, `doc-paper`, vista previa vieja). CSS del repo 7 515 → 5 833 líneas.
- **Comprobado.** Firmar con el pad de punta a punta (médico, firma, «Firmar y guardar», tarjeta con el sello y el timbre),
  ver el documento firmado (1440 y 390), el modo paciente en claro y oscuro y la pantalla de plantillas con su editor y
  vista previa. La página no se ensancha (scrollWidth − innerWidth = −10).
