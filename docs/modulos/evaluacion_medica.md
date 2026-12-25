# Evaluación médica (`evaluacion_medica`)

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** `evaluacion_medica` (rondas 12, 20, 28, 43, 54, 58).
- **Archivos (~6 300 líneas):**
  - `evaluacion_medica.php` (lista, 328) y `evaluacion_medica_actions.php` (633);
  - `evaluacion-medica.php` (formulario, 1 082) y `evaluacion-medica-actions.php` (463);
  - `evaluacion-medica-pdf.php` (805) e `includes/evaluacion-medica-campos.php` (608);
  - `assets/js/evaluacion_medica.js` (722), `assets/js/evaluacion-medica-form.js` (860) y `assets/js/estudios-visor.js`;
  - `assets/css/components/evaluacion_medica.css`, `evaluacion-medica.css` y `estudios-visor.css`.
- **Tablas (PostgreSQL):** `clinico.evaluaciones` (173 columnas) y `clinico.evaluacion_archivos`. Lee `clinico.pacientes`, `clinico.medicos`, `clinico.empresas`, `clinico.notas_evolucion`, `documentos.medico_legales` y `sistema.configuracion` (`eval_*`, `clinic_*`, firma y sello).
- **Permisos:** `puede_ver_evaluaciones`, `puede_crear_evaluaciones` (crear, editar y subir), `puede_eliminar_evaluaciones`, `puede_ver_empresas` (ficha de la empresa). El PHP usa además los alias `puede_subir` y `puede_eliminar`.

## Destino en Ecognia (por rondas, una a la vez y cada una completa)

> **Ampliado el 18-nov-2026** con lo que pidió Carlos (aptitud, pruebas, CIE-10, enlaces con Agenda e Historia clínica):
> ver [evaluacion_medica-ampliacion.md](evaluacion_medica-ampliacion.md), que reordena las rondas 2 a 4.
| Ronda | Qué entra | Fuente |
|---|---|---|
| **evaluacion-1** | Lista: pulso en vivo, pestañas por estado con conteo, filtros y prefiltros por URL, tabla/tarjetas con anillo de vigencia, selección que se mantiene entre páginas, panel lateral con la línea de tiempo del paciente, eliminar (uno, varios, todo el filtro) a la papelera | `evaluacion_medica.php` + `_actions` (`get_lista`, `pulso`, `linea_tiempo`, `eliminar_*`) |
| **evaluacion-2** | Formulario de 15 secciones: motivo por categorías, laboral/pre-empleo con empresa, antecedentes «Sí / Niega» y «Negar los no marcados», signos con semáforo, antropometría con IMC, examen físico con «Hallazgos normales», estudios A–D y toxicológicos, conclusión, aptitud y vigencia, firma del paciente; índice de avance, borrador/finalizar, Ctrl+S, cambios sin guardar, solo lectura si está finalizada o anulada | `evaluacion-medica.php` + `-actions.php` (`crear_evaluacion`, `editar_evaluacion`) + `evaluacion-medica-campos.php` + `evaluacion-medica-form.js` |
| **evaluacion-3** | PDF igual al de mPDF (vista previa y final, confidencial, firma y sello del médico, posición del sello, papel), estudios adjuntos (subir, ver en el visor, eliminar, feed cada 15 s con lo que llega de Notas de evolución), enviar por correo con el PDF, enviar a empresas, ZIP de la selección o del filtro, enlaces a consentimiento y nota de evolución | `evaluacion-medica-pdf.php`, `estudios-visor.js`, `_actions` (`enviar_email`, `generar_zip`, `descargar_zip`, `*_estudio_archivo`, `estudios_feed`) |

Al cerrar evaluacion-3: Historia clínica › Documentos y Pacientes abren las evaluaciones en Ecognia (hoy van al CRM).

## Lista de paridad

### Lista (`evaluacion_medica.php`) → evaluacion-1
- [x] Pulso cada minuto: evaluaciones de hoy, últimos 30 días (finalizadas vs. borradores), salud de las vigencias, empresas con más evaluaciones
- [x] Pestañas Todas · Borradores · Finalizadas · Por vencer · Vencidas · Anuladas, con su conteo según los filtros
- [x] Filtros y prefiltros por URL: `?estado=`, `?empresa=`, `?medico=`, `?tab=`
- [x] Tabla que pasa a tarjetas en pantallas pequeñas; anillo de vigencia con los días que quedan
- [x] Selección que se mantiene al cambiar de página y se reinicia al cambiar filtros o pestaña
- [x] Panel lateral: vigencia, empresa, médico, conclusión, estudios y la línea de tiempo del paciente (evaluaciones, notas, estudios)
- [x] Acciones de la fila: PDF, editar, consentimiento, nota de evolución, correo, enviar a empresa, eliminar
- [x] Masivas: ZIP de la selección o del filtro, eliminar la selección, eliminar todo el filtro
- [x] Botón «Nueva evaluación»

