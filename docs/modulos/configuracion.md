# Configuraciones (`configuracion`)

> Plan aprobado por Carlos (23-nov-2026): `docs/plan-configuracion.md` (versión 3). Las 19 pestañas se agrupan en 6 áreas +
> la pestaña Configuración del Communication Hub; las vistas que le gustan se conservan iguales al CRM. **Finanzas** e
> **Inteligencia (Eco IA)** quedan en espera hasta construir sus módulos. Se migra por fases y cada fase conecta los
> ajustes de los módulos ya migrados.

## Origen en el CRM PHP
- `configuracion.php` (5 841 líneas, 19 pestañas `?tab=`), `configuracion-actions.php` (acciones `guardar_*`, `remover_logo`…),
  `configuracion-sello-legal.php`, `assets/js/configuracion.js` y `configuracion-*.js`, `assets/css/components/configuracion*.css`.
- Datos: `configuracion_clinica` (clave/valor) → `sistema.configuracion`; horarios y feriados → `sistema.horarios_atencion`,
  `sistema.feriados`.
- Permisos: entrar = `puede_configurar_sistema`; cada sección `puede_cfg_<tab>` (perm_cfg_puede); SMTP, Seguridad y
  Permisos solo superadmin; Contabilidad además `puede_ver_contabilidad`.

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Áreas, secciones y tipos | `packages/shared/src/configuracion.ts` |
| Menú (título «Configuración» con las áreas) | `packages/shared/src/menu-ecognia.ts`, `apps/web/src/marco/catalogo.ts` |
| API | `apps/api/src/modulos/configuracion/` (`comun`, `escribir`, `centro`, `clinica`) · `GET/POST /api/configuracion/[accion]` |
| Imágenes propias | `apps/api/src/modulos/docmed/archivo.ts` (`ecognia:configuracion/…`, `imgPara`) |
| Pantallas | `apps/web/src/modulos/configuracion/` (centro, área, paneles, `empresa/`) |

## Lista de paridad
### config-1 · marco + Mi empresa › Datos y logos / Firma y sello (pestaña Clínica) — hecha
- [x] Encabezado «Área / Sección» con el ícono en degradado y el color de la pestaña; descripción de la sección.
- [x] Pestañas de cada área en `PestanasGoo` con el color de cada sección; sin permiso → candado y tarjeta «No tienes
      permiso…» con «Lo que sí puedes configurar» (RONDA 37). Mismo permiso por sección en cada guardado (API).
- [x] `configuracion?tab=<x>` → la sección nueva (`rutaDeTabCrm`).
- [x] De un vistazo: logo o iniciales, nombre, RNC · especialidad; anillo «Perfil completo» con lo que falta (19
      puntos de $clChequeo); «Así se presenta» y último cambio (fecha y quién).
- [x] Identidad: nombre legal (obligatorio), nombre comercial, RNC, especialidad, dirección, habilitación MSP, mapa
      (solo http/https) + tarjeta de la clínica en vivo con «Ver en el mapa».
- [x] Logos del menú claro/oscuro, abierto y cerrado, con vista del menú y medidas (80–240 × 30–100; 30–58).
- [x] Contacto (teléfono, WhatsApp, correo, web, slogan) + pie de los correos en vivo con redes y botón de WhatsApp.
- [x] Redes (Facebook, Instagram, X, TikTok) con ✓/✗ del enlace.
- [x] Director (nombre, exequátur, CMD, cargo) y firma: subir o **dibujar en pantalla** (se recorta al trazo).
- [x] Logo del PDF (8–60 mm × 0–40 mm, mostrar sí/no) y logo blanco.
- [x] Sello (10–60 mm, mostrar sí/no) y sello en documentos legales (al instante, 20–55 mm, vista a tamaño real).
- [x] «Así se ve en el PDF» (membrete, firma, sello, dirección) en vivo.
- [x] Quitar imagen (remover_logo) con confirmación.
- [x] «N cambios sin guardar», campo cambiado resaltado, Descartar / Guardar, Ctrl+S y aviso al salir.
- [x] Centro: buscador de ajustes, Puesta a punto (8 puntos, cada uno lleva a su ajuste), tarjetas de las áreas (las
      en espera marcadas), Communication Hub, últimos cambios con **Deshacer** (de la bitácora: valor de antes y después).
