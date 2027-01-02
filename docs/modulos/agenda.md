# Agenda (`agenda`)

## Origen en el CRM PHP
- **Pantallas:** `agenda.php` (+ `includes/modal-agenda-cita.php`), `agenda-tv.php`, `agenda-cierre.php`, `agenda-recibo.php`, `agenda-ticket.php`, `tareas.php`
- **Acciones:** `api-agenda.php` (41 acciones), `agenda-tareas-actions.php` (19), `php/procesar-cita.php` (formulario público), crons de recordatorios
- **JS/CSS:** `agenda.js` (5.300 líneas), `agenda-r12.js`, `agenda-r20.js`, `agenda-arrastre.js`, `agenda-mes3d.js`, `agenda-cierre.js`, `agenda-tareas.js`, `agenda-tv-compartir.js`; 7 hojas de estilo
- **Tablas (PostgreSQL):** `agenda.citas`, `agenda.cita_estudios`, `agenda.historial_citas`, `agenda.lista_espera`, `agenda.tareas`, `agenda.sala_turnos` y `agenda.sala_llamados` (nuevas, 015), `sistema.dias_festivos`, `sistema.horarios_atencion`, `clinico.medico_horarios`, `contabilidad.*` (cobros), `sistema.notificaciones_log`
- **Permisos:** `puede_ver_citas`, `puede_crear_citas`, `puede_editar_citas`, `puede_cambiar_estado`, `puede_eliminar_citas`, `puede_enviar_recordatorios`, `puede_ver_tareas(_equipo)`

## Arquitectura
El prompt pedía mantener PHP como backend «salvo que exista una arquitectura diferente ya establecida y justificada». La hay:
Ecognia usa la API Next sobre **PostgreSQL** (decisión de Carlos, camino A, `docs/postgres/plan.md`), y el CRM PHP sigue en
producción con MySQL hasta el corte. La Agenda sigue esa arquitectura: `GET|POST /api/agenda/:accion`, misma lógica de
negocio que `api-agenda.php` (validada en el servidor), permisos `puede_*`, bitácora y ahora historial por cita.

## Skills aplicadas (ecomedicalcare/ecovita-skills)
`frontend-design-direction` (contrato de diseño, estados de contenido, comprobación en pantalla), `make-interfaces-feel-better`
(tabular-nums, transiciones con propiedades concretas, zonas de toque, sin `transition: all`), `click-path-audit` (cada botón
traza a una escritura real; el «Volver a llamar» se protege de doble llamado), `healthcare-emr-patterns` (estado con texto
y color, nunca solo color; acciones con auditoría), `module-regression` (Pacientes / HC / Médicos enlazan a la Agenda),
`react-performance` (una sola consulta por vista, citas memorizadas, refresco solo en vistas en vivo).

## Contrato de diseño
- **Propósito:** que recepción vea en un vistazo qué pasa hoy y quién sigue, y mueva a cada paciente (llegó → atención →
  completada) con un clic. **Público:** secretarias y médicos, uso diario y repetido. **Tono:** denso, tranquilo, fácil de leer.
- **Detalle memorable:** la «franja de hoy» bajo el título: citas de hoy, *quién sigue* (o quién va con retraso) y las cifras del mes.
- **Jerarquía:** franja → barra de mando (vistas + buscador + filtros) → calendario a todo el ancho → detalle en panel deslizante.

## Auditoría de botones y piezas
| Elemento del CRM | Decisión | Por qué / cómo queda |
|---|---|---|
| Panel lateral (Hoy / Tareas / Finanzas) + 3 botones para mostrarlo/ocultarlo | **Eliminar** | Ocupaba un tercio del ancho y duplicaba la vista Día y la Sala. «Hoy» → franja + vista Sala; Tareas y Finanzas → «Más» |
| Pulso (`agPulse`) + popover «Resumen del mes» + leyenda de estados | **Optimizar** | Una sola franja (hoy + mes) y la leyenda en la barra del calendario, que además filtra por estado |
| 7 vistas (Día, Semana, Mes, Año, Lista, Médicos, Sala) | **Conservar** | Pestañas del kit (`PestanasGoo`), ?vista= en la dirección y atajos 1–7 |
| Buscador | **Conservar** | Siempre visible (atajo /) |
| Filtros (estado, densidad, quitar) | **Optimizar** | Estado, médico y origen en un solo botón «Filtros» con el número de activos. **Densidad: eliminado** (el diseño ya es compacto y responde al tamaño) |
| Exportar (CSV por rango, imprimir vista), Dashboard, Reporte anual, Recordatorios automáticos, Cierre de caja, Pantalla TV, Tareas, «Más» | **Optimizar** | Uso ocasional: todo en el menú «⋯ Más». Todo migrado: ninguno abre el CRM |
| Dos botones «Nueva tarea» en la cabecera | **Eliminar (duplicado)** | Tareas desde «Más» |
| Menú contextual del clic derecho (ver, editar, confirmar, completar, cancelar, recordatorio, papelera) | **Eliminar (duplicado)** | Todo vive en el detalle; el clic derecho no existe en táctil |
| Zona «suelta aquí para eliminar» al arrastrar | **Eliminar** | Borrar por accidente al arrastrar es peligroso; la papelera queda como acción explícita (agenda-2) |
| Botones de estado en el detalle (Confirmar, Completar, No-show, Cancelar, Papelera todos a la vez) | **Optimizar** | Una acción principal según el momento (Llegó → Pasar a atención → Completar, o Confirmar si no es hoy) y el resto en «Cambiar estado» |
| Flujo de sala (llegada, atención, deshacer, volver a llamar) y turnos T-01 | **Conservar** | Turnos en tablas propias (antes un JSON del día) con candado: dos recepcionistas no repiten número |
| Atajos «?» (botón) | **Optimizar** | Los atajos siguen; se anuncian en los títulos de los botones |
| Efecto «mes 3D» | **Eliminar** | Decorativo, sin función |

