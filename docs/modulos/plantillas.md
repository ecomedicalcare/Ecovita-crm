# Plantillas (Documentos médicos › Plantillas · `/plantillas`)

Fuente: `configuracion.php` (pestaña `indicaciones`, RONDA 47/52/53), `assets/js/configuracion-indicaciones.js`,
`assets/css/components/configuracion-indicaciones.css`, `configuracion-actions.php` (`guardar_indicaciones`, alias `guardar_recetas`,
`listar_indicacion_plantillas`, `guardar_indicacion_plantilla`, `eliminar_indicacion_plantilla`), `includes/indicaciones_helpers.php`
(`im_tipos_base`, `im_plantilla_extra`, `im_plantillas_semilla`, `im_plantillas_esquema`), `includes/indicaciones_envio.php` (`IM_ENV_DEF`,
`IM_ENV_VARS`) y `validar-indicacion.php` (firma y sello al validar).
Tablas PG: `sistema.configuracion` (claves `indicacion_*`, `im_envio_*`, `im_recibo_*`, categoría `indicaciones`) y `documentos.indicacion_plantillas`.
Permisos: Indicación médica = `puede_configurar_sistema` + `puede_cfg_indicaciones` (= `perm_cfg_puede('indicaciones')`); Certificados =
`puede_editar_certificados`; Médico-legales = `puede_gestionar_plantillas_doc`. Cada pestaña aparece solo con su permiso (como el menú).

Código: `apps/api/src/modulos/plantillas/` (`ajustes.ts`, `lista.ts`, `servicio.ts`), `apps/api/src/app/api/plantillas/[accion]/route.ts`,
`apps/web/src/modulos/plantillas/`, tipos en `packages/shared/src/plantillas.ts`.

## Lista de paridad (plantillas-1)
### Pulso de arriba
- [x] Este mes (documentos no anulados), recetas y vigentes · Vigencia en días · Papel · (nuevo) tipos y apagados.
### Recetas y órdenes · «Plantillas rápidas»
- [x] Lista de documentos editables + «Del sistema» (Receta y General), con el uso del mes, «apagada» y «propia».
- [x] Ordenar arrastrando (mouse) y con ↑ ↓ (táctil y teclado). El orden se respeta en las pestañas al emitir (dentro de Órdenes y de Recetas).
- [x] Nueva (color de la paleta que rota, «Ix», «Indicación Médica»), Duplicar (queda propia), Eliminar (solo propias, con confirmación), «El de siempre»
      (color, símbolo y título; y texto y emoji en las de fábrica).
- [x] Editor: nombre y emoji (propias, 18 emojis), Activa, color con paleta de 16 + selector libre + código hex, aviso de contraste < 3, símbolo (3),
      título del PDF (80), texto (4000) con «Título:», «• Línea», «___ Espacio» y el conteo de fichas. Receta/General: solo color, símbolo y título.
- [x] Vista previa en vivo del PDF y de «Al emitir» (la pestaña con su color y las primeras 10 fichas, aviso si está apagada).
### Reglas y papel
- [x] Vigencia (1–365, − / + de 5, «vence el…»), medicamentos por receta (1–30), pedir diagnóstico, avisar controlados, firma y sello del médico en
      el PDF, firma y sello al validar, instrucciones por defecto (1000).