### config-2a · Mi empresa › Horarios y feriados (pestaña Horarios) — hecha
- [x] De un vistazo: abierto ahora (cierra / abre…), semana (horas, días, cupos), ocupación de la semana, próximo feriado.
- [x] Índice fijo de secciones (Horario semanal, Agendamiento, Pantalla de turnos, Feriados).
- [x] Semana en barras: arrastrar apertura, cierre y pausa (15 min), doble clic agrega/quita la pausa, tocar un día cerrado
      lo abre (8–17), línea de «ahora», «Copiar el lunes a los días activos», «Deshacer» (40 pasos), horas y cupos por día.
- [x] Horas exactas, pausas y cupos en tabla (máx. 1–500; la pausa solo si va en orden y cabe).
- [x] Parámetros (duración 5–240, intervalo 5–120, anticipación 0–30 y 1–365) con la explicación viva y «Lo que ve quien
      agenda» (horarios del día, tachados los que pisan la pausa; ventana web de 14 días).
- [x] Feriados: agregar (fecha, descripción, medio día, nacional/interno), año en 12 meses con leyenda y navegación, próximos
      4, «Cargar feriados oficiales» (Ley 139-97, calculados), interruptor (apagado no bloquea) y borrar; todo pendiente
      hasta «Guardar configuración» (barra fija, Ctrl+S, aviso al salir).
### config-2b · Pantalla de turnos — hecha
- [x] Pantalla (fuera de horario, encabezado, título, nombre, mensaje, refresco, logo, mostrar estudio/médico/turno),
      Llamado y voz (timbre, voz, texto con variables, repetir, velocidad, aviso, escuchar, llamado de prueba), Ticket
      (automático, papel 80/58, qué lleva, mensaje, pie, vista previa **en vivo**) y Conexión (enlace, copiar, abrir, cambiar);
      se guarda con el mismo «Guardar configuración» de Horarios. Usa la voz, el ticket y el enlace de la Agenda ya migrada.
### config-3a · Documentos clínicos › Historia Clínica y Nota de Evolución — hecha
- [x] Esquema común de ajustes por sección (`ESQUEMAS_CFG`: tipo, límites, por defecto) + `GET seccion?tab=` / `POST guardar_seccion`.
- [x] Historia Clínica: formato del expediente con fichas {YYYY} {YY} {MM} {NNNNN}, vista previa, máximo 20 caracteres y el
      próximo expediente; empezar en; retención; autoguardado; unidad de peso; diagnóstico para cerrar; alerta de alergias;
      notas privadas; grupos sanguíneos (uno por línea, vista en fichas); marca de agua, firma y sello, nota de confidencialidad.
- [x] **Conectado:** el PDF de una consulta lleva la firma y el sello del médico al pie (faltaba en Ecognia) y respeta
      «Firma y sello del médico en la nota de consulta».
- [x] Nota de Evolución: frases rápidas SOAP por sección («Etiqueta | texto», ___, «Sugeridas», fichas, 20 máx.; igual a las
      sugeridas = no se guarda) y firma / sello en el PDF. «Adjuntos y edición» se explica: no aplica con el flujo aprobado.
### config-3b · Documentos clínicos › Certificados (vista del CRM, RONDA 45) — hecha
- [x] De un vistazo: próximo certificado (con el formato nuevo, desde dónde empieza), este año (vigentes, vencen en 15 días),
      escudo de autenticidad 0–4. Índice fijo (Numeración, Vigencia, Autenticidad, Textos).
- [x] Numeración: número vivo y «se reinicia…», prefijo (mayúsculas, máx. 10), empezar desde, formato con fichas (prefijo,
      año, año corto, mes, correlativo, guion, barra, − / + dígito, «El de siempre»), los próximos tres y el aviso si no sirve
      (mismas reglas que certFormatoNumero, compartidas con la API).