## Estados de contenido
| Estado | Cómo se ve |
|---|---|
| Cargando | Esqueleto en el calendario; al cambiar de período se mantiene lo anterior (sin parpadeo) |
| Vacío | Lista: «No hay citas en estas fechas» + qué hacer; Sala: «Nadie aquí» por columna; franja: «No quedan citas por atender hoy» |
| Error | Mensaje del servidor en el calendario (`role=alert`); acciones: aviso con el motivo (p. ej. cita cobrada no se cancela) |
| Parcial | Citas sin hora en su propia fila de la rejilla; citas sin médico en «Sin médico asignado» |
| Éxito | Aviso con el resultado (turno asignado, estado nuevo) y la vista se refresca sola |
| Permiso | Sin `puede_cambiar_estado` no aparecen las acciones; sin `puede_crear_citas`, no aparece «Nueva cita» |

## Lista de paridad (ronda agenda-1)
- [x] `events` (mes, semana, día, lista con rango, por médico, sala) con filtros estado, origen, médico y búsqueda
- [x] `cita` (detalle con estudios, cobro, paciente, notificaciones) + historial de cambios (nuevo)
- [x] `medicos`, `horarios` (festivos de día completo, pausa, días no laborables), `estudios`, `kpis`, `year_summary`, `buscar`
- [x] `cambiar_estado` (pendiente, confirmada, completada, cancelada, no se presentó; cobrada no se cancela; revertir completada limpia el cobro no hecho)
- [x] `flujo` (llegada / atención / deshacer, turno del día), `llamar` (6 s entre llamados)

## Lista de paridad (ronda agenda-2)
- [x] `guardar` (crear y editar): paciente buscado en Pacientes o escrito a mano, validaciones del CRM (nombre y apellido, teléfono,
  fecha y hora, descuento ≤ 100 %), documento con formato (cédula 000-0000000-0 / pasaporte en mayúsculas), varios estudios con
  costo y médico por línea, descuento % o RD$ con motivo, total, urgente, confirmada al crear, duración manual
- [x] Vincular paciente: al elegirlo en el buscador, o solo al crear si el documento coincide con una ficha; completa en la ficha
  los datos que le falten (nacimiento, sexo, nacionalidad)
- [x] Choque de horario: avisa con la cita que choca y permite «agendar de todos modos» (sobrecupo), igual al mover
- [x] `disponibilidad` (horarios del día: horario de la clínica, del médico, festivos, cierre temprano, pausa, máximo por día,
  horas ya pasadas) → botones de hora en el formulario; `primer_hueco` (busca hasta 45 días); `huecos`
- [x] Mover: arrastrar en Día / Semana / Médicos (en Médicos también cambia de médico), con la sombra de la hora destino
- [x] Clic en un espacio libre de la rejilla abre «Nueva cita» con esa fecha, hora y médico
- [x] Papelera (motivo opcional, «Deshacer» en el aviso) y restaurar
- [x] Lista de espera: agregar, agendar (abre la cita con sus datos y la saca de la lista), contactado, quitar; casilla al crear la cita
- [x] Cada alta, cambio, movimiento y papelera queda en `agenda.historial_citas` y en la auditoría


## Lista de paridad (ronda agenda-3)
- [x] `cobrar` (al llegar o «Cobrar y completar»): método de pago y cuenta destino con la regla `restringe_cuenta` (Efectivo → caja,
  Tarjeta/Transferencia → banco); un solo UPDATE condicionado (dos personas a la vez → solo una cobra); asiento confirmado
  (débito a la cuenta de la caja/banco, crédito a la cuenta de venta del ítem, diario según caja o banco), saldo y movimiento
  de la caja/banco; si falta configuración contable el cobro queda y se dice exactamente qué falta
- [x] Períodos cerrados (mes o año fiscal): nunca se tocan; el asiento va con fecha de hoy y una nota; si hoy también está
  cerrado, no se contabiliza (cobro) o no se cambia nada (anular / corregir) y se dice por qué
- [x] `anular_cobro` (motivo obligatorio): cancela el asiento (o lo revierte si su período está cerrado) y saca el dinero
- [x] `corregir_cobro` (solo administradores): método, cuenta, fecha y hora; si cambia la cuenta, asiento nuevo «Corrige …» y
  el anterior queda «[CORREGIDO por …]»; con la misma cuenta el asiento no cambia; todo en una transacción
- [x] Recibo de pago (R-000123) para impresora térmica de 80 o 58 mm, con logo, descuento, método, cuenta y quién cobró
- [x] Ticket de turno (T-05, personas delante, mensaje y pie de Configuraciones) desde el detalle de la cita
- [x] Cierre de caja: día, semana, mes, año o rango (hasta 366 días), por método y banco, filtros de método y médico, sin nombres
  (conteo de pacientes), elegir qué cobros entran, serie por día o mes, impreso en ticket o en carta
- [x] Cierre automático a una hora (configuración + envío): hecho en agenda-5b


## Lista de paridad (ronda agenda-4a · avisos al paciente)
- [x] Confirmación al crear (correo y/o WhatsApp marcados en el formulario; SMS si «SMS de confirmación» está activo)
- [x] Avisos por cambio de estado: cancelación (correo + SMS), agradecimiento al completar (también con «Cobrar y completar»),
  correo cortés de «no se presentó» (se puede no enviar en cada caso)