### Formulario (`evaluacion-medica.php`) → evaluacion-2
- [x] Modos: nueva (`?paciente_id`), ver y editar; solo lectura real si está finalizada o anulada
- [x] Encabezado del paciente con estado y vigencia
- [x] Índice de avance por sección (barra de chips en móvil)
- [x] Las 15 secciones con todos los campos de `evaluacion-medica-campos.php`, incluido `epi_actividad_fisica`
- [x] Guardar borrador, finalizar, Ctrl+S y aviso de cambios (la vista previa del PDF entra con evaluacion-3)
- [x] Ficha de la empresa elegida, médico con firma y sello, vigencia «finaliza → vence»

### PDF, archivos y envíos → evaluacion-3
- [x] PDF con los ajustes `eval_pdf_*` (confidencial, firma, sello y su posición) y el texto `eval_tox_normal_texto` (evaluacion-3 parte 1)
- [x] Estudios adjuntos: subir (también en modo ver y ya firmada, con permiso), listar, ver en el visor y eliminar (firmada no: se reabre)
- [x] Correo con el PDF adjunto; envío a empresas (`empresa-correo-helpers.php`) — evaluacion-3 parte 2
- [x] ZIP: generar y descargar (selección ≤ 50 o filtro ≤ 100) — evaluacion-3 parte 2

## evaluacion-1 (hecha)
- **API** `/api/evaluaciones/:accion` (`apps/api/src/modulos/evaluaciones/`): `opciones`, `lista` (10 por página), `pulso` (con el conteo de
  cada pestaña según los filtros), `linea_tiempo`, `pacientes` (buscar para «Nueva evaluación»); POST `eliminar`, `eliminar_masivo` (≤ 100)
  y `eliminar_todo` (pestaña + filtros). Lectura con `puede_ver_evaluaciones`; cada envío a la papelera exige `puede_eliminar_evaluaciones`.
- **Web** `/evaluacion_medica` (`apps/web/src/modulos/evaluaciones/`): pulso con gráfica de 30 días, vigencias y empresas (atajos a
  pestaña/empresa), `PestanasGoo` con conteo y aviso en «Vencidas», filtros en la URL (`?tab=`, `?estado=` del CRM, `?empresa=`, `?medico=`,
  fechas, nota de evolución, consentimiento), tabla del kit que pasa a tarjetas según su ancho (menú lateral abierto o cerrado), selección
  que se mantiene al paginar, panel lateral con cifras, franja de tiempo, evaluación elegida, estudios, notas y línea de tiempo por año
  (↑/↓ y Enter), modal «Nueva evaluación» con buscador de pacientes.
- **Mientras llegan evaluacion-2/-3** abren el CRM en otra pestaña: ver/editar, PDF, correo, ZIP, envío a empresas y visor de estudios.
  Las notas de evolución van al CRM hasta que se migre su módulo. El consentimiento ya abre Médico-legales de Ecognia (firmado → su
  detalle; nuevo → firmar con la plantilla `consentimiento_informado`, o el asistente si no existe).

### Corregido respecto al CRM
- Búsqueda con parámetros (el CRM armaba el SQL con el texto) y sin tildes como antes (`sistema.sin_tildes`).
- La papelera guarda quién y por qué (`deleted_by`, `motivo_borrado`) y cada borrado (uno, varios o todo el filtro) queda en la bitácora
  con los códigos; el CRM no lo anotaba.
- «Eliminar todo el filtro» dice cuántas evaluaciones son antes de confirmar.
- De los estudios solo viaja nombre, tipo y fecha (el CRM mandaba la URL del archivo); el archivo se abrirá por ruta con sesión (evaluacion-3).
- Las clasificaciones clínicas se calculan en el servidor y los datos clínicos no salen al navegador (igual que el CRM).

## evaluacion-2a · formulario base (hecho)
- Rutas `/evaluacion_medica/nueva?paciente_id=`, `/evaluacion_medica/:id` (ver) y `/:id/editar`; la lista, el panel y
  «Nueva evaluación» ya abren el formulario de Ecognia.