- [x] Vigencia (1–365) con número, fichas, regla y la fecha de vencimiento; Autenticidad (6 interruptores); Textos (declaración
      legal con «imprimirla», pie con contador) y la hoja del certificado en vivo (número, sellos, firma, QR, vigencia, pie).
- [x] «Motor PDF» (mPDF/TCPDF) no aplica en Ecognia; la clave de Google Translate irá en Inteligencia (en espera).
### config-3c · Documentos clínicos › Evaluación Médica y Documentos legales (vistas del CRM) — hecha
- [x] Evaluación Médica (RONDA 48): pulso del mes con ECG, vigencia (0 = sin vigencia, fichas, fecha), antidopaje con vista,
      observaciones por defecto, reglas (examen normal, aptitud siempre), firma / sello / confidencialidad, sello debajo o al
      lado, declaración, autorización y confidencialidad con «El de siempre» y variables, hoja en vivo General / Laboral.
      Un texto igual al de siempre se guarda vacío (así lo lee el módulo). Corrige el CRM: las observaciones por defecto ya no
      se borran al guardarlas iguales al texto de siempre.
- [x] Documentos legales (RONDA 40b): pulso (firmados del mes, por firmar y atrasados, revocados, % modo paciente), quién firma
      (mayoría de edad, representante, cédula, médico, testigo) con el mapa de firmas, modo paciente con la tableta, PDF
      (color, papel, QR, huella, IP, lectura, pie) con la hoja, correo con variables y vista, bandeja con la fila de ejemplo;
      «Plantillas» lleva a Documentos médicos › Plantillas.
### config-4a · Servicios y operación › PACS e Inventario (vistas del CRM) — hecha
- [x] PACS (RONDA 34): de un vistazo (estudios, pacientes, papelera, informes vigentes, retención), Flujo (abre por paciente
      o por estudio con su mini-vista, días para atrasado, correo-resumen diario y «Enviar uno ahora»), Vigencia (3/6/12/24/otra
      con la línea firma → aviso → vence), Correo al paciente (asunto, mensaje, insertar variables donde está el cursor, collage
      y vista previa con datos de ejemplo), Firma y sello (firma, sello médico/clínico/ambos/ninguno, tamaño, Verificar PACS y
      el pie de la hoja en vivo), Retención (interruptor solo con permiso de eliminar, antigüedad, contar desde, opciones,
      máximo por día, vista previa en vivo de lo que entraría y «Ejecutar ahora»), Plantillas por modalidad y Asistente IA.
- [x] **Conectado:** el PACS de Ecognia abre esta sección (su ventana «Retención, recordatorios e IA» se quitó: un solo
      lugar y cada cambio queda en la bitácora con antes/después). Activar la retención pide eliminar estudios y queda a
      nombre de quien la activó.
- [x] Inventario (RONDA 12): alertas (por vencer 7–365 días, «Por reponer» 1.1–5 × mínimo con la escala), áreas y unidades
      (una por línea, sin repetidas, 60 máx.) y, en vivo, cuántos artículos quedan por reponer, bajo mínimo y por vencer.
- [x] Corrige: «Adjuntar el collage» y «Incluir cancelados» toman el valor por defecto del CRM (antes Ecognia los tenía al revés).
### config-4b · Servicios y operación › Médicos y especialidades (vista del CRM) — hecha
- [x] Catálogo de especialidades (buscar, resumen, crear, renombrar, orden, activar, eliminar solo si no está en uso; se
      guarda al momento) — el mismo del módulo Médicos (`CatalogoEspecialidades`).
- [x] Perfiles de médico (md_autoperfil), Ficha médica en PDF (horarios, notas, sello del centro, sello y firma del médico,
      Carta/A4, pie) con la hoja en vivo, y los tamaños de firma y sello del médico (todos los PDF) a escala.
- [x] **Conectado:** la «Ficha en PDF» del módulo Médicos ya se genera en Ecognia (ver e imprimir o descargar, en el papel
      configurado, con el director médico que certifica y el sello del centro) y queda en la bitácora; ya no abre el CRM.