- [x] «Avisar» en el detalle: recordatorio por correo, WhatsApp o ambos; SMS confirmada / cancelada / gracias (puede_enviar_recordatorios)
- [x] Plantillas editables (asunto y mensaje de cada correo, SMS, WhatsApp) y qué eventos avisan (Configuración › Notificaciones)
- [x] Canales iguales al CRM: SMTP de Configuraciones, Twilio (SMS), WATI (WhatsApp, plantilla aprobada o texto de sesión)
- [x] Historial de envíos en `sistema.notificaciones_log`, ahora también los que **no llegaron** (con el motivo)
- [x] Recordatorios programados (esquema de disparos: horas antes, nombre, canal, activo; uno por cita y disparo; copia al
  administrador) por la ruta `POST /api/cron/agenda` con `X-Cron-Key` = `CRON_SECRET` del .env (sin clave, la ruta no existe)
- [x] **Interruptor «Envíos automáticos de Ecognia» APAGADO hasta el corte** (decisión de Carlos): mientras el CRM PHP siga en
  uso, sus tareas programadas envían. Los avisos ligados a una acción hecha en Ecognia sí salen (el CRM no los repite)
- [x] Resumen diario al administrador y cierre de caja automático: agenda-4c y agenda-5b
- [x] Tareas → módulo propio ([tareas.md](tareas.md)); «⋯ Más › Tareas» y el aviso de tareas ya están en Ecognia
- [x] agenda-4b: pantalla TV de la sala · [x] agenda-4c: estudios PACS al completar, resumen diario (el cierre automático se hizo en agenda-5b)

### Día del corte (avisos)
1. Apagar las tareas programadas del CRM PHP (`cron-recordatorios-agenda.php`, `cron-recordatorios.php`).
2. Poner `CRON_SECRET` (clave larga al azar) en el .env de Ecognia y programar `POST https://<ecognia>/api/cron/agenda`
   cada 30 min con el encabezado `X-Cron-Key`.
3. Agenda › Avisos y recordatorios › encender «Envíos automáticos de Ecognia».

- [x] agenda-4: pantalla TV, recordatorios (correo / SMS / WhatsApp) y correos de cancelación / no-show / agradecimiento, estudios PACS automáticos al completar, Tareas

## Cambios respecto del CRM
- Sin panel lateral; agenda a todo el ancho. Menos botones visibles; ninguno decorativo.
- Cada cambio de estado o paso de sala queda en `agenda.historial_citas` (el CRM solo lo dejaba en la bitácora general).
- La «que sigue» considera las atrasadas («Con retraso»).
- **agenda-2:** el correo es opcional (el CRM lo pedía; muchos pacientes no tienen). El choque se mide por médico (dos médicos
  pueden atender a la misma hora; antes cualquier cita chocaba con todas) y no cuentan las canceladas ni los no-show.
- **agenda-2:** una cita cobrada no se manda a la papelera ni se le cambia el total (se corrige el cobro en agenda-3). Los estudios
  de una cita editada se reemplazan con borrado lógico (quedan en el historial).
- **agenda-2:** «estirar» el bloque para cambiar la duración y el arrastre no existen en táctil: la duración se ajusta en el
  formulario («Duración … min») y en táctil se reagenda con «Editar o reagendar». El «panel de huecos» del CRM se integra al
  formulario (horas libres + «Primer hueco libre»).
- **agenda-3:** el cierre de caja y los recibos ya no abren otra página: son un panel y se imprimen desde la Agenda. La
  numeración de asientos usa un candado por diario (antes podían repetirse con dos cobros al mismo tiempo). Cada cobro,
  anulación y corrección queda también en el historial de la cita.
- **Ronda visual (pedido de Carlos):** la barra de herramientas (Lista de espera, Cierre de caja, Recordatorios, Pantalla TV,
  búsqueda, Filtros y «⋯») y las vistas a todo el ancho son dos franjas separadas, como en el CRM. Clic en una cita abre la
  **tarjeta flotante** (la del CRM, estilo Google Calendar: encabezado del color del estado, «¿Ya llegó? · Marcar llegada» /
  Pasar a atención / Completar / Confirmar, estudios y cobro con «Cobrar» o «Recibo», llamar y WhatsApp, Editar, Atender; se
  mueve por su encabezado; en el celular sale desde abajo). «Ver detalle completo» abre el **panel derecho** con el expediente
  de la cita (paciente, historial, notificaciones, todos los cambios de estado, papelera). Lista y Sala abren el panel directo.
- **Arrastre como el CRM (agenda-arrastre.js):** la cita se levanta e inclina hacia donde va, el sitio de donde salió queda
  punteado, un fantasma rayado y un globo dicen día, hora (y médico); fuera del horario o en día cerrado se ponen rojos y no se
  suelta; aterriza con resorte y destello y queda resaltada mientras se guarda. Asa abajo para **estirar** la duración;
  arrastrar en un espacio vacío **dibuja** una cita nueva con su hora y duración. Esc cancela; en el celular se mantiene
  presionado. Cambio: en vez de pedir confirmación antes de guardar, se guarda y el aviso trae «Deshacer» (si choca con otra
  cita sí pregunta). La zona «suelta aquí para eliminar» sigue fuera (la papelera es una acción explícita).
- **Pendiente visual:** arrastre en la vista Mes, mantener la cita sobre ‹ › para cambiar de semana, zoom con Ctrl + rueda.
- **Pendiente:** la foto de la receta (`imagen_receta`) se sube cuando esté el almacenamiento de archivos; los avisos al crear
  (correo / WhatsApp) llegan con los recordatorios (agenda-4).
- Completar una cita con costo sin cobrar pregunta: completar sin cobrar o ir a cobrar (el cobro con asiento llega en agenda-3).