- API `form`, `guardar` (crear/editar con código `EVAL-AAAA-NNNNN` tomado con candado, vigencia como Certificados,
  completar la ficha de la empresa solo en lo vacío, bitácora) y `firma_medico` (firma y sello incrustados, nunca por ruta).
- Las 15 secciones con los mismos campos y reglas del CRM (`evValoresDesdePost`): «Sí / Niega» + «Negar los no
  marcados», vacunas en 3 estados, semáforo de signos, IMC con barra OMS y kg ↔ lbs, examen con hallazgos normales,
  estudios A–D con «Normal», aptitud, declaración + autorización con una sola firma (pad), médico, empresa y vigencia.
- Corregido del CRM: el IMC se recalcula en el servidor; la firma del paciente solo acepta una imagen del pad (≤ 400 KB);
  migración 021 con las columnas que el CRM creaba solo (resultados del panel toxicológico y observación de estudios).
- Siguen en el CRM hasta evaluacion-3: PDF, vista previa, visor de estudios y nota de evolución.

## evaluacion-2a bis · secciones nuevas del flujo de Carlos (hecho)
- Ahora son **18 secciones**: se agregan *Quirúrgicos y alergias* (4), *Antecedentes laborales* (10) y *Agudeza visual* (15).
- **Quirúrgicos y alergias:** una fila por cirugía (procedimiento, año, notas) y por alergia (tipo, agente, reacción,
  severidad con los mismos catálogos de Historia clínica, para prellenarla en evaluacion-4); «Sin cirugías» / «Niega
  alergias». El guardado sigue llenando `ant_cirugias` y `ant_alergias_med` (texto y «Niega») para el PDF y los reportes;
  lo anotado antes como texto se ve como referencia mientras la lista esté vacía.
- **Antecedentes laborales:** puestos anteriores (puesto, empresa, años y 12 exposiciones a riesgo), «Primer empleo» y
  «¿Accidentes en trabajos anteriores?» con detalle.
- **Agudeza visual:** Snellen OD/OI sin y con corrección, lentes, visión de colores (Ishihara), observaciones,
  interpretación en vivo y atajo «20/20 ambos ojos».
- **Hallazgos y referidos por sección** (10 secciones clínicas): «Agregar hallazgo» (texto + severidad) y «Referir a
  especialista» (especialidad sugerida o libre + motivo); **sugerencias de un toque** desde el semáforo de signos, el IMC
  y la visión; resumen de todo en *Conclusión* con salto a su sección. Quedan con `origen: medico`; el motor automático es evaluacion-2c.
- Antecedentes personales: botón **«Ninguno»** (niega todos; si había «Sí», pregunta). **Talla en cm o pies y pulgadas**
  (se guarda en cm; la unidad elegida queda en la evaluación).
- Base: migración **022** (`quirurgicos`, `alergias`, `laborales`, `vision`, `hallazgos`, `referidos` en jsonb y
  `sv_talla_unidad`); `limpiarExtraEval` (shared) es la única entrada: solo claves conocidas, largos y cantidades máximas,
  sin etiquetas HTML.
- Pendiente para evaluacion-3: que el PDF de Ecognia imprima estos datos (el PDF del CRM no los conoce).

## evaluacion-2b · pruebas (hecho, parte 1)
- **Audiometría** (sección 16): umbrales 250–8000 Hz por oído, audiograma con zonas (normal, leve, moderada, severa,
  profunda), PTA (500–4000 Hz) y lectura por oído, caída en 4000 Hz (trauma acústico) y asimetría ≥ 15 dB.
- **Espirometría** (sección 17): FVC, FEV1 (L y % del predicho), FEV1/FVC automático, patrón normal / obstructivo /
  restrictivo / mixto con gravedad por FEV1 % y calidad A–F.
- **Laboratorio y rayos X** (dentro de Estudios complementarios): 9 valores (glicemia, HbA1c, lípidos, hemoglobina,
  leucocitos, creatinina) con lectura en vivo (prediabetes/diabetes, dislipidemia, anemia por sexo, leucocitosis,
  creatinina alta) y reporte de rayos X (tipo, fecha, radiólogo, normal/anormal, hallazgos).
- Lo anormal se ofrece como **hallazgo sugerido** de un toque; «Se realizó» deja la sección fuera del avance si no aplica.
- Base: migración **023** (`pruebas` jsonb); lecturas en `packages/shared/src/evaluacion-pruebas.ts` (las usarán el PDF y 2c).