### config-5 · Seguridad y accesos › Seguridad, Permisos y Bitácora (nueva) — hecha
- [x] Seguridad (RONDA 12, solo superadministrador): monitor que se actualiza cada 30 s (intentos fallidos 24 h con
      comparación, cuentas bloqueadas con «Desbloquear», personas conectadas, con 2FA, aviso de quien debe tener 2FA y no
      la tiene y de solicitudes pendientes, ingresos y fallos de 14 días, intentos recientes con lo escrito enmascarado, redes
      con más fallos y «Frenada», sesiones activas con «Cerrar esta sesión» / «Cerrar todas sus sesiones»).
- [x] Reglas en dos columnas: sesiones (inactividad, duración máxima, dispositivos), protección contra intentos, cuentas y
      avisos, contraseñas (con el ejemplo vivo de lo que pide) y verificación en dos pasos (Nadie / Superadmin /
      Administradores / Todo el personal, confiar en el dispositivo). Mismas claves y topes que lee la política de acceso de
      Ecognia; se guarda también `require_2fa_superadmin` por compatibilidad. Desde el 1-ene-2027 viene en «Administradores»
      (Carlos; migración 194).
- [x] Permisos (solo superadministrador): una tarjeta por rol con el anillo de permisos, cuántas cuentas lo usan y sus
      módulos; «Editar permisos por defecto» lleva a Usuarios › Permisos por defecto.
- [x] **Bitácora (pestaña nueva, Carlos 24-nov-2026)** = «Ver logs» del CRM sobre la auditoría única: rango (hoy, 7/30/90
      días, mes, todo, fechas), en vivo, búsqueda, filtros por persona, módulo, acción y categoría (críticas, seguridad,
      cambios, consultas), 6 KPIs comparados con el período anterior, actividad por día apilada por categoría, módulos y
      personas más activos (tocar filtra), lista del kit con paginación, detalle con el antes / después campo a campo y
      exportar a Excel o CSV (queda en la bitácora). Permiso: «Ver el registro de actividad» (`puede_ver_logs`).
- [x] **Conectado:** «Reglas de seguridad» de Usuarios ya abre esta sección (antes abría el CRM).
- [x] Corrige: la bitácora es de solo lectura (el CRM dejaba borrarla y vaciarla; así sirve de prueba).
### hub-1 · Communication Hub › Correo SMTP y Notificaciones (parte 1) — hecha
- [x] Área «Communication Hub» en Configuraciones (/configuracion/hub, en el menú de Configuración y en el centro);
      `?tab=notificaciones|smtp` del CRM llega aquí.
- [x] Correo SMTP (solo superadministrador): atajos (Brevo, Gmail, Outlook, Zoho), host, puerto, cifrado (aviso si no
      coinciden), usuario, contraseña **que nunca se muestra** (vacío = se conserva), remitente y correo del administrador.
- [x] **Probar cada canal** (mejora de Carlos): correo (verifica la conexión y envía una prueba real), WhatsApp y SMS, con el
      diagnóstico en palabras si falla (usuario o contraseña, host o puerto, cifrado, remitente no autorizado, número sin WhatsApp).
- [x] Notificaciones: pulso (canales: tocar = prender o apagar, en ámbar si falta configurarlos; enviados del mes por canal con
      errores; momentos activos), viaje del paciente con interruptor y «Ver correo», canales, avisos al administrador, esquema de
      recordatorios con su línea de tiempo (máx. 8, 1 h a 30 días) y el estudio de correos.
- [x] **Vista previa real** (mejora de Carlos): el correo como le llega al paciente (remitente, asunto y el diseño del correo de la
      Agenda) con datos de ejemplo; vacío = el texto de siempre, «Volver al de siempre» y «Editar a partir del de siempre».
- [x] **Más momentos del viaje** (mejora de Carlos): Preparación (con `{preparacion}`), Resultados listos, Encuesta de
      satisfacción (enlace y horas) y Cumpleaños, con su plantilla. Empiezan a enviarse con los envíos automáticos de Ecognia
      (ver `docs/pendientes-produccion.md`).