## agenda-5a (pedido de Carlos tras revisar en producción)
- [x] Vista Año como el CRM: «Calendario anual 2026» con ‹ ›, citas del año, citas del mes en curso y lo generado (en vivo,
      cada minuto); meses con inclinación 3D y brillo, mes en curso destacado, días que se levantan al pasar, puntos de
      estado, feriados y no laborables; «Resumen del año» (dona de estados, ingresos con métodos de pago y pendiente por
      cobrar, estudio más facturado y más frecuente, médico con más ingresos). API `resumen?desde&hasta`.
- [x] Bloques de cita: burbuja con la inicial del médico (su color); en Día, filas más altas con estudio, costo, médico,
      cobro (método o «por cobrar»), origen y asiento; al pasar el puntero se levantan con su sombra.
- [x] Feriados y días no laborables en Mes, Semana, Día y Año.
- [x] Pie interactivo (`#agLeyenda`): citas de la vista, barra por estado, chips con su número que resaltan (pasar) o
      fijan (clic) esas citas en el calendario; Festivo y No laborable resaltan esos días.
- [x] Zafacón: aparece grande al arrastrar una cita y se abre la tapa; al soltarla cae dentro y va a la papelera (con
      confirmación). En la computadora queda a mano en pequeño; al tocarlo abre la pestaña Agenda de la Papelera
      general (pap-5; antes listaba aquí las borradas).

## agenda-5b
- [x] Recibo de cierre completo en el panel lateral (agenda-cierre.js): períodos con ‹ Hoy ›, totales que cuentan hacia
      arriba y contra el período anterior, barra por método que filtra, bancos, gráfica por día o mes que entra al
      período, filtros y formato (monto por paciente, lista o desglose, nombres, elegir pacientes, ticket o carta),
      vista previa del recibo en vivo, copiar resumen, abrir e imprimir. Abre en el período de la vista que miras.
- [x] Cierre automático (hora, con montos, «este equipo es la caja»): guarda en `cierre_auto*` (permiso Configurar) e
      imprime solo el cierre del día una vez, con la Agenda abierta en la caja.
- [x] Botón «Resumen» (antes «Resumen del mes»): de la vista actual, emergente con resorte y cuatro tarjetas 3D que giran:
      facturado + métodos + pendiente por cobrar · completadas / canceladas / no vinieron · estudio más rentable ·
      médico con más ingresos y ticket promedio.

## agenda-5c
- [x] Reporte anual offline (`exportar-anual.php`): la misma plantilla HTML autocontenida del CRM (CSS, íconos y JS
      dentro, modo oscuro, KPIs, ingresos por mes, estudios, métodos de pago, médicos, calendario con intensidad que
      filtra y tabla paginada). Los datos vienen de `reporte_anual?anio` (PostgreSQL); la web arma el archivo y lo abre
      en una pestaña nueva o lo descarga. En «⋯ Más». Corregido: «8 vezes» → «8 veces».

## agenda-6a (revisión de diseño de Carlos)
- [x] Filtros y Resumen se abren por encima de las pestañas y del calendario (z-index de la barra).
- [x] Cierre de caja: sin scroll horizontal; el papel «sale de la impresora» con el borde de abajo arrancado (como el CRM).
- [x] Semana: hora y burbuja del médico en una línea; con poco ancho solo lo esencial (container queries).
- [x] Arrastre en Mes (a otro día, con globo, destino marcado, zafacón y rebote) y en Médicos (cambia el médico).
- [x] Médicos: bloque con el detalle (estudio, costo, cobro) y la impresora junto al nombre = cierre de ese médico ese día.
- [x] Hueco «+ 10:15 a. m.» al pasar el puntero (Día, Semana, Médicos) y rebote al soltar una cita (como Semana de Moxen).
- [x] Lista: cada paciente en su tarjeta. Header: sin botón de cita; en celular el reloj y el clima van en un emergente.
- [x] Editar cita: horarios con scroll sutil y descuento por estudio (migración 016; el descuento de la cita va sobre la suma).
- [x] Horario hasta las 8 p. m., feriados y domingos: se configuran en Configuración › Horarios y feriados (config-2) y la disponibilidad los respeta.

## agenda-4b — Pantalla TV de la sala (agenda-tv.php + agenda-tv-compartir.js)
- [x] Estilo en Tailwind (C-ag6, 2-dic): sin hojas propias; tokens y utilidades en `estilos/tokens-agenda-tv*.css`.
- [x] `/tv?t=<clave>` sin iniciar sesión (TV / tablet); `/tv` sin clave = vista previa con sesión y «Ver citas». Clave mala → aviso, nunca datos.
- [x] API `GET /api/tv`: solo lo que se configuró mostrar (iniciales / nombre y apellido / completo, estudio, médico, turno). Nunca teléfono, cédula ni correo.
- [x] Pasando ahora (el llamado más reciente primero, resaltado) y En espera por orden de LLEGADA con minutos de espera, máximo 8 + «N más», citas que faltan hoy.
- [x] Llamados de `agenda.sala_llamados` (los de «Pasar a atención» y «Volver a llamar»): aviso grande a pantalla completa + timbre + voz
      (texto `tv_voz_texto` con {turno} {nombre} {medico} {estudio}, repetir 1–3, velocidad), uno por uno; no se anuncia lo ya llamado al abrir
      ni lo de más de 150 s. Voz en español (es-DO → latina → España).
- [x] Activar sonido: toque u «OK» del control; «Seguir sin sonido». Pantalla siempre encendida (wake lock), cursor oculto, doble toque = pantalla completa.
- [x] Fuera de horario (`tv_fuera_horario`) y sala vacía: «Cerrado · abrimos …» con horarios, pausa y feriados (agEstadoAhora).
- [x] Ventana «Pantalla para la sala» en la Agenda: enlace, QR local, Copiar, Abrir, Correo, WhatsApp, Compartir, Cambiar enlace (invalida el anterior) y
      «Probar sonido» (llamar_prueba). Crear/cambiar/ver el enlace: «Configurar el sistema»; los demás la abren con su sesión.