## evaluacion-2b · parte 2: reportes adjuntos, visor y «Extraer datos» (hecho)
- En cada prueba (audiometría, espirometría, laboratorio, rayos X) y en «Otros estudios»: **adjuntar PDF o foto**
  (≤ 15 MB; el tipo se comprueba por el contenido), **verlo en el visor propio** (Blob con sesión, sin URL pública),
  descargarlo y quitarlo (papelera). Todo queda en la bitácora.
- **Carpeta privada** `ARCHIVOS_DIR` (fuera de la web pública; `apps/api/src/lib/archivos.ts`). Los estudios que ya subió
  el CRM siguen en su carpeta y se abren con «Ver en el CRM» hasta la copia final (pendientes-produccion §3).
- **Extraer datos (lectura propia):** el texto del PDF (unpdf, en el servidor) se lee con reglas por prueba
  (`packages/shared/src/evaluacion-lectura.ts`); se muestran los valores encontrados y el médico confirma antes de
  pasarlos al formulario (solo llena lo encontrado). Fotos y PDF escaneados: aviso para usar la IA o escribir los valores.
- **Extraer con IA (opcional, decisión de Carlos 19-nov-2026):** apagada de fábrica (`eval_ia_activa`); quien configura
  el sistema la enciende con el engranaje del bloque de reportes (hasta que se migre Configuraciones). Usa el proveedor,
  la clave y el modelo de Configuraciones › IA y APIs del CRM (Anthropic con el SDK oficial, o Gemini); pide
  confirmación diciendo qué se envía (solo el documento), tope diario `eval_ia_tope_dia` (50) y bitácora con proveedor y modelo.
- El panel de historia ya no abre el visor del CRM: «Ver estudios» lleva a la evaluación.

## evaluacion-2c · parte 1: hallazgos automáticos, diagnósticos CIE-10 y post-evaluación (hecho)
- **Motor de hallazgos** (`packages/shared/src/evaluacion-motor.ts`): lee en vivo los signos vitales (misma clasificación
  que el semáforo de la sección: grado 1 ≥130/80, grado 2 ≥140/90, crisis ≥180/120), el IMC, la visión (con y sin
  corrección, colores), la audiometría, la espirometría, los laboratorios, los rayos X y los antecedentes de HTA y diabetes.
  Cada hallazgo trae severidad, CIE-10, recomendación, estudio y especialista sugeridos. Umbrales en `UMBRALES_EVAL`
  (se harán editables en la parte 2).
- En **cada sección** aparecen sus hallazgos automáticos («Detectado automáticamente · sin verificar») con **Confirmar /
  Descartar**; la decisión queda como traza (`decisiones`). Si el motor ya detectó algo, sobran las sugerencias de un toque.
- **Sección nueva 19 «Diagnósticos y post-evaluación»:** todos los hallazgos automáticos; diagnósticos **CIE-10 sugeridos**
  («Sin verificar», con el hallazgo que los origina) para confirmar o descartar (los descartados se pueden volver a
  sugerir); buscador CIE-10 por código o nombre (los del motor más el catálogo y lo usado en Historia clínica) o texto
  libre. **Post-evaluación:** recomendaciones, alertas críticas y estudios complementarios, con «Generar automáticamente»
  (suma, nunca borra lo escrito) y edición punto por punto.
- Base: migración **025** (`diagnosticos`, `post`, `decisiones` en jsonb); `limpiarDiagEval` es su única entrada.
  API `cie10` (permiso de ver evaluaciones).
- Corregido al pasar: la cabecera de Agudeza visual ya no se corta a 320 px.

## evaluacion-2c · parte 2: aptitud en 2 pasos, «Completar y firmar», umbrales e historial (hecho)
- **Aptitud sugerida** (`packages/shared/src/evaluacion-aptitud.ts`): alerta → No apto, severo → Pendiente, moderado →
  Apto con restricciones, si no Apto; también sugiere restricciones de catálogo por el tipo de hallazgo. La tarjeta
  «Sugerido» trae **Usar sugerencia**; la decisión es del médico.
- **Paso 1:** Apto / Apto con restricciones / Pendiente / No apto / Sin conclusión. **Paso 2** (si no es Apto): temporal
  (con fecha de revisión) o permanente, 12 restricciones de catálogo (marca las sugeridas) y las recomendaciones de la
  post-evaluación; más el texto libre de siempre. Se guarda en `aptitud_det` (jsonb).