- [x] **Conectado:** el panel «Avisos» de la Agenda deja solo el interruptor del corte y el estado de los canales; recordatorios,
      momentos y plantillas se editan aquí (una sola fuente, con antes / después en la bitácora). Se quitó `avisos_plantillas`.
- [x] Seguridad: contraseña SMTP y tokens nunca viajan a la pantalla ni se escriben en la bitácora («•••»); ese cambio no se
      puede «deshacer».
### hub-2 · SMS, WhatsApp, resumen diario, panel de envíos, correo a empresas y Brevo — hecha
- [x] **SMS (Twilio):** Account SID, Auth Token (secreto), número de origen y el texto de cada estado (Confirmada / Cancelada /
      Completada) con `Alternar`, variables que se insertan donde está el cursor, cuántos SMS cobra y la vista previa; prueba real.
- [x] **WhatsApp (Wati):** Tenant ID, Bearer Token (secreto), plantilla aprobada y el mensaje de los recordatorios con vista previa;
      «Verificar token» (`verificar_whatsapp`, WATI getContacts, explica el error en palabras) y la prueba real.
- [x] **Resumen diario al administrador:** interruptor, hora, canales (correo, WhatsApp, SMS), asunto y plantillas con vista previa
      y «Enviar de prueba ahora» (`probar_resumen`). Mejora: ya no pide un segundo job en cron-job.org; lo dispara el cron de la Agenda.
- [x] **Panel de envíos** (antes «Dashboard de envíos WhatsApp»): de todos los canales, con filtro por canal, enviados / exitosos /
      fallidos del mes y los últimos 40 con su error (`envios_hub`, de `sistema.notificaciones_log`).
- [x] **Correo a empresas:** abre las plantillas de Empresas (`ModalPlantillas`, una sola fuente) y muestra los últimos envíos
      (`ocupacional.correos_enviados`).
- [x] **Brevo** (en Correo SMTP): solo si el host es el de Brevo; API Key secreta y la cuota diaria que queda, con barra y aviso si
      se acaba (`estado_brevo`).
- [x] Corregido respecto al CRM: el Auth Token de Twilio y el token de WhatsApp viajaban visibles en el formulario; ahora son
      secretos como la contraseña SMTP (nunca salen a la pantalla ni a la bitácora).

### hub-3 · Varios proveedores por canal con cambio automático (pedido de Carlos, 24-nov-2026) — hecha
- [x] Hasta **3 proveedores** por canal, en el orden elegido (subir / bajar): **SMS** Twilio, Vonage (Nexmo) o Infobip;
      **WhatsApp** Wati, Meta (WhatsApp Cloud API) o Twilio WhatsApp; **Correo** el SMTP principal + correo 2 y 3 (cualquier
      proveedor SMTP, con atajos: Brevo, Gmail, Outlook, Zoho, SendGrid, Mailgun, Amazon SES). La ranura 1 es la de siempre.
- [x] **Cambio automático** (interruptor por canal): si un proveedor se queda sin cuota, el siguiente envía solo. Se detecta por
      su **límite propio** (al día o al mes; p. ej. Brevo gratis = 300 al día) o porque **el proveedor lo avisa** (saldo, límite,
      demasiados envíos: códigos de Twilio, Vonage, Infobip, Meta y respuestas SMTP). Un error de credenciales o conexión prueba
      con el siguiente sin marcarlo; un destino malo (número sin WhatsApp, correo inexistente) no se reintenta con otros.
- [x] El agotado se salta hasta medianoche (o fin de mes si su límite es mensual) y se puede **«Reactivar ya»** a mano.
- [x] **Aviso**: en la **campanita** (Sistema; naranja si otro sigue enviando, rojo si ya no hay otro) y un **mensaje emergente**
      una vez, con «Ver proveedores». Solo lo ve quien configura las notificaciones.
- [x] Cada ranura muestra su uso de hoy / del mes con barra frente a su límite y su estado (Listo, Faltan datos, Apagado, Sin
      cuota); «Probar este proveedor» envía solo por ese. El panel de envíos dice por qué proveedor salió cada mensaje.