- Mejora: tipografía y fondo con el acento de Personalizar, entradas animadas y ondas del llamado (respeta «reducir movimiento»).
- Pendiente para Configuraciones: editar las claves tv_* (título, mensaje, modo de nombre, voz, refresco, logo).

## agenda-4c — Estudios PACS al completar y resumen diario al administrador
- [x] `pacsAutoCrearEstudiosDesdeCita`: al **completar** una cita con paciente y al **vincular** su paciente (Agenda o Pacientes), cada estudio cuyo
      ítem tiene subcategoría con modalidad PACS (ECO, RX, TAC, RMN, OTR) crea su estudio en `pacs.estudios` («solicitado», MOD-AÑO-000001).
      Idempotente por (cita, ítem); el aviso del cambio de estado dice qué números se crearon. Si algo falla, el estado se guarda igual.
- Mejora: el número se reserva con candado por prefijo (dos personas a la vez no repiten número).
- [x] Resumen diario al administrador (`apiResumenDiarioAdmin`): citas confirmadas de hoy por correo, WhatsApp y/o SMS con las plantillas
      `admin_digest_*`; una vez al día desde `admin_digest_hora`, en la tarea programada `/api/cron/agenda` y solo con los envíos de Ecognia encendidos.
      «Enviar de prueba ahora» en Avisos › Canales (Configurar el sistema; no cuenta como el envío del día).
- El cierre de caja automático quedó en agenda-5b.

## agenda-6b — Correcciones de Carlos (emergentes, barra, impresoras, origen web, KPIs)
- [x] Emergentes hacia el CENTRO en todas las resoluciones (`kit/popCentro.ts`): Resumen, Filtros y el menú ⋯ (y todo menú del kit) abren
      hacia el lado del centro, nunca hacia el menú lateral; en una capa propia encima del menú, sólidos (sin vidrio) y, en celular, como hoja inferior.
      Las tarjetas del Resumen ya no se inclinan (siguen girando al tocarlas).
- [x] Barra de herramientas en un solo contenedor con grupos separados por una línea fina (atajos · Resumen y ⋯ · búsqueda y Filtros); lo que no
      cabe baja alineado a la DERECHA y el grupo que abre fila no lleva línea.
- [x] Impresora del cierre de caja: en Día, Semana y Mes (junto al título, imprime el cierre de ese período) y en «Atendidas» de la Sala (hoy).
- [x] Origen como el CRM (origenBadge): insignia Web / Admin en Día, Semana, Médicos, Mes (solo web), Lista, Sala, tarjeta y detalle;
      filtro «Web (página) / Admin (CRM)»; conteo Web / Admin en el Resumen.
- [x] Reservas desde la página web (php/procesar-cita.php) → `POST /api/publico/cita`: reCAPTCHA, dominios de `WEB_RESERVA_ORIGENES`,
      5 envíos por IP cada 10 min, campo trampa, mismas validaciones (nombre, estudio, correo, teléfono, fecha y anticipación, día laborable,
      tope del día), origen «web», estudio del `item_id`, aviso al paciente y al administrador (correo / WhatsApp). Redirige a `WEB_RESERVA_EXITO?id=`
      con formulario normal o responde JSON. `GET` = servicios para el selector de la web.
      Pendiente: la imagen de receta se anota en el mensaje (Ecognia aún no guarda archivos). La web sigue enviando al CRM hasta el corte.
- [x] KPIs de la franja (citas hoy, sigue, inasistencia, promedio, más pedido) como fichas sutiles con ícono.

## agenda-6c — Correcciones de Carlos (cierre igual al CRM, formatos, encabezado, exportar)
- [x] Recibo de cierre **idéntico a agenda-cierre.php** (`cierre/recibo.ts`): membrete, título, período, «Solo: …», «Sin nombres», selección manual,
      «C-AAAAMMDD · fecha · usuario que imprime», pacientes en **negrita** agrupados por día (o mes) con su método y «> banco», POR MES con barras,
      POR MÉTODO DE PAGO, doble línea, «Citas facturadas» y **TOTAL abajo**, el pie y el botón **Imprimir** (se oculta al imprimir).
- [x] Tres formatos de impresión: **Ticket** (58/80 mm de Configuraciones), **Media carta** (nuevo) y **Carta** (detalle en dos columnas). La vista
      previa se dibuja al tamaño real del papel (escalada para caber) y «Abrir» / «Imprimir» usan el mismo @page. El formato, el monto y el detalle
      se recuerdan en el navegador y los usan también la impresión directa (impresoras de las vistas y de Médicos) y el cierre automático.
- [x] Pestañas Día · Semana · Mes · Año · Rango del cierre con el texto centrado en todas las resoluciones.
- [x] Encabezado: título, **fecha de hoy** («Lunes, 16 de noviembre de 2026», como agenda.php) y «Nueva cita» siempre en la misma línea; los KPIs debajo.
- [x] **Exportar o imprimir** (menú ⋯) completo, como el menú Exportar del CRM: rango (por defecto el de la vista) con los filtros activos;
      **PDF** (exportar-pdf.php: carta horizontal o vertical, columnas a elegir, total de confirmadas + completadas, fecha de generación, pie del centro),
      **Excel (CSV)** (el CRM apuntaba a un exportar-excel.php que no existe: aquí sí descarga) e **Imprimir vista actual** vertical u horizontal.