- [x] Papel carta / media carta / A5 con su proporción; logo de agua con intensidad 3–20 % (apagado = «apagado»).
- [x] Hoja «Así se ve» con datos de ejemplo.
### Enviar al paciente
- [x] Canales correo / WhatsApp / SMS (encendido y si está listo: SMTP, API de WhatsApp, Twilio).
- [x] Asunto (200), mensaje (3000), adjuntar PDF; WhatsApp (1000, *negrita*); SMS (480, caracteres y partes de 160).
- [x] Variables que se insertan donde está el cursor, «El de siempre» del canal, doble confirmación de recetas, teléfono del tutor.
- [x] Teléfono de vista previa con los datos de ejemplo y «Canal apagado».
### Recibo QR
- [x] Papel 80/58 mm, el QR abre la verificación o la descarga, título (60), cédula, edad, médico, documentos de la consulta, timbre, mensaje (160), pie (100).
- [x] Vista previa con el MISMO recibo que se imprime desde cada documento.
### Guardar
- [x] Todo se guarda junto con un botón (como «Guardar configuración»), con «N cambios sin guardar», Descartar, Ctrl/⌘ S y aviso al salir.
- [x] Mismos límites y valores por defecto del CRM; papel también deja `indicacion_formato_papel` (compatibilidad); bitácora «Configuración de
      Indicación Médica (con receta) actualizada» con el resumen de plantillas guardadas / eliminadas.
- [x] Recetas y Órdenes toman lo guardado al instante (se olvida la caché de tipos y de configuración).
### Certificados y Médico-legales
- [x] doc-2b (Carlos, 18-dic-2026): las pestañas Certificados y Médico-legales tienen el editor completo (antes un resumen con
      un botón a su módulo), cada una con su permiso. `/certificados/plantillas` y `/medico-legales/plantillas` redirigen aquí
      y los botones «Plantillas» de esos módulos abren su pestaña. Las cifras de recetas solo salen en las pestañas de recetas.
- [x] doc-2b: botón «Franjas» del diseño del certificado (color de membrete, títulos de sección y banda del pie).
### Diseño de la hoja (doc-3, Carlos, 18-dic-2026)
- [x] Pestaña «Diseño de la hoja» (permiso de Indicación médica): Encabezado · Cuerpo · Pie del motor para recetas, órdenes,
      referimientos e indicaciones; un diseño común, cada tipo con su color, símbolo y título.
- [x] Piezas que se mueven o se quitan: membrete del médico, paciente, lo indicado, lugar/fecha/vigencia, firmas y sellos,
      QR y banda del centro; la vigencia también como Dato (`documento.vigencia`, `vigencia_dias`, `vence`). Franjas.
- [x] «Diseño de siempre» (igual a la hoja de hoy), Guardar borrador, Publicar e interruptor «Usar el diseño nuevo» (apagado
      al nacer). El papel sigue en «Reglas y papel». Aviso al cambiar de pestaña con cambios sin guardar.
- [x] Cada documento guarda su versión del diseño (migración 129) y sale con ella al imprimir, en el visor, el PDF, el correo,
      el ZIP y la validación pública. Prueba e2e `21-diseno-receta`.

### Diseño de la hoja de PACS y evaluación (doc-4a, Carlos, 19-dic-2026)
- [x] Selector «Documento» (Recetas · PACS · Evaluación), según los permisos: Indicación médica, `puede_cfg_pacs` y
      `puede_cfg_evaluaciones`. Cada tipo con su diseño, su borrador, su publicación y su interruptor (apagado al nacer).
- [x] Piezas del informe de PACS: membrete con estado, título, estado y vigencia, paciente, indicación clínica, texto,
      firmas y sellos, QR y pie de página. De la evaluación: membrete, paciente, texto, firmas y pie de página.
- [x] Lo que va en el encabezado y en el pie se repite en cada hoja; el cuerpo se reparte con el mismo `paginar` (títulos
      que no quedan solos, tablas partidas por filas) y el pie dice «Página X de Y». «Diseño de siempre» sale igual a la
      hoja de hoy (comprobado píxel a píxel).
- [x] Vista previa en vivo con datos ficticios (`kit/documento/VistaPreviaHtml`), que se encoge al ancho sin ensanchar la
      página. Cada informe o evaluación guarda su diseño al firmarse (`diseno_id`, migración 130); lo firmado antes sale
      con la hoja de siempre. Prueba e2e `22-diseno-pacs-eval`.

