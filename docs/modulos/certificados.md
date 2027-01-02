# Certificados médicos (certificados.php → /certificados)

Módulo muy importante para Carlos: se migra con cuidado función por función (JS, estilo y PDF iguales).
Fuentes: `certificados.php` (879), `certificados-actions.php` (1622), `certificados-pdf.php` (1277), `certificados-plantillas-admin.php` (524),
`includes/certificados-helpers.php` (413), `includes/certificados-numero.php` (105), `validar-certificado.php`, `assets/js/certificados-funciones.js` (2246),
`assets/css/components/certificados.css` (1423), `certificados-pdf-mpdf.css`, `certificados-pdf-pantalla.css`.
Permisos: `puede_ver/crear/editar/anular/eliminar_certificados`. Acento del módulo `#0284c7` (`--ck-acc2 #38bdf8`).

> **Papelera (pap-5, 2-ene-2027):** donde abajo dice «60 días» manda la Papelera general, pestaña Certificados, con su plazo.

## Inventario del CRM (lo que hay que tener)
### Lista (certificados.php · modo lista)
- Tipos: escolar 🎒 backpack #2563eb · académico 🎓 graduation-cap #7c3aed · laboral 💼 briefcase #0f766e · viaje ✈️ plane #0284c7 ·
  aptitud física 🏃 activity #ea580c · buena salud 💚 heart-pulse #16a34a.
- Estados efectivos: activo / por_vencer (≤ 15 días, CERT_DIAS_POR_VENCER) / vencido (estado o fecha pasada) / anulado.
  «Activos» = vigentes de verdad. Etiquetas: circle-check ok · clock warn · timer-off danger · ban danger.
- Filtros por URL: `q` (nombre, apellido, cédula, número), `tipo`, `estado`, `fecha`, `medico` (medico_ref_id o medico_id), `empresa`,
  `desde`, `hasta`, `p`. Fechas solo reales. 15 por página, orden fecha_emision DESC.
- Pulso: emitidos este mes (+% vs mes anterior, hoy, 30 días, total) · salud de las vigencias (barra + leyenda que filtra, aviso
  «N por vencer — renuévalos») · tipos más emitidos en 90 días (filtran por tipo).