- [x] Enlaces directos como agenda.php: `/agenda?cita=ID` (abre el detalle y su día), `?nueva=1&fecha=&hora=` y `?paciente_id=ID` («Nueva cita» con el
      paciente puesto). Historia clínica ya enlaza a la Agenda de Ecognia (Agendar, Abrir en la Agenda). La Agenda ya no tiene ningún botón que abra el CRM.

## Ajustes de Carlos (20-nov-2026)
- **«+ hora» al pasar el puntero:** la pista empieza a la derecha de las citas que ocupan esa franja (nunca queda debajo
  de una); sin espacio, es una pastilla compacta encima. La hora del puntero se marca además en la columna de horas.
- **Semana y Mes:** el encabezado muestra lo facturado y las cobradas, completadas, confirmadas, canceladas e
  inasistencias del período (en Mes, solo los días del mes).
- **Vista Lista:**
  - Fechas rápidas: Hoy, 7 días, Este mes, o Desde y Hasta. «Hoy» del encabezado también deja solo hoy.
  - Filtros: estados (varios a la vez, con su conteo), pago, método de pago, origen, estudio y médico.
  - Las fichas de lo aplicado se quitan con su ✕; «Limpiar» quita todos.
  - «Imprimir lista» imprime lo filtrado en carta, con sus totales.
  - Total general y facturado de lo filtrado en el encabezado.
  - La `<table>` que marca `auditar-kit` es la del impreso, no de la pantalla.
- **Recibo de cierre en modal emergente** (como el CRM), con el ícono de recibo:
  - La vista previa tiene su columna, sin scroll horizontal.
  - El selector Ticket / Media carta / Carta es el del CRM (`ag-cz__fmt`).
  - En «Elegir pacientes» cada cobro va en su contenedor.
- **Sin brillo circular** al pasar el mouse en el Resumen y en la vista Año.
- **Pantalla TV:** la marca Ecognia con su punto de luz (el destello se repite cada 25 s). La voz con ElevenLabs o un
  motor de GitHub queda para Configuraciones (`docs/plan-modulos-nuevos.md` §6).

## agenda-6d — Ajustes de Carlos (20-nov-2026)
- **Sello «VALIDADO» en la impresión del cierre:** ya no flota sobre el recibo (tapaba el TOTAL). Va dentro del recibo, en su
  propio espacio bajo el TOTAL: centrado, girado −4°, translúcido (azul en pantalla, negro en papel térmico) y con la fecha,
  hora y quién validó. En la vista previa cae animado al pulsar «Imprimir» y la vista se lleva hasta él; lo impreso (también
  el cierre automático) sale con el mismo sello (`cierre/recibo.ts` · `.rc-sello`).
- **Vista Lista, barra de filtros:** dos filas (fechas rápidas + rango en una sola pieza + conteo + «Más filtros» +
  «Imprimir lista»; y los estados en una tira que se desliza en celular). Pago, método, origen, estudio y médico van en
  «Más filtros», plegado, con etiqueta visible y su contador (se abre solo si alguno está aplicado).
- **Método de pago** en cada fila de la Lista (método · caja o banco de destino, como el CRM) y en la lista impresa.
- **Lista impresa:** las canceladas y las que no se presentaron salen **tachadas** (como en Word), en gris.
- **«Copiar resumen»** fallaba con «No se pudo copiar» porque el sitio se abre por http (el portapapeles del navegador solo
  existe con HTTPS). `lib/portapapeles.ts` copia con un respaldo; se usa en todo Ecognia (8 botones de copiar).
- **Tareas en la Agenda (22-nov-2026, como `agenda-tareas.js`):** fila «Tareas» bajo la cabecera en Día y Semana (hasta 3 por
  día y «+N tareas»), 1–2 chips por día en Mes (1 si el día tiene 3 citas o más) y el bloque plegable «Tareas del período» en
  Lista. Cada chip: círculo para completar/reabrir con «Deshacer», hora, título y categoría; solo con permiso de Tareas.
- **Cabecera:** KPIs en blanco sutil con degradado atenuado; la fecha junto al título sin contenedor; se quitó «Promedio por cita».
- **Reporte anual offline:** reparado (la pestaña quedaba «cargando» por la CSP; ver `apps/api/next.config.ts`). Corregido
  también el nombre del paciente, que salía con el del médico (no se replica: era un choque de columnas en la consulta).
- **Citas del día en ventana (Carlos, 2-dic-2026):** en Semana (encabezado del día), Mes (número del día y «+N más») y Año
  (cada día) se abre una ventana con todas las citas del día en tarjetas: hora, estado, paciente, estudios, médico, monto y
  si se cobró; arriba el total general, lo facturado y el conteo por estado. Tocar una tarjeta abre su detalle; «Abrir el
  día» lleva a la vista Día (lo que antes hacía el clic). Respeta los filtros de la Agenda (`DiaCitas.tsx`).
- **Muchas citas a la vez (prueba con 60 en un día):** los carriles de Día, Semana y Médicos se calculan con el ancho real
  de la columna (unos 72 px por cita; 220 px para el modo con detalle). Las que no caben se juntan por franja en una
  pastilla «+N» en la franja libre de la derecha, que abre la ventana del día (`vistas/pila.ts`). El Mes ya mostraba 3 y
  «+N más». Antes, con 60 citas, la columna de la Semana quedaba en tiras ilegibles de una letra.