- [x] Todo lo que envía el sistema pasa por aquí: avisos de la Agenda, recordatorios, resumen diario, documentos por WhatsApp
      y SMS, correos de seguridad y de documentos (`modulos/comunicacion/`). Migración `039-proveedores-comunicacion.sql`.

## Corregido / mejorado respecto al CRM
- Las imágenes se suben a la carpeta privada (`configuracion/logos`, `configuracion/firmas`) y viajan incrustadas: la
  firma del director y el sello ya no tienen dirección pública (antes `uploads/firmas/…` se podía bajar sin sesión).
- El tipo de imagen se comprueba por su contenido (no por la extensión) y el navegador la achica antes de subirla.
- Al reemplazar una imagen la anterior no se borra, para que «Deshacer» la recupere.
- Los logos del menú son los de la marca propia (`marca_*`): sin subir ninguno, se ve la marca Ecognia.
- Cada guardado anota en la bitácora el valor de antes y después de cada clave (el CRM solo decía «actualizados»).
- El correo se limpia y el enlace del mapa se valida también en el servidor.
- Un feriado borrado queda con `deleted_at` (el CRM lo borraba); los oficiales se calculan en el navegador y el servidor
  (mismo algoritmo de Pascua) y el lunes de traslado sigue la Ley 139-97.

## Parte B · Interfaz M0–M7 (26-dic-2026)
- **M0:** 64 capturas «antes» en `/mnt/project-files/configuracion-m0/`; `medir.cjs` de `/configuracion`: título 1 994 ms,
  listo 2 290 ms, cambio 176 ms.
- **M1:** sin hojas CSS propias (16 borradas) ni clases `ck-*`/`cfg-*`; piezas del kit (Campo, Seleccion, CampoNumero,
  CampoArea, Chip, GrupoOpciones/Opcion, Insignia, Tabla, TarjetasCifra, ListaBarras, BotonEnlace, Slider). Tokens en
  `estilos/tokens-configuracion.css`; clases repetidas en `clases.ts`, `hub/clases.ts`, `finanzas/ecf/clases.ts`. El ECG de
  Evaluación salió (marca Ecognia: sin ECG). PACS (`secciones/Pacs*`) solo cambió de aspecto.
- **M2:** monitor de seguridad con cifras del kit y `BarrasSeries` 2D·3D (14 días); Bitácora con `AreaApilada` y
  `ListaBarras`; envíos y canales con `TarjetasCifra` y `ListaBarras`.
- **M3:** ningún `<input>`, `<select>` ni `<textarea>` a mano (salvo los de archivo y color, ocultos tras su botón).
- **M4:** cada sección es un trozo perezoso (`PaginaArea.tsx`, `CARGAS`) y se precarga al pasar, enfocar o tocar su
  pestaña. Después: título 1 914 ms, listo 2 267 ms, cambio 155 ms; Seguridad sin salto (CLS 0,16 → 0,001).
- **M5:** textos del auditor: «Guardar ajustes de …» en minúscula, Activar/Desactivar, Eliminar, verbo + objeto,
  plurales, error de carga con «Reintentar», sin «API Key», «token», «driver» ni «próxima ronda».
- **M6:** sin desbordes a 390, 768 y 1440 px (claro y oscuro). A 240 px todo el CRM se desborda 4 px desde el marco
  (no es del módulo). Capturas «después» en `/mnt/project-files/configuracion-cierre/`.
- **M7:** guardián de espaciado aplicado (una acción principal, radios y rellenos de la escala, toques de 48 px). Probador de botones: 642 controles en escritorio y 488 en celular, sin errores de consola ni 5xx. Arreglado: «Descartar» no limpiaba las frases de la nota de evolución; los modales con `useCambios` (Nómina) pedían descartar sin cambios; desactivar un impuesto y pausar una secuencia ahora piden confirmar. Quedan guardando al instante, sin confirmar, los interruptores «Usar» de cada tipo de NCF y el sello en documentos legales (se encienden y apagan sin pérdida).