- **«Completar y firmar»** (antes «Finalizar»): modal con el resumen (médico, aptitud, CIE-10, hallazgos vigentes y sin
  verificar, vigencia, avance) y la casilla «Revisé la evaluación y la firmo». Exige médico; guarda `firmado_en/por` y una
  copia de los hallazgos automáticos vigentes (`origen: auto`, sin repetir los que el médico ya escribió) para el PDF.
- **Firmada = cerrada**: la API rechaza editarla (409). **Reabrir para corregir** pide el motivo (≥ 5 caracteres), la deja
  en borrador, anula la firma, quita la copia automática y queda en el historial y la bitácora. Hay que volver a firmarla.
- **Historial por sección** (botón en la cabecera de cada sección): cada guardado con campo, antes → después, quién y
  cuándo, más las firmas y reaperturas con su motivo. La copia automática al firmar no cuenta como cambio del médico.
- **Umbrales del motor editables** (botón «Umbrales» en Diagnósticos, solo con `puede_configurar_sistema`): presión,
  IMC, FC, temperatura, SatO₂ y agudeza visual, con «Valores de fábrica». Se guardan en `sistema.configuracion`
  (`eval_umbrales`) y se aplican al abrir cada evaluación. Pasarán a Configuraciones cuando se migre ese módulo.
- Base: migración **026** (`aptitud_det`, `firmado_en`, `firmado_por` y `clinico.evaluacion_historial`).
- Corregido del motor: prediabetes se evaluaba después de diabetes (caía como E11.9); «Referir a» ya no pasa todo a
  minúsculas.

## evaluacion-3 · parte 1: PDF, certificado de aptitud y QR (hecho)
- **Expediente (evaluacion-medica-pdf.php)** armado en el navegador con el formulario y el contexto `pdf_ctx` de la API
  (centro, `eval_pdf_*`, médico con firma y sello incrustados — R-01 —, archivos, fecha y token del QR):
  - membrete, recuadro «Datos del paciente» y todas las secciones del CRM;
  - lo nuevo de Ecognia en su orden: quirúrgicos y alergias, antecedentes laborales, agudeza visual, audiometría,
    espirometría, valores de laboratorio y rayos X, hallazgos y referidos, CIE-10 y post-evaluación, y la aptitud con el
    detalle de la decisión del médico.
- **Paginado como mPDF** (`pdf/paginar.ts`): hojas carta con los márgenes del CRM, tablas partidas por filas con su
  encabezado, el título va con su bloque, pie «Página X de Y» y marca de agua BORRADOR / ANULADA / VISTA PREVIA.
  La misma hoja sirve para imprimir, descargar y (parte 2) correo y ZIP.
- **Vista previa** con lo que hay en pantalla, sin guardar (botón «Vista previa PDF» al editar).
- **Certificado de aptitud** (nuevo, ES/EN): una hoja para la empresa sin datos clínicos, con resultado, tipo y revisión,
  restricciones y recomendaciones, vigencia, firma y sello y el QR.
- **QR de verificación** (migración **027**, `qr_token` creado al firmar; no cambia al reabrir): página pública
  `/validar/evaluacion` (sin sesión, 20 intentos cada 10 min por IP) que solo confirma estado, vigencia, paciente en
  parcial, empresa, puesto y aptitud. Nunca muestra datos clínicos ni el PDF.
- La lista, el panel lateral y la evaluación ya abren el PDF de Ecognia; la descarga queda en la bitácora (`pdf_evaluacion`).
- Corregido del CRM: la firma del paciente se valida completa (solo PNG en base64) antes de ponerla en el documento.

## evaluacion-3 · parte 2: correo, WhatsApp, empresas y ZIP (hecho)
- **Al paciente** (botón «Enviar» en la evaluación y en el menú de la fila):
  - Correo con el expediente y/o el certificado de aptitud adjuntos, asunto y mensaje editables.
  - WhatsApp con el enlace de verificación del QR, sin datos clínicos. Si no hay API, se abre WhatsApp con el mensaje
    listo.
  - Solo evaluaciones firmadas; cada envío queda en la bitácora.
- **ZIP** de la selección (≤ 50) o de todo el filtro (≤ 100):
  - Solo las firmadas, cada una como `Apellido_Nombre_CODIGO.pdf`, con su avance y «Cancelar».
  - Si algo falla, el ZIP trae `_errores.txt`. La descarga queda en la bitácora.