### Diseño de la hoja de los médico-legales (doc-4b, Carlos, 19-dic-2026)
- [x] Cuarta opción del selector: **Legales** (`puede_gestionar_plantillas_doc` y ver documentos legales). Vista previa con
      un documento ficticio y los datos reales del centro (acción `medico-legales/ejemplo`).
- [x] Piezas: membrete con estado, título, aviso de anulado o revocado, datos del paciente y del documento, texto,
      declaración, firmas de quien otorga y del testigo, firmas y sellos, verificación (QR, código y huella), texto legal
      y pie de página. Las firmas van al final y se pueden mover al pie (se repiten en cada hoja).
- [x] El texto se reparte en hojas: listas por punto (siguen numeradas), tablas por fila; un párrafo más largo que una
      hoja queda como hoy. «Diseño de siempre» sale igual a la hoja de hoy. Marca de agua ANULADO/REVOCADO en cada hoja.
- [x] Cada documento guarda su diseño al firmar (`diseno_id`, migración 131; fuera de la huella SHA-256); lo firmado antes
      sale con la hoja de siempre. Interruptor apagado al nacer. Pruebas `doc-4b-diseno` y e2e `23-diseno-legal`.

## Diseño normalizado al kit
- `PestanasGoo` para las 6 secciones (antes una página larga con anclas); `Alternar` para Correo/WhatsApp/SMS, papel del recibo y destino del QR;
  `Interruptor` del kit en vez de los interruptores propios de Configuraciones; tarjetas `ck-card` de un solo nivel; acento `var(--ck-acc)`.
- Contenedores propios agregados a «Vidrio» en `personalizar.css`; densidad con `--ck-dens`; probado en claro y oscuro, 390 / 820 / 1440 px sin ancho de más.

## Corregido / mejorado respecto al CRM
- **La vista previa es el PDF real** (el mismo HTML de Recetas y Órdenes y el mismo recibo), al tamaño del papel elegido; en el CRM era un dibujo aparte.
- **«Firma y sello al validar» ahora se aplica en Ecognia:** la página pública del QR muestra la firma y el sello del médico si está encendido y el
  documento no está anulado (antes Ecognia ignoraba el ajuste). Las imágenes salen de la dirección pública del CRM (`urlCrm`), no en base64.
- **El orden de las plantillas se respeta** en las pestañas de emisión (Ecognia las ponía en un orden fijo).
- Eliminar una plantilla propia la manda con `deleted_at` (el CRM la borraba de la tabla); los documentos emitidos no cambian.
- Un médico sin acceso a Configuraciones pero con permiso de plantillas de certificados o médico-legales ya no termina en Configuraciones del CRM.
- Ninguna plantilla propia se guarda sin nombre (se avisa y se selecciona).

## Diferencias aceptadas
- Plantillas de informes de PACS (`pacs-plantillas-admin.php`) se migran con el módulo PACS (aún no migrado); no hay botón al CRM.
- `indicacion_controlados_doble_firma` e `indicacion_pdf_columnas` siguen como en el CRM: se conservan, sin control en pantalla.

## Avance
- [x] plantillas-1 · API, pantalla con 6 pestañas, vistas previas, guardar, permisos, validación con firma y sello.
- Probado en local con datos ficticios (PostgreSQL 16): crear «Cardiología QA», color, texto con atajos, subir en la lista, cambiar papel y vigencia,
  guardar (toast, barra limpia, base con orden 1–6 y 99), borrar propia (`deleted_at`), Recetas toma el nuevo color/símbolo/orden; usuario sin
  permiso → 403 en la API y pestañas ocultas; celular 390 px y tablet 820 px sin ancho de más; oscuro.

## Ajuste: dónde va cada plantilla propia
- Selector **«Va en»** (Recetas / Órdenes y referimientos) en el editor de las propias; se guarda en `documentos.indicacion_plantillas.ambito`
  (migración 020). Las de fábrica mantienen el suyo.