- Pestañas por estado CON conteo (con los demás filtros).
- Encabezado: Plantillas (perm editar) · Nuevo certificado (perm crear) · ⋮ más opciones.
- Pestañas goo por estado: Todos (layers #0284c7) · Activos (circle-check #059669) · Por vencer (clock #d97706) · Vencidos (timer-off #dc2626) · Anulados (ban #64748b), con conteo.
- Filtros en tarjeta (se aplican solos): búsqueda «/» (Paciente, cédula o N.º), tipo, médico (Dr./Dra.), empresa (si hay tabla), desde, hasta,
  día exacto, quitar filtros.
- Herramientas: «Seleccionar página», barra de selección (PDF ZIP · Correo · WhatsApp · Eliminar [perm] · quitar), conteo total, botón «ZIP» (descarga masiva).
- Fila: casilla · paciente (foto o iniciales rosa/azul por sexo, enlace a ver, edad · cédula/pasaporte · número) · tipo con color e ícono
  + idioma (si ≠ es) + «No apto» · médico (Dr./Dra.) · emitido (fecha y hora) · vigencia con anillo (días restantes, «Venció», «Vence hoy»,
  «Sin vencimiento», — si anulado) · estado · acciones: PDF, Editar (activo + perm) o Renovar (≤15 días + perm crear), menú ⋮
  (data: número, URL QR, paciente, nombre para archivo, estado, renovable).
- Vacío: con filtro «Ningún certificado coincide…» + Quitar filtros; sin filtro «Todavía no hay certificados» + «Emitir primer certificado».
- Paginación de 15 con elipsis.
### Detalle (modo ver)
- Evaluación vinculada (evaluacion_id) o la última finalizada del paciente · empresa · signos vitales (peso en lbs/kg; BD guarda kg) ·
  idioma con bandera · renovable · Actividad = historial (ediciones) + envíos (correo/WhatsApp) con usuario.
- Ruta (Certificados › número). Hero con color del tipo: número, «Certificado <tipo>», paciente (enlace a su ficha) · edad · documento,
  chips estado · Apto/No apto · idioma · empresa. Acciones: Ver PDF · Editar (no anulado + perm) · Renovar (≤15 d + perm crear) ·
  Enviar (no anulado) · ⋮.
- Aviso «Certificado anulado — fecha + motivo».
- Datos: médico emisor (+ especialidad · subespecialidad), exequátur · CMD, co-firmante, fecha de emisión, idioma con bandera, aptitud
  (+ justificación si no apto), diagnóstico, días de reposo, período (inicio — fin), observaciones.
- Signos vitales: TA, FC, Resp., Peso (lbs/kg), Talla (cm), IMC.
- Actividad (línea de tiempo): envíos (verde WA / azul correo / rojo error con detalle) + ediciones «Editó «campo»» con antes/después
  legibles (médicos por nombre, Apto/No apto, idioma, tipo). Etiquetas de campo: texto, médico emisor, idioma, observaciones,
  diagnóstico, tipo, aptitud, vigencia (días), empresa, co-firmante.
- Lateral: Vigencia del QR (anillo, días restantes, «N días · vence el…») · Verificación (enlace con copiar, código corto, hash SHA-256
  del PDF con fecha) · tarjeta Evaluación médica (vinculada o la más reciente).
- Modal Dashboard (Sprint 13) con rango desde/hasta (acción dashboard_stats).
- Globales: CSRF, CERT_VIG_DEF (vigencia por defecto de Configuraciones, 90), _PLANTILLAS_BD {idioma:{tipo:texto}}, _IDIOMAS_CERT,
  _EMPRESAS_ACTIVAS, _MEDICOS_ACTIVOS_COFIRMA, CX_CFG.
### Interacciones de lista y detalle (script final de certificados.php)
- Selección: casilla maestra con indeterminado, barra con contador, filas `is-sel`. ZIP de selección (`descarga_masiva_zip&ids`).
- Eliminar selección / «Eliminar los de esta página…» (motivo requerido en este caso) → papelera 60 días (`eliminar_masiva_certificados`),
  aviso «N eliminado(s)».
- Menú ⋮ cabecera: Dashboard · Exportar CSV del filtro (`exportar_csv` con los filtros) · Descarga masiva ZIP… · Plantillas de texto (perm editar) ·
  Eliminar los de esta página… (perm eliminar).
- Menú ⋮ fila: Ver detalle · Vista imprimible (HTML, `motor=html`) · Descargar PDF (`download=1&filename=Nombre_Apellido`) · Copiar enlace de validación ·
  Traducir (activo + editar) · Renovar (renovable + crear) · Enviar por correo / WhatsApp (no anulado) · Evaluación médica del paciente ·
  Anular… (no anulado + perm) · Mover a la papelera… (perm).
- Filtros se aplican solos (cambio de select/fecha; búsqueda a los 650 ms); «/» enfoca la búsqueda.
- Pestañas navegan con los filtros. Clic en la fila (no en controles) → detalle. Contadores animados.
- Detalle: Enviar ▸ Por correo (email) · Por WhatsApp (tel) · Copiar enlace. ⋮ ▸ Vista imprimible · Descargar PDF · Traducir · Ver evaluación ·
  Anular… · Mover a la papelera….
### Modal crear / editar (certificados-funciones.js `_swalCert` + `_htmlFormulario`)
- Vigencia inicial = CERT_VIG_DEF (Configuraciones, por defecto 90).
- Plantillas por tipo e idioma: BD (`certificados_plantillas` activo, > 10 caracteres) o los textos fijos ES/EN del JS (copiados literalmente
  en el port). Reemplazos: §S§ y [N] (a/o por sexo), [NOMBRE], [ARTÍCULO] (la/el), [TRATAMIENTO] (clasificación por edad), apto/a,
  apta/o, orientado/a, portador/a, apta. Laboral con «incapacidad/reposo» usa otro cuerpo (ES y EN) con [FECHA_INICIO] [FECHA_FIN] [DIAGNÓSTICO].
- Clasificación por edad: ≤5 «la infante»; 6–11 niña/niño; 12–18 adolescente; resto señora/señor (EN: the infant/child/adolescent, Ms./Mr.).
- 3 zonas: AZUL encabezado auto (no editable): «Yo Dr./Dra. <b>Nombre</b>, especialidad y subespecialidad, portador(a) de la cédula de
  identidad: <b>…</b>, número de exequátur <b>…</b>, CMD <b>…</b>, a través de la presente certificación, hago constar que <tratamiento>
  <b>Paciente</b>, de <b>N años</b> de edad, de Nacionalidad <b>…</b>, portador(a) de la cédula de identidad y electoral No./pasaporte No. <b>…</b>»
  (escolar + menor ⇒ sin documento). EN equivalente. DORADA cuerpo editable (↺ Restaurar plantilla; se reemplaza solo si sigue siendo el
  genérico M/F). GRIS pie auto: «Este certificado médico se expide por la parte interesada, el día DD de mes del año AAAA.» (EN con Santo Domingo, DN).
- Texto guardado = cuerpo (sin [ENC_EDITABLE]); con prefijo `[NO_PAC_TABLE]\n` si NO se marca «Incluir tabla de datos del paciente en el PDF».
- Secciones: Médico emisor (autocompletar por nombre/exequátur, tarjeta con Dr./Dra. + especialidad) · Paciente (autocompletar nombre o cédula;
  tarjeta Paciente/Cédula/Edad-Sexo; en edición no se cambia) · Tipo (6, bloqueado al editar) · Idioma (🇩🇴 Español / 🇬🇧 English) ·
  Editor 3 zonas · tabla de datos del paciente · Empresa/convenio (solo laboral; usa su logo en el PDF) · Co-firma (casilla + médico) ·
  Enviar por correo / WhatsApp al emitir (solo crear/renovar) · campos extra por tipo (siguiente).
- Campos por tipo: Académico (diagnóstico/motivo, fecha inicio, fecha fin — opcionales) · Laboral (casilla «Es un certificado de incapacidad /
  reposo médico» → diagnóstico, fecha inicio, días de reposo, fecha fin AUTO; recalcula el cuerpo) · Viaje (Apto para viajar / No apto).
- Signos vitales (casilla «Incluir en el PDF»): TA sist. 50–300, TA diast. 30–200, FC 20–250, Resp 5–60.
- Antropometría e IMC («Incluir en el PDF»): peso (lbs/kg con interruptor, 1–700, BD en kg), talla cm 30–250, IMC auto y clasificación OMS
  (por edad) con color.
- Vigencia del QR: 30/60/90/180 u «Otro: N días» (1–3650), con vista «vence el…».
- Observaciones adicionales.
- Renovar (`get_certificado_renovar`): abre «Nuevo» con paciente, tipo, observaciones/diagnóstico, texto y signos precargados; el médico se
  vuelve a elegir; queda ligado como «renovación de» (deId, número).
- Editar (`get_certificado`) abre el mismo modal en modo edición.
- Traducir (ligero, solo idioma + cuerpo; `cambiar_idioma_certificado`): aviso «está en X, se guardará en Y; encabezado y pie se regeneran»,
  botones «Cargar plantilla en Y» (con los datos del paciente del certificado) y «Traducir mi texto con Google» (`traducir_texto_certificado`,
  nunca guarda solo), textarea Georgia; cuerpo no puede quedar vacío; «Certificado traducido».
- Títulos: «Renovar Certificado» (Emitir Renovación) · «Editar Certificado» (Guardar Cambios) · «Nuevo Certificado» (Emitir Certificado). Ancho 860.
- Renovar: banner ámbar «Renovando a partir de N. Verifica los datos, confirma signos vitales y selecciona el médico.»
- Validación: paciente (al crear) y tipo. Envía: tipo, idioma, medico_ref_id, observaciones, texto_personalizado, mostrar_datos_pac,
  dias_vigencia (custom o 90), sv_incluir_en_pdf, sv_ta_sistolica/diastolica, sv_fc, sv_resp, peso EN KG (lbs×0.453592, 2 decimales)
  + sv_peso_unidad + talla (solo si antropometría marcada); crear: paciente_id, renovado_de_id, enviar_auto_correo/whatsapp, empresa_id,
  medico_cofirmante_id. Por tipo: laboral (dx, inicio, fin, apto 1) · viaje (apto del radio) · académico (dx, inicio, fin, apto 1) · resto apto 1.
- Bloqueo NO APTO (Fase D): si la API responde «NO APTO», se pide justificación (textarea obligatoria, «Emitir con justificación») y se reintenta.
- Éxito: «Certificado Renovado/Actualizado/Emitido» + avisos del envío automático (si hubo, con botón) → va al detalle.
- Cambiar tipo: muestra campos del tipo, regenera zonas, empresa solo en laboral.
- ↺ Restaurar: vuelve a la plantilla del tipo/sexo/idioma. Idioma: si el cuerpo ya no es el genérico, confirma «¿Cambiar el certificado a X?
  El texto … se reemplazará … usa Traducir después de guardar» (sin cerrar el modal).
- Vigencia: «Vence el DD mmm AAAA (N días)»; opción marcada con borde #0284c7.
- Laboral: fecha fin = inicio + días − 1.
- IMC: clasificación OMS (menores: bajo peso severo <16, bajo <18.5, normal <25, sobrepeso <30, obesidad; adultos: … obesidad I <35, II <40,
  III) con colores (normal #166534, bajo #92400e, sobrepeso #b45309, obesidad #991b1b). Cambiar kg↔lbs convierte el valor (×/÷2.20462).
- Poblar edición: idioma, signos (marcados si hay datos), antropometría (peso a la unidad guardada), vigencia (radio o custom), observaciones,
  laboral (infiere incapacidad si hay dx o fecha), viaje (apto), académico; texto: quita [ENC_EDITABLE] (encabezado viejo) y [NO_PAC_TABLE]
  (desmarca «tabla de datos»).
- Autocompletar paciente: desde 2 letras, 300 ms, Escape cierra.
- Autocompletar paciente (`get_paciente_data&q`): «nombre apellido» + «cédula/pasaporte · edad · ♂/♀»; elegir (`get_paciente_data&paciente_id`) llena la
  tarjeta (Cédula/Pasaporte/Doc. formateada, edad, sexo) y regenera el encabezado. Médico (`search_medicos`): «Dr./Dra. Nombre» + «esp · Exq · CMD».
- Anular: motivo OBLIGATORIO, «no se puede deshacer». Eliminar → papelera 60 días, motivo opcional. Copiar enlace «¡Link copiado!».
- Enviar por correo (input email con el del paciente) · WhatsApp (input tel +1 809…, botón verde #25D366) · Lote (al dato registrado de cada
  paciente; los que no lo tengan se reportan aparte; «Envío en lote completado»).
- ZIP masivo: «¿Qué certificados incluir?» Solo activos y vigentes / Solo vencidos / Solo anulados / Todos (máx. 200) → «Generando archivo ZIP» →
  «¡ZIP descargado!»; errores con el mensaje real.
- Estilo del modal (CSS inyectado): secciones con borde y leyenda #0284c7 en mayúsculas; 6 tipos en rejilla con ícono (marcado: borde #0284c7,
  fondo #eff6ff); editor de 3 zonas con borde izquierdo (azul #2b6cb0 / dorado #d69e2e / gris #94a3b8), insignias en mayúsculas, texto
  Georgia 0.87–0.88rem interlineado 1.85–2; signos en 4 columnas; vigencia en píldoras centradas. En Ecognia se respeta este diseño
  dentro del kit (Modal, claro/oscuro, sin barra nativa).
- Dashboard (modal, rango por defecto últimos 12 meses): KPIs emitidos · tasa de anulación (rojo > 10 %) · vigencia promedio · por vencer · ya vencidos ·
  enviados por correo (%) · traducidos (%); gráficas «Emitidos por mes» y «Por tipo»; «Certificados por idioma» (bandera, n, %);
  «Top 3 médicos» con medallas 🥇🥈🥉. Tema claro/oscuro en las gráficas.
### Backend (certificados-actions.php)
- Permisos responden JSON 403 «No tienes permiso para realizar esta acción.»; CSV seguro contra fórmulas (= + - @ tab).
- Papelera: copia completa a `papelera_certificados` (expira en 60 días) + borra el certificado, en transacción; borra el PDF en caché.
- Número: `certSiguienteNumero` (Configuraciones, certificados-numero.php) o CERT-AAAA-000001. Código corto de 7 letras (sin 0/O/1/I/L) único.
- WhatsApp: «Hola <nombre>, su certificado médico <número> ya está disponible. Puede verlo y descargarlo aquí: <validar-certificado?token>»;
  registra cada intento en `certificados_envios` (canal, destino, ok, detalle, enviado_por).
- Correo con PDF adjunto: asunto «Su certificado médico — <número>», cuerpo «Estimado(a) <nombre>, Adjunto encontrará su certificado médico
  <b>número</b> emitido por <remitente>. Este correo fue generado automáticamente…», adjunto `Certificado_<número>.pdf`.
- get_paciente_data: por id (activo; incluye nacionalidad y último dx CIE-10 de su HC) o búsqueda ≥2 (nombre, apellido, ambos órdenes, cédula; 12).
- get_certificado: solo activos («Solo se pueden editar certificados activos.»). get_certificado_renovar: permiso crear; no anulados.
- get_plantilla(tipo, idioma, paciente_id → [N]). search_medicos (≥2: nombre, apellido, ambos órdenes, exequátur, cédula; 10; con firma/sello).
- crear_certificado (perm crear): paciente activo obligatorio; tipo válido; idioma válido; evaluación vinculada (la enviada si es del paciente,
  si no la última finalizada); si `cert_requiere_evaluacion` y no hay → «Este paciente requiere una evaluación médica finalizada…»;
  empresa activa; co-firmante activo y distinto del firmante; tipos viaje/buena_salud/aptitud_fisica con evaluación «no_apto» exigen
  justificación («…NO APTO…»); signos numéricos o NULL; sv_incluir_en_pdf; vigencia ≥1 (defecto de Configuraciones) y vence = hoy + días;
  número, qr_token (32 hex), código corto; renovado_de_id (si no anulado). Bitácora «Certificado N creado para paciente ID x (renueva #y)».
  Envío automático al emitir (correo/WhatsApp al contacto del paciente) con avisos ✅/⚠️ («el paciente no tiene correo registrado»).
- editar_certificado (perm editar; solo activos): actualiza dx, reposo, inicio, fin, observaciones, apto, texto, idioma, médico, vigencia y
  signos; historial por campo cambiado (dx, obs, apto, médico, reposo, inicio, fin, vigencia, texto, idioma); borra hash/PDF en caché.
  ⚠ El CRM recalcula «vence» desde HOY al editar (alarga la vigencia sin querer) → en Ecognia se corrige: vence = fecha de emisión + días.
- anular_certificado (perm anular; solo activos): motivo obligatorio, estado anulado + fecha; bitácora con el motivo.
- guardar_plantilla (perm editar): tipo válido, contenido 1–5000, idioma; nombre «Plantilla <Tipo>» (+ « (English)»); actualiza la activa o crea.
- traducir_texto_certificado (perm editar): texto 1–5000, origen ≠ destino, requiere `google_translate_api_key` («Ve a Configuración →
  Certificados»); devuelve propuesta, nunca guarda.
- cambiar_idioma_certificado (perm editar; solo activos): cuerpo no vacío, «No hay cambios que guardar.», historial de idioma y texto, borra caché del PDF.
- eliminar_certificado (perm eliminar) → papelera con motivo; bitácora.
- eliminar_masiva_certificados: hasta 200, motivo (defecto «Eliminación masiva»), cuenta eliminados/errores y «Próximo número: …».
- enviar_whatsapp/correo (perm ver): destino escrito o el del paciente («El paciente no tiene teléfono/correo registrado. Indícalo manualmente.»);
  bitácora OK/FALLÓ. enviar_lote: hasta 100, «N enviado(s), M fallido(s), K sin correo/teléfono».
- exportar_csv: mismos filtros que la lista, máx. 5000, BOM; columnas Número, Tipo, Estado, Fecha emisión, Fecha vencimiento, Días vigencia,
  Paciente, Cédula, Médico, Empresa/Convenio, Motivo anulación; archivo certificados_AAAA-MM-DD_HHMMSS.csv.
- descarga_masiva_zip: `ids` (selección, máx. 200) o estado (activo/vencido/anulado/todos, máx. 200); archivos `Nombre_Apellido_NUMERO.pdf`
  (sin tildes), `_errores.txt` si hubo fallos; nombre `Certificados_AAAAMMDD_HHMM.zip`; bitácora.
- dashboard_stats(desde, hasta; por defecto 12 meses): total, anulados y tasa, vigencia promedio, por vencer, vencidos, enviados por correo…
### Numeración y vigencia (includes/certificados-numero.php — Configuraciones)
- `cert_prefijo` (A-Z 0-9 -, máx. 10, defecto CERT) · `cert_formato_numero` (defecto `{PREFIJO}-{YYYY}-{NNNNNN}`; variables {PREFIJO} {YYYY} {YY} {MM}
  y un solo correlativo {NNN…} de 3–8; máx. 30 caracteres; si falta el correlativo se agrega `-{NNNNNN}`) · `cert_numero_inicio` · siguiente =
  máximo existente + 1 (respetando inicio) evitando choques · reinicio: cada mes ({MM}), cada año ({YYYY}/{YY}) o nunca ·
  `cert_vigencia_default_dias` (1–3650, defecto 90).

## Avance de la migración (certificados-1)
- [x] Tipos compartidos (`packages/shared/src/certificados.ts`).
- [x] PDF = motor mPDF del CRM: `pdf/estilo.ts` (CSS literal), `pdf/diccionario.ts`, `pdf/textos.ts`, `pdf/hoja.ts` (carta, márgenes de 15 mm,
      pie al fondo) y `pdf/archivo.ts` (vista imprimible, descarga en PDF, bytes para el correo y ZIP). `plantillas.ts` = textos del JS literales.
- [x] API `/api/certificados/:accion` (opciones, pulso, lista con conteo por pestaña, detalle con actividad, pdf/pdfs, buscar médicos y pacientes,
      ids del ZIP, csv, estadísticas, plantillas, archivo · crear, editar, anular, papelera, restaurar, idioma, enviar, plantilla, traducir, zip_log)
      y `/api/publico/certificado` (token o código corto, 20 intentos / 10 min por IP, marca «vencido», datos parciales, PDF solo si está vigente).
- [x] Lista `/certificados`: pulso, pestañas goo por estado con conteo, filtros solos (búsqueda «/» a 650 ms, tipo, médico, empresa, desde,
      hasta, día, paciente), selección con casilla indeterminada (ZIP, correo, WhatsApp, eliminar), anillo de vigencia, menús ⋮ de fila y cabecera.
- [x] Modal Nuevo / Editar / Renovar con las 3 zonas, tipos, idioma (confirma si el cuerpo ya no es la plantilla), campos por tipo, signos,
      antropometría + IMC OMS, vigencia, empresa, co-firma, envío automático y bloqueo NO APTO con justificación.
- [x] Detalle `/certificados/:id`, Traducir, Dashboard (Chart.js), Descarga masiva ZIP (elige estado), Plantillas (desde doc-2b en Plantillas › Certificados; `/certificados/plantillas` redirige)
      (guía, marcadores, B/I/U, traducir desde el español, restaurar, vista previa) y validación pública `/validar/certificado`.
- [x] Enlaces desde Historia clínica (nuevo, PDF, abrir) y la ficha del paciente (nuevo, detalle, editar, PDF, copiar QR, ver todos) ya no abren el CRM.
- Prueba local (datos ficticios): emitir viaje con signos e IMC → detalle → PDF → editar (actividad) → correo con PDF adjunto → traducir →
  dashboard → ZIP de 2 → CSV → anular → plantillas → validación (celular) y código inválido; celular oscuro sin ancho de más.

## Correcciones respecto al CRM (no se replican sus errores)
- Editar ya no alarga la vigencia: vence = fecha de emisión + días (el CRM la contaba desde hoy).
- «Días de reposo» del laboral se guarda (el CRM lo pedía y no lo enviaba) y el peso se guarda con 2 decimales en kg.
- El buscador del modal ya no se reabre tras elegir; empresa y co-firma solo se muestran al emitir (al editar no se guardaban).
- El modal abre con el médico del usuario que entra (si tiene ficha de médico); se puede cambiar.
- Encabezado del modal con el HTML escapado; anular/eliminar responden 403 con el permiso propio; restaurar acepta `puede_restaurar_certificados`.
- El hash SHA-256 de la página pública solo existe para los PDF que generó el CRM (mPDF); los de Ecognia se arman en el navegador.
- Descargar desde la página pública abre el certificado listo para «Guardar como PDF» (sin sesión no se pueden incrustar firma y sellos en un archivo).
- Evaluación médica sigue en el CRM hasta su ronda: «Ver evaluación» abre esa pantalla.

## Destino y apostilla (pedido de Carlos, 19-nov-2026 · migración 024)

- **Modal:** sección «Destino del viaje y apostilla» (o «Uso en el extranjero» en los otros tipos): país de destino con
  sugerencias y el interruptor «Se va a apostillar» (MIREX); la miniatura del certificado recibe el sello al marcarlo.
- **Lista y ficha del paciente:** chip con el destino y el mini sello (punteado = esperando el MIREX, lleno = apostillado).
  Filtro «Apostilla» (para apostillar · esperando el MIREX · apostillados) y columnas nuevas en el CSV.
- **Detalle:** tarjeta «Apostilla» para subir el documento apostillado (PDF o imagen, 15 MB, carpeta privada, tipo por
  firma de bytes), verlo, descargarlo, reemplazarlo, quitarlo y **enviarlo por correo** al paciente con el adjunto.
  Todo queda en la bitácora y el envío en la actividad del certificado.
- **Correos:** Plantillas › Certificados › «Correo al paciente» con el correo del certificado y el del apostillado
  (asunto, mensaje, variables y vista previa). El correo del certificado ya no está fijo en el código. El sello del
  correo se ve siempre; la caída animada solo en los clientes que la admiten.
- **Pulso › Emitidos este mes:** bloque «Apostillas · MIREX» (esperando, apostillados, pedidas este mes; cada cifra
  filtra la lista) y los destinos del mes.
- No existe en el CRM PHP.

## Ronda 22-nov-2026 (pedido de Carlos): modal compacto, idiomas nuevos, firma/sello por certificado
- **Modal de emisión** (1794 → 1246 px de alto con viaje): médico y paciente en una sola sección a dos columnas; tipo e idioma
  juntos; las opciones (tabla del paciente, co-firma, envío por correo/WhatsApp) como interruptores del kit en dos columnas;
  signos y antropometría lado a lado (interruptor «En el PDF» en la cabecera); vigencia y observaciones lado a lado. En
  pantallas angostas todo vuelve a una columna (consulta de contenedor `certf`, 46 rem).
- **Idioma con bandera:** `ElegirIdioma` (fichas en riel hondo) con banderas SVG del kit (`Bandera`, country-flag-icons, MIT):
  los emojis de bandera no se ven en Windows. Cada bandera es un archivo pequeño del propio sitio.
- **País de destino:** la lista nativa del navegador (enorme) se cambió por el `Autocompletar` del kit con todos los países en
  español y su bandera (los destinos frecuentes primero); se puede escribir otro. La hoja con el sello solo aparece, en
  miniatura, al marcar «Se va a apostillar».
- **Vigencia:** el hover en oscuro ponía fondo blanco con texto blanco; ahora usa el tono del módulo con texto legible.
- **Idiomas nuevos (036):** Plantillas → «Agregar idioma» (francés, portugués, italiano, alemán, criollo haitiano… o cualquier
  otro con su código ISO y bandera). Con un clic el servidor traduce con Google TODO lo que el PDF necesita: etiquetas,
  frases del encabezado y del pie, plantilla de incapacidad, nacionalidades, especialidades y las 6 plantillas. «Textos del
  PDF en …» permite corregir cualquier texto. Sin clave de Google queda en inglés para traducirlo a mano. Quitar un idioma
  lo saca de la lista; los certificados ya emitidos en él siguen saliendo con sus textos.
- **El PDF completo en el idioma:** además de lo que ya hacía el inglés, ahora cambian también «CERTIFICADO ANULADO», «Motivo»,
  las abreviaturas de signos (TA/FC/l/m/r/m) y el título de la pestaña. Fechas largas con `Intl` en el idioma.
- **Firma y sello por certificado** (corrige el CRM: allá había que editar y guardar porque mPDF guardaba el PDF en caché):
  tarjeta «Firma y sello en el PDF» en el detalle con dos interruptores; el PDF se arma al abrirlo, así que el cambio se ve al
  instante. `pdf_firma`/`pdf_sello` en null = lo de Configuraciones («Usar lo de Configuraciones» lo restablece). Queda en el
  historial del certificado y en la bitácora; la página pública de validación también respeta la firma apagada.
- Pestañas de idioma en Plantillas más pequeñas, con bandera y separadas de la guía y de las tarjetas.

## con-4 · Licencia médica y constancia de asistencia (Carlos, 25-dic-2026)
- [x] Dos tipos nuevos (migración 150) que nacen de una consulta del Consultorio: comparten número, firma, QR, validación,
      anulación, correo y listado con los demás. No llevan vigencia ni cobro.
- [x] Sus textos se editan en Plantillas, con los datos del reposo o de la hora de entrada y salida.

## twm-docmed-emitir · La ventana con el kit (25-dic-2026)
- [x] Mismas funciones y orden de antes, en secciones del kit: dos columnas donde cabe, idioma con bandera, opciones con
      interruptores, país de destino con bandera y miniatura de la apostilla (decisiones de Carlos de nov-2026).
- [x] Pregunta antes de cerrar con cambios y antes de reemplazar el texto escrito (al cambiar el tipo, el reposo o Restaurar).
- [x] Marca en rojo lo que falta o no vale: paciente, médico, co-firmante, vigencia propia (1 a 3650) y signos fuera de rango
      (la API los recortaba sin avisar).
- [x] Viaje «No apto»: no se emite con la plantilla que dice «apto para viajar»; hay que escribir por qué.
- [x] Laboral: no se emite con [FECHA_INICIO], [FECHA_FIN] o [DIAGNÓSTICO] sin llenar; al quitar el reposo, sus datos no se guardan.
- [x] Plantillas: «condiciones» (decía «condicionos») e «imposibilitado / imposibilitada» según el paciente.
- [x] «Agregar idioma» y los textos del PDF por idioma, también con el kit.
- [x] La API exige lo mismo que la ventana al crear, editar y traducir (`packages/shared/src/certificados-reglas.ts`): médico,
      marcas sin llenar, viaje «No apto», reposo de 1 a 365 y signos posibles. Antes los recortaba sin avisar.
- [x] Reposo laboral (Carlos, 25-dic-2026): las fechas y el diagnóstico pasan solos de los campos al texto (`modal/reposo.ts`).
      Lo corregido a mano se respeta y, si ya no coincide con los campos, se avisa antes de firmar. La fecha final siempre
      sale de la de inicio y los días.
- Carlos decidió no imprimir «NO APTO PARA VIAJAR» aparte (25-dic-2026): el impreso de viaje queda como estaba.

## Parte B · Certificados M0 a M7 (26-dic-2026)
- **M0 · Inventario.** 370 líneas de CSS propio en tres hojas (`certificados.css`, `apostilla.css`, `plantillas/plantillas.css`).
- **M1 · Tokens.** `estilos/tokens-certificados.css`: tinta del sello de la apostilla (claro y oscuro), hoja carta, rejilla del
  detalle y la animación del sello. Clases repetidas en `certificados/clases.ts` (estados, sexo, vigencias, cajas, marcadores).
- **M2 · Piezas del kit.** Lista con `Pagina`, `CabeceraPagina`, `FranjaResumen`, `Cifras`, filtros (`Buscador` con «/»,
  `Seleccion`, `Fecha`) y la `Tabla` única con columna «Acciones» y paginación dentro. Detalle con `Tarjeta`, insignias y la
  rejilla de dos columnas; Resumen, Traducir, el dashboard y el ZIP con el kit.
- **M3 · Funciones.** Las mismas: emitir, editar, renovar, enviar, anular, apostilla, firma y sello, QR y ZIP.
- **M4 · Responsive.** 1440 y 390 sin ensanchar la página; la tabla pasa a tarjetas; los botones del detalle ocupan la fila y
  el ⋯ queda de su tamaño.
- **M5 · Claro y oscuro.** Colores por token (`text-tinta`, `dark:`), sin hex en las pantallas.
- **M6 · CSS viejo fuera.** Las tres hojas borradas y `@source not './modulos/certificados'`; las piezas que abren el
  Consultorio y Validar cargan `modulos-propios.css`. CSS del repo 8 571 → 8 199 líneas.
- **M7 · Cierre.** Capturas revisadas (lista, detalle y Plantillas › Certificados, 1440 y 390). Arreglado: faltaba la
  columna de Acciones en la tabla. La semilla de demostración crea 6 certificados ficticios para medir.