- **Enviar a empresas** (selección o filtro):
  - Las evaluaciones firmadas se agrupan por empresa, cada una con sus correos (más el de Recursos Humanos para
    agregar) y la plantilla de `ocupacional.plantillas_correo` con sus variables.
  - Se envía una empresa a la vez, con su avance y su resultado. Cada envío queda en `ocupacional.correos_enviados` y
    en la bitácora.
  - Opciones: copia a la clínica y guardar el correo en la empresa.
- **Corregido / mejorado del CRM:**
  - A la empresa solo va lo que el paciente autorizó en su evaluación: el expediente si autorizó los estudios, el
    certificado de aptitud (sin datos clínicos) si solo autorizó la aptitud, nada si no autorizó. El resto entra solo
    con la confirmación explícita.
  - El servidor vuelve a comprobar que cada evaluación es de esa empresa, está firmada y está autorizada, y que el
    adjunto es de verdad un PDF o un ZIP de menos de 18 MB.
- El PDF que viaja se dibuja a una resolución algo menor: legible y liviano (unos 0,4 MB por expediente).
- **Pendiente:** el «Reporte de Salud» adjunto llega con la migración de Salud Ocupacional (no abre el CRM: hoy no se
  ofrece).

## Ajustes de Carlos (19-nov-2026)
- Corregido: abrir el módulo desde el menú mostraba «Paciente no encontrado» (el menú tomaba la ruta `/nueva`; ahora usa
  la principal del módulo, `marco/catalogo.ts`).
- Lista con la pieza del kit de Órdenes (`.ck-lista` + `.ck-filas`), separada de los filtros (`ck-apilado`).
- Filtros nuevos: búsqueda + Hoy / 7 días / Este mes + «Más filtros» desplegable y fichas de lo aplicado.
- Antropometría: etiquetas y valores alineados en la misma línea.

## Seguridad (lista de `docs/seguridad.md`)
- Permiso por ruta y por acción en la API
- ZIP, correo y PDF masivo en la bitácora
- Archivos de estudios solo por ruta con sesión
- Ningún JavaScript en línea en el PDF

## Avance
- [x] evaluacion-1 · [x] evaluacion-2 (2a, 2a bis, 2b y 2c hechos) · [x] evaluacion-3 (PDF, aptitud, QR, envíos y ZIP)

## evaluacion-4 · enlaces con la Agenda y la Historia clínica (hecho)
- **Agenda → evaluación «Solicitada»** (el CRM no lo hacía): al completar una cita cuyo estudio es de una subcategoría
  que «genera evaluación médica» se crea la evaluación en estado **solicitada** con el paciente, el médico de la cita y
  la empresa del paciente. Una sola por cita (índice único y candado): completarla dos veces, crear el paciente desde la
  cita o vincularlo después no la duplica. El mensaje de la Agenda dice el código creado.
- Qué subcategorías la generan: **Evaluación médica › ⋯ › Evaluaciones desde la Agenda** (solo quien configura el
  sistema lo cambia; queda en la bitácora). De fábrica: certificados, evaluaciones, ocupacional y pre-empleo; se calcula
  al leer mientras nadie lo elija, así sirve también para lo que llegue con la copia del CRM. Se mudará a Finanzas › Ítems.
- Lista: pestaña **Solicitadas** con su conteo; «Nueva evaluación» avisa si el paciente ya tiene una solicitada y ofrece
  completarla; el formulario muestra de qué cita viene.
- **Firmada → Historia clínica:** al «Completar y firmar», si el paciente no tiene expediente se crea; se copian
  antecedentes personales y familiares (un sí/no solo si la evaluación lo dice: «Sí» o «Niega»), hábitos, cirugías,
  gineco-obstétricos, alergias (por agente), vacunas referidas (sin fecha) y la medicación actual (si no hay tratamientos
  activos) **solo donde la historia no tiene dato**: nunca pisa lo que escribió el médico. Se agrega una consulta
  **Chequeo preventivo** cerrada con los signos vitales, el examen físico, los diagnósticos CIE-10, las recomendaciones
  y la aptitud (una por evaluación: reabrir y volver a firmar no la repite). Todo lleva «Desde la evaluación EVAL-…» y
  queda en la bitácora. El aviso de «Completar y firmar» lo explica.
- Base: migración **028** (`genera_evaluacion` en subcategorías, `cita_id` y `hc_prellenada_en` en evaluaciones,
  `evaluacion_id` en consultas, con índices únicos).