- **Impresora del cierre:** en el celular va en la misma línea que «Facturado», a la derecha (Día, Semana y Mes).
- **Ventana «Nueva cita» (2-dic, propuesta B de Carlos):** dos columnas. A la izquierda paciente, estudios y opciones
  (seguro, repetir y notas y avisos, cada una plegable y con su estado a la vista). A la derecha, fija al desplazar,
  «Cuándo» (médico, fecha, hora en 12 h, «Primer hueco libre» con sus otras opciones y los horarios libres por mañana
  y tarde) y el resumen con el paciente y la fecha y hora en una sola línea. En el celular baja en orden paciente,
  cuándo, estudios, opciones. Se conservan todas las funciones: duplicados, lector de cédula, cédula válida, seguro con
  cobertura y autorización, repetir con «Ver fechas», sobrecupo con permiso, lista de espera, Ctrl+Enter, doble envío
  y modo editar. **Error corregido:** los calendarios y listas de shadcn se abrían detrás de los modales del kit
  (z-50 frente a z-9700) y su Esc cerraba también la ventana.
- **Ventana «Cobrar» y «Corregir el cobro» (2-dic):** piezas del kit. Arriba el total en grande con los estudios y lo que
  cubre la ARS. Debajo, el método de pago en opciones con su ícono, la cuenta en la lista del kit y la factura con su
  interruptor, vendedor y sucursal. Al corregir: fecha (no deja una futura) y hora en 12 h del kit, y el motivo. Se
  conservan todas las funciones: el aviso de paciente duplicado al cobrar, el turno de caja obligatorio, la factura con
  NCF, el recibo, y los avisos del asiento y de la factura.

## Pendientes (Carlos, 2-dic-2026)
- [x] **Cita con estudios de varios médicos** (Carlos, 3-dic-2026: propuesta 1). Sigue siendo una sola cita, con un
  cobro y su lista de estudios (cada uno con su médico); el cierre de caja reparte el dinero por médico. En la pestaña
  Médicos, la tarjeta de cada columna muestra solo los estudios de ese médico, su monto y «+N» por los de los demás
  (`estudiosDe` en `util.ts`); el detalle y el globo de ayuda muestran todos. La disponibilidad no cambia. Descartada la
  propuesta 2 (estudios en tramos seguidos por médico).

## Revisión impecable final (2-dic-2026)
Aprobada por Carlos (1–6) y aplicada; detalle en `docs/revision-impecable.md` › «Agenda · revisión final de la fase C».

## CSS viejo retirado (3-dic-2026)
Se borraron `kit/estilos/modulos/agenda.css` y `kit/estilos/ecovita/agenda*.css`: la Agenda queda solo con Tailwind y
el kit. Error del CRM corregido de paso: la impresión de la vista salía en blanco por reglas de impresión globales de
Contactos y Contabilidad (`body * { visibility: hidden }`), que ahora se limitan a su propia página.

## Papelera en celular y tablet (3-dic-2026, opción 1 de Carlos)
El zafacón flotante tapaba la franja libre de la rejilla. En pantallas de menos de 64rem o táctiles solo aparece mientras
se arrastra una cita (y espera la animación de caída al soltar); las citas borradas hoy se abren desde «⋯ › Borradas hoy»
en una ventana del kit. En escritorio queda igual.

## Parte B · M0 · Línea base de Agenda y Tareas (24-dic-2026, `docs/plan-ui-por-modulo.md`)

Agenda y Tareas pasan juntas por las fases M0 a M7 (orden del plan, después de Nómina e Inicio). Medido en local con datos
ficticios (`tools/auditoria/levantar.sh`, 18 citas de muestra, superadmin):

| Medida | Agenda | Tareas |
|---|---|---|
| Clases `ck-*` escritas en los TSX | 104 (botones `ck-btn` en enlaces, `ck-tag`, `ck-hint`, filtros `ck-label`/`ck-select`, cabecera `ck-page`/`ck-header`) | 40 (formulario `ck-field`/`ck-input`/`ck-select`, cabecera) |
| Hojas CSS propias | 0 | 587 líneas: `kit/estilos/ecovita/tareas*.css` (236), `modulos/tareas/semana/*.css` (347), `kit/estilos/modulos/tareas.css` (4) |
| `style={{}}` | 42 (13 en `vistas/Rejilla.tsx`: posición de los bloques en la rejilla) | 6 |
| `auditar-kit` | 100 % | 80 % ✗ (pestañas propias en `Bandeja.tsx`) |
| Capturas 390 y 1440, claro y oscuro, normal · vacío · error | sin página más ancha; saltos 0–0,04 (Agenda 390 claro) | sin página más ancha; saltos ≤ 0,016 |
| axe | contraste: 8–12 nodos | contraste: 15 nodos; región con scroll sin foco (390) |
| Estado «error» (la API responde 500) | se queda en el esqueleto, sin «Reintentar» | igual |
| `medir.cjs` (perfil modesto, mediana de 3) | esqueleto 3 684 ms · título 3 815 · listo 5 991 · **905 KB (2.ª 1 125)** · cambio 917 ms · saltos 0,009 · 28 fps · largas 328 ms | esqueleto 2 426 · título 2 518 · listo 2 646 · 462 KB (2.ª 33) · cambio 653 ms · saltos 0 · 25 fps · largas 239 ms |

Frente a la línea base del 8-dic, Agenda tarda 497 ms más en mostrar el título y pesa 262 KB más. Capturas de antes en
`/mnt/project-files/agenda-m0/`.

Lo que entra en las fases siguientes:
1. **M1.** Cero `ck-*` escritos en los dos módulos; la hoja vieja de Tareas a Tailwind y borrada; `Bandeja` con la pieza
   de pestañas del kit; los `style={{}}` que no son una posición calculada pasan a clases.
2. **M4.** Agenda es la pantalla más pesada medida hasta ahora: revisar por qué la segunda visita vuelve a bajar 1,1 MB y
   qué se puede cargar después de pintar. En los dos módulos, el estado de error tiene que salir del esqueleto con
   «Reintentar».