## Ajustes de Carlos (20-nov-2026)
- **Registro rápido** en «Nueva evaluación»: abre el alta en 3 pasos de Pacientes (con lectura de cédula o pasaporte); al
  registrar, un puente animado (✓, nombre y código, barra) abre el formulario de la evaluación con sus datos, y la cabecera
  llega iluminada con «Recién registrado · datos cargados» (`?nuevo=1`). «Formulario completo» sigue disponible.
- **Filtros «Nota de evolución» y «Consentimiento»:** el selector ocupa su celda como los demás campos, con las opciones
  repartidas por igual y el texto centrado (antes un óvalo largo con las opciones apiñadas a la izquierda).

## Diseño de la hoja (doc-4a, Carlos, 19-dic-2026)
- [x] El PDF sale con el diseño de Plantillas › Diseño de la hoja si «Usar el diseño nuevo» está encendido al firmar; el
      documento guarda ese diseño (`diseno_id`, migración 130) y lo firmado antes sale con la hoja de siempre. Prueba e2e 22.

## Parte B · fallas corregidas (24-dic-2026, Carlos: «tiene varios inconvenientes»)
- [x] **Se borraba lo escrito** al volver a la pestaña o a la app después de 15 s, al cambiar los umbrales y si se seguía
      escribiendo mientras guardaba. Ahora manda lo escrito y queda como «Cambios sin guardar».
- [x] **Salir por el menú, un enlace o «Atrás»** con cambios no preguntaba: ahora «¿Descartar los cambios?».
- [x] **La firma del paciente no dibujaba:** el lienzo aparece después que el modal y el pad no se iniciaba. Corregido en
      la pieza del kit (`kit/usePad.ts`), que usan también Médico-legales e Inventario.
- [x] **Dos personas con la misma evaluación:** el segundo guardado borraba lo del primero sin decir nada. Ahora avisa
      (409 `cambio_ajeno`) y se elige «Guardar encima» o «Seguir editando».
- [x] **«Extraer datos» de laboratorio** tomaba el valor del análisis vecino, del rango de referencia o de la unidad (×10³).
- [x] **Certificado de aptitud sin conclusión:** salía firmado con «—». Ahora explica que falta la aptitud.
- [x] **Con fin-13 encendido**, «Factura primero» sale al abrir la evaluación nueva, no después de llenarla.
- [x] Estudios: se adjuntan también a una firmada; quitarlos de una firmada pide reabrirla (también en la API).
- [x] «Si no eliges, firma el médico asignado a tu usuario» era falso (firmar exige elegirlo): texto corregido.
- [x] **Enviar al paciente:** al volver a la pestaña, el correo o teléfono escrito se cambiaba solo por el registrado (podía
      irse a otra persona). Ahora se llena una sola vez. Si no carga, sale «Reintentar».
- [x] **Certificado sin aptitud** tampoco sale por correo ni a empresas (una sola función, `htmlDoc`).
- [x] **WhatsApp en el celular:** la ventana se abre con el toque; antes el navegador podía bloquearla y decía «abierto».
- [x] **Enviar a empresas:** la vista previa cuenta solo las que van, y la API exige también `puede_ver_empresas`.
- Prueba: `e2e/flujos/46-evaluacion-no-pierde.spec.ts` y `packages/shared/test/evaluacion-lectura.test.ts`.
- [x] **Aprobado por Carlos (24-dic, «Aplicar los tres»):** barra de guardar en una sola fila en el celular («Cancelar ·
      Guardar · Firmar»), una sola leyenda en «Últimos 30 días» y sin «Editar» en las firmadas (se corrigen con «Reabrir»).
- [x] **Decidido por Carlos (25-dic):** desde 140/90 (el umbral «Hipertensión grado 2» del formulario) la lista dice
      «Referido», no «Sano». Y no se firma sin la firma del paciente ni, en las laborales, sin la aptitud
      (`faltaParaFirmar`, en pantalla y en la API). El borrador se guarda igual. Un expediente ya firmado no cambia.

## Parte B · M0 a M7, entrega 1: lista, resumen, historia y envíos (25-dic-2026)
- **M0:** medido con `medir.cjs` y capturas «antes» en 1440 y 390 px, claro y oscuro.
- **M1:** todo con piezas del kit y Tailwind; se borraron `evaluaciones.css`, `historia.css` y `envios.css`. El kit gana
  `Anillo`, `Buscador` con su tecla, `Fila` con color y clic, `CeldaPrincipal` y `BotonIcono` con enlace (en `/kit`).
- **M2:** la gráfica del Resumen es la del kit, con 2D · 3D y burbuja.
- **M4:** el panel y los modales se bajan al abrirlos; «Actualizado hace…» y «Reintentar».
- **M6:** 240 a 1440 px sin ensanchar la página, claro y oscuro, axe sin fallas en 5 vistas.
- **Historia:** el mapa de fechas pone un punto por día y sale solo si hay más de un día.
- **Fallas de `probador-botones`, corregidas:** un filtro tocado justo después de escribir en la búsqueda se perdía; la
  caja de búsqueda no se vaciaba al volver por el menú; el foco no volvía al cerrar un panel (pieza `Panel`, sirve a todo
  el CRM) y con «reducir movimiento» no entraba; «Adjuntar estudios» y «Ver estudios» no bajaban a la sección; se podía
  mandar a un correo mal escrito.
- El aviso de eliminar ya no promete restaurar desde una papelera que todavía no existe (plan pap-0 a pap-4).
- Pruebas: `e2e/flujos/48-evaluacion-lista.spec.ts` y `apps/web/test/evaluacion-correos.test.ts`.

## Parte B · fallas 2: datos clínicos (25-dic-2026, revisores del cierre)
- **Lo descartado no tapa lo nuevo:** confirmar o descartar un hallazgo vale para el valor visto; si cambia, vuelve a «sin
  verificar». Las decisiones de antes se piden otra vez.
- **«<» y «>»** se conservan («PA <140/90»): antes se borraba lo escrito entre los dos.
- **Lo imposible se rechaza con su campo** (saturación 980, FC 999); antes se recortaba, se vaciaba o se firmaba. Igual una
  alergia, cirugía o puesto a medias. Reglas en `packages/shared/src/evaluacion-reglas.ts`, las mismas en pantalla y API.
- **Quitar la última cirugía o alergia** la quita también del PDF y de la historia clínica.
- **«Apto»** ya no arrastra restricciones marcadas antes, y la historia recibe su texto, no la clave.
- **El motor** detecta también taquipnea, bradipnea, hipotermia y febrícula, como el semáforo.
- Pruebas: `evaluacion-reglas.test.ts`, `evaluacion-guardar.test.ts` y `e2e/flujos/49-evaluacion-reglas.spec.ts`.

## Parte B · M0 a M7, entrega 2: el formulario y el cierre (25-dic-2026)
- **M0:** capturas «antes» en 1440 y 390 px, claro y oscuro.
- **M1:** todas las secciones del formulario pasaron a Tailwind y al kit; se borró su CSS viejo. Piezas clínicas en `/kit`.
- **M3 (flujo):** el índice muestra siempre al paciente; «Corrige esto antes de firmar» lista lo imposible y lleva al
  campo; el modal de firma muestra paciente, hallazgos graves, aptitud sugerida y si falta la firma del paciente.
- **M5 (textos):** el historial dice el nombre del campo como en pantalla; el avance dice cuántas secciones faltan.
- **M6:** 240 a 1440 px sin ensanchar la página, botones de 48 px en táctil, claro y oscuro, axe sin fallas del módulo.
- **Datos:**
  - La audiometría guarda el valor escrito, ya no lo redondea a 5 dB.
  - Peso: cambiar de kg a lb y volver no altera la cifra.
  - «Ninguno» pregunta antes de borrar lo escrito.
  - «20/20 ambos ojos» llena solo lo vacío y no pone sola la visión de color.
  - El semáforo usa los umbrales configurados, que se validan: ni vacíos ni imposibles.
  - A menores de 18 años se les avisa que los rangos son de adulto.
- **Permisos:** sin permiso de entregar no se ven los botones de enviar; sin permiso de pacientes no sale «Registrar».
- **Kit:** la firma ya no se pierde al empezar a trazar y se guarda aunque se suelte fuera del recuadro (sirve
  también a Configuración); el rojo de texto en
  claro es más oscuro en todo el CRM, por contraste.
- **Revisores:** perfeccionador, guardian-espaciado, probador-botones y auditor-contratos; pase anti-slop con dos textos
  corregidos. `auditar-kit` sin ✗.
- **Pruebas:** `evaluacion-avance.test.ts` y `e2e/flujos/49-evaluacion-form.spec.ts`.
- **Por decidir (Carlos):** rangos por edad para menores.