3. **M6.** Contraste de los textos pequeños (axe) y la región con scroll de Tareas en el celular.

## Parte B · M1 a M7 de Agenda y Tareas (24/25-dic-2026)

| Fase | Qué quedó |
|---|---|
| M1 | Tareas: las 8 hojas viejas (587 líneas) pasaron a utilidades en `estilos/tokens-tareas*.css` y se borraron; `Bandeja` con `PestanasGoo`; `ModalTarea` con las piezas del kit. Agenda: cero clases `ck-*`/`hc-*`/`eco-esqueleto` escritas y sin la hoja de Historia: `Pagina` y `CabeceraPagina`, `BotonEnlace`, `Insignia`, `NotaCampo`, `Tarjeta`, `Cargando`, `FalloLinea`, `Buscador` y `Seleccion` en los filtros (la lista no cierra el panel). Kit nuevo: `Cargando`, `hayCapaAbierta`, `CajaBusqueda`. Capturas iguales a M0. |
| M2 | Barras y leyendas del cierre con la paleta de Personalizar (`usePaleta().series`, sin colores fijos); cifras del recibo, el PDF y la impresión en es-DO; la dona del resumen anual dice cuántas citas hay de cada estado. |
| M3 | `citaSchema` y `esperaSchema` en shared, usados por la pantalla y por la API: teléfono de 10 a 15 dígitos, cédula con su dígito verificador, correo y estudio. Nueva cita y lista de espera muestran el error bajo cada campo y llevan el foco al primero; «Cancelar» pregunta si hay cambios; un solo envío. La API rechaza montos negativos con su motivo. `tareaSchema` para Tareas. Pruebas en `packages/shared/test/agenda-cita.test.ts`. |
| M4 | Si las opciones de la Agenda o la bandeja de Tareas no cargan, se ve el error con «Reintentar». Modales y paneles se bajan al abrirlos. |
| M5 | Errores que dicen qué falló y qué hacer; botones con su objeto («Ver factura», «Imprimir recibo», «Copiar enlace»); a. m./p. m., «No se presentó» y «Correo» en el PDF y el ticket; «sin conexión» en vez de offline. |
| M6 | axe sin hallazgos en los dos módulos (390 y 1440 px, claro y oscuro); el calendario de Tareas se enfoca y se mueve con el teclado; 240 px sin desborde. |
| M7 | `auditar-kit` 100 % en los dos; probador de botones y guardián de espaciado; `npm run verificar` en verde. |

Medida final (`medir.cjs`, perfil modesto) frente a M0:

| | Agenda M0 → M7 | Tareas M0 → M7 |
|---|---|---|
| Esqueleto / título / listo | 3 684 / 3 815 / 5 991 → 3 310 / 3 486 / 5 922 ms | 2 426 / 2 518 / 2 646 → medida del cierre en el PR |
| Peso de la página (gzip) | 89 → 64 KB | 20,6 → 18,6 KB |
| Segunda visita | 1 125 → 65 KB | 33 → 24 KB |
| Cambio de vista | 917 → 733 ms | 653 → 620 ms |

Propuestas a Carlos (aprobadas el 24-dic, ver «Cierre visual»): área apilada por
canal y mapa de calor día × hora (GRA-003), barras del reporte sin conexión (GRA-004), dona del resumen anual con la pieza
del kit (GRA-005), «Cancelar» → «Cerrar» en el pie de los modales (TXT-016), «Admin» → «Personal» en la cita (TXT-025),
«Facturado» frente a «Cobrado» (TXT-026), «Zafacón» (TXT-027), «Turno» (TXT-028), «Completar» frente a «Marcar hecha»
(TXT-029) y «hueco» → «horario libre» (TXT-030).

### Cierre visual (Carlos, 24-dic-2026: «Sigue» = «Aplicar todo lo propuesto»)
- **Gráficas:** el cierre de caja suma «Cobrado por método» (área apilada del kit) y «Cuándo se cobra» (mapa de calor
  día × hora con 2D · 3D y burbuja), calculados con los cobros marcados del cierre, sin API nueva (GRA-003). Las barras del
  reporte sin conexión muestran la cifra sobre cada mes, se alcanzan con el teclado y toman los colores del reporte
  (GRA-004). La dona del resumen anual usa `Grafica` del kit, en un archivo aparte para que Chart.js baje solo en la
  vista Año (GRA-005).
- **Términos:** «Personal» en vez de «Admin» o «Personal (Ecognia)»; «Cobrado» lo que entró en caja y «Agendado» el
  valor de las citas confirmadas o completadas; «Papelera» en vez de «Zafacón»; «Marcar hecha» también en la casilla de
  la tarea dentro de la Agenda; «Primer horario libre»; «Cerrar» en el pie de los modales de cita, cobro, espera y tarea
  (no se confunde con «Cancelar la cita»); al salir con cambios, «¿Descartar los cambios?» igual en todo. «Turno» se
  queda: «turno de caja» es el término de Caja y Ventas en todo el CRM (TXT-028).
- **Espaciado:** 48 px táctiles en las herramientas de la Agenda y en `Fecha`, `Hora` y `Seleccion` del kit (todo el
  CRM); secciones del panel lateral con `p-4` (kit); cifras de Tareas `p-4 gap-4`; escala 8/16/24 en la cita, la lista de
  espera, el panel de filtros, la tarjeta de la cita y la bandeja (ESP-001…020).
- **Probador de botones (PR #552):** Escape cierra Filtros, la vista Lista sin flechas que movían la fecha, `?vista=` se
  lee al cargar y el PDF lleva el rango en el nombre. Quedan: «Quitar de la lista» sin confirmar (BTN-004) y `hace()`
  depende de la hora del navegador (BTN-008, kit).
