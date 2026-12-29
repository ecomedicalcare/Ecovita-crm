# Auditoría de seguridad · Agenda y superficies públicas (29-dic-2026)

Alcance: `app/api/agenda/[accion]`, `modulos/agenda/**`, `/api/publico/{cita,mi-cita,recepcion,meta,volante}`, `modulos/recepcion/**`,
`/api/tv` y `modulos/agenda/tv/**`, web `modulos/reservar/**`. Referencias: `docs/seguridad.md` y OWASP API Top 10 (2023).

**Cómo se verificó:** solo lectura del código. En este entorno no hay API ni PostgreSQL corriendo (ni `.env`), así que **nada está marcado
PROBADO** salvo `npm run revisar-rutas` → «✓ 180 rutas de la API: todas protegidas o públicas a propósito». Cada hallazgo se confirmó
leyendo las líneas citadas. No se usaron datos de pacientes.

**Multiempresa:** las tablas de la Agenda no llevan `empresa_id` (una sola clínica), así que el IDOR «entre empresas» no aplica. El riesgo
real es el IDOR «entre permisos»: con solo `puede_ver_citas` se llega a datos que otros módulos protegen con otro permiso.

## Importante

### SEG-AG-001 · Reporte anual: exportación masiva sin bitácora y sin «Ver facturas» (API3/API5)
- `apps/api/src/app/api/agenda/[accion]/route.ts:58` (`reporte_anual`) → `apps/api/src/modulos/agenda/reporteAnual.ts:9-36`.
- Devuelve **todas las citas del año** con nombre, cédula/pasaporte, estudios, costo, médico, método de pago y cuenta de destino. Solo pide
  `puede_ver_citas` (el de la ruta). No llama a `registrarLog` ni pide `puede_ver_facturas`. `exportar.ts` sí registra, y `produccion.ts:28`
  pide «Ver facturas» para los montos.
- Ataque: un usuario de recepción con «Ver citas» llama `GET /api/agenda/reporte_anual?anio=2026` (y otros años, del 2000 al 2100) y se
  lleva el padrón de pacientes con sus documentos e ingresos. No queda rastro: incumple «Exportaciones registradas en la bitácora».
- Arreglo: `exigir(puede(q,'puede_ver_citas') && puede(q,'puede_ver_facturas'))` (o un permiso de exportar) y
  `log(q,'exportar_reporte_anual','… N citas del año Y',p)`. Pasarle `q` y `peticionDe(req)` desde la ruta. Agregar la prueba.

### SEG-AG-002 · Fichas de pacientes por id con solo «Ver citas» (API1 BOLA / API3)
- `route.ts:72` (`pacientes`) → `apps/api/src/modulos/agenda/pacientes.ts:23`: con `?id=N` devuelve la ficha (documento, teléfono, correo,
  dirección, nacimiento, sexo, nacionalidad, última cita y total) de **cualquier** paciente. No pide `puede_ver_pacientes` (que `leer.ts:49`
  sí distingue en la pantalla).
- `route.ts:73` (`seguros`) → `segurosDe(paciente)`: lo mismo con los seguros del paciente.
- Ataque: recorrer `GET /api/agenda/pacientes?id=1…N` y bajar todo el registro de pacientes, sin tope y sin bitácora.
- Arreglo: con `id`, exigir `puede_ver_pacientes`, o limitar a pacientes con cita visible (`EXISTS agenda.citas … paciente_id = :id`).
  Con `q`, mantener la búsqueda de 10 filas, pero devolver la dirección y el nacimiento solo con `puede_ver_pacientes`. Lo mismo para `seguros`.

### SEG-AG-003 · Montos de la Agenda sin «Ver facturas» (rompe la decisión 5) (API5 BFLA)
- `route.ts:62` (`resumen`) → `apps/api/src/modulos/agenda/resumen.ts:13-58`. Da lo facturado, lo cobrado, lo pendiente, los métodos de
  pago, los estudios con su ingreso y el **médico que más factura con su ingreso**. Con `?medico=N`, da los montos de ese médico.
- `kpis` (`leer.ts:107`, «ingreso promedio» del mes) y `cierre` (`cierre.ts:38`, el dinero por método con los nombres) también piden solo
  «Ver citas».
- Ataque: un usuario sin «Ver facturas» saca la producción de cada médico con `GET /api/agenda/resumen?desde=2026-01-01&hasta=2026-12-31&medico=7`.
  Es justo lo que `produccion.ts:28` («decisión 5: los montos por médico piden Ver facturas») quería evitar.
- Arreglo: en `resumen`, sin `puede_ver_facturas`, poner los campos de dinero en `null` (y `medico_top.ingreso`, `estudios[].ingreso`) o
  rechazar el `medico`. Que Carlos decida si `cierre` sigue abierto a recepción (si es a propósito, dejarlo escrito en la ficha).

### SEG-AG-004 · El precio de cada estudio lo decide el navegador, y el descuento no pide permiso (API6 / API3 mass assignment)
- `apps/api/src/modulos/agenda/guardar.ts:35-45`: `costo` (bruto), `cobertura` y `descuento_*` de cada estudio salen del cuerpo. Solo se
  revisa que no sean negativos y que el porcentaje no pase de 100. En la línea 49 se lee `finanzas.items` solo para la duración y el
  recurso, **nunca el precio**. Igual en 68-70 con el descuento global.
- Ataque: alguien con `puede_crear_citas` manda `POST /api/agenda/guardar` con `estudios:[{item_id: 12, costo: 1}]` (o
  `descuento_tipo:'porcentaje', descuento_valor:100`) y después cobra. El ingreso se pierde y solo queda `descuento_por` cuando hay
  descuento. Un precio rebajado sin «descuento» no deja ninguna marca.
- Arreglo: tomar el precio del catálogo (`finanzas.items.precio`) cuando hay `item_id`. Aceptar otro precio u otro descuento solo con un
  permiso (por ejemplo `puede_aplicar_descuentos` / «Cambiar precio») y dejar en el historial el precio de catálogo y el aplicado.

### SEG-AG-005 · Pantalla TV: enlace eterno que publica nombre y estudio de los pacientes a cualquiera (API2 / API3)
- `apps/api/src/app/api/tv/route.ts:15-23`, `apps/api/src/modulos/agenda/tv/enlace.ts:37-58`, `tv/estado.ts:131-176`.
- `tv_token` (128 bits, bien comparado) **no vence**, no tiene límite de peticiones y su uso no queda en ningún registro. Por defecto
  muestra `nombre_apellido` y `tv_mostrar_estudio = true`. El estudio revela la condición de salud, que es un dato clínico.
- Ataque: el enlace `/tv?t=…` queda en el historial de la tablet, en una foto de la pantalla o en un chat del personal. Desde fuera de la
  clínica, quien lo tenga consulta durante meses quién llegó, a qué hora y para qué estudio. El panel modo TV del dashboard
  (`docs/seguridad.md`, dash-6) sí vence en 4 h a 7 días.
- Arreglo: guardar el token con su vencimiento (o su huella SHA-256, como la tableta de ponche), con caducidad configurable y renovación al
  iniciar la pantalla. Agregar `frenar('tv', ip, …)`, opcionalmente restringir el uso a las IP de la sede, y poner por defecto las
  `iniciales` y el estudio apagado. Documentarlo en `docs/seguridad.md`.

### SEG-AG-006 · Reserva pública: se pueden agotar los turnos (API4 / API6)
- `apps/api/src/modulos/agenda/web/reserva.ts:118-159` y `app/api/publico/cita/route.ts:40`. Con la v2 y una hora elegida, la cita queda
  **confirmada** y ocupa el turno (res-7). El único freno es 5 envíos cada 10 min **por IP**, más el captcha. No hay tope por teléfono,
  documento o correo, ni un límite global de reservas web por día.
- Ataque: con un servicio de resolución de captcha y unas cuantas IP (o un /64 de IPv6, ver SEG-AG-010), un tercero llena con nombres
  falsos los turnos de los próximos `max_booking_days` hasta el `max_citas_dia`. La agenda real queda sin huecos y recepción tiene que
  borrar a mano.
- Arreglo: tope por teléfono y por documento (por ejemplo, 2 citas futuras activas con el mismo dato), un cupo de reservas web por día (un %
  del tope), y que la reserva web quede `pendiente` si el teléfono no tiene citas anteriores (o confirmar por enlace al correo). Alertar a
  recepción si llegan más de X reservas web en una hora.

## Mejora

### SEG-AG-007 · El formulario manda correos de la clínica a cualquier dirección con texto libre
- `reserva.ts:169-189` (`avisarCreacion` y aviso a la administración). `email`, `nombre` (120) y `mensaje` (2000 / 500) los elige el
  visitante. El HTML va escapado (`correo-dibujar.ts:41-44`, `plantillas.ts:28`), así que no hay XSS, pero sí **contenido inyectado**.
- Ataque: `nombre: "Su pago falló, entre en dominio-falso.example"` con el correo de la víctima. El mensaje sale del SMTP de la clínica, con
  su marca y su firma DKIM: phishing y desgaste de la reputación del dominio.
- Arreglo: en la confirmación web usar solo el primer nombre (o «Paciente»), quitar URLs y dominios del nombre, y limitar los correos por
  dirección de destino (por ejemplo, 3 al día).

### SEG-AG-008 · «Mi cita»: el código no caduca ni se revoca y comparte la clave con el JWT
- `apps/api/src/modulos/agenda/web/enlace.ts:10-27`: HMAC de `mi-cita:<id>` con `JWT_ACCESS_SECRET`, truncado a 128 bits y comparado en
  tiempo constante (bien hecho). Lo que falta:
  - no hay forma de anular un enlace filtrado (por ejemplo, un correo reenviado);
  - rotar el secreto del JWT tras un incidente invalida todos los enlaces, y al revés;
  - no hay tope de cambios por cita: con 10 cambios cada 10 min por IP, quien tenga el enlace puede mover la cita una y otra vez y
    disparar correos (`miCitaAcciones.ts:80-128`).

  `motivoBloqueo` acota el daño a las citas futuras no pagadas.
- Arreglo: una clave propia (`MI_CITA_SECRET` o una derivada con HKDF), una versión por cita en el mensaje firmado (`mi-cita:<id>:<v>`, que
  se sube al cancelar o al reenviar el enlace) y un máximo de 3 cambios por cita.

### SEG-AG-009 · `/api/publico/cita` lee el cuerpo sin `leerObjeto`
- `app/api/publico/cita/route.ts:41`: `req.formData()` / `req.json()` sin tope propio (solo el de 15 MB del middleware). Acepta un `File`
  (`imagen`) que se carga entero en memoria y se descarta. `docs/seguridad.md` (seg-eco) pide `leerObjeto`/`leerTexto` en toda ruta
  pública. Lo mismo en `publico/volante/route.ts:25` y en `mi-cita/route.ts:28` (`req.json()`).
- Mitigado en parte porque `frenar` va antes de leer.
- Arreglo: un tope de ~64 KB para la reserva (el formulario no sube la imagen, solo avisa) y `leerObjeto` en `mi-cita` y `volante`.

### SEG-AG-010 · Los límites por IP no agrupan IPv6
- `modulos/agenda/web/publico.ts:46` usa la IP completa (`lib/ip.ts:33-43`). Con IPv6, cada dirección de un /64 cuenta aparte, y un
  atacante tiene 2^64. Afecta a la reserva, a «Mi cita», a la recepcionista y a «Que me llamen».
- Arreglo: en `frenar`, normalizar IPv6 a su prefijo /64 (o /56) antes de construir la clave.

### SEG-AG-011 · La bitácora de «Exportar citas» no guarda los filtros
- `apps/api/src/modulos/agenda/exportar.ts:35`: registra cuántas citas y el rango, pero no `estado`, `buscar` (puede ser una cédula),
  `medico` ni `origen`. `docs/seguridad.md` pide «cuántos y con qué filtros».
- Arreglo: añadir los filtros a la descripción, con `buscar` recortado o enmascarado.

### SEG-AG-012 · Recepcionista: cada pregunta pesa mucho y su estadística se puede falsear
- `modulos/recepcion/responder.ts:25` hace `configReserva()` (unas 15 consultas) en cada pregunta. `turnos()` (líneas 144-151) puede llamar
  a `semanaReserva` 3 veces (21 `disponibilidad`) y a `horasReserva` por cada día con huecos. Con 40 preguntas cada 10 min por IP (y
  SEG-AG-010), un atacante multiplica la carga de la base unas 30 veces por petición. No hay IA de pago: no hay costo, ni inyección de
  prompt, ni fuga de datos (las respuestas solo usan el catálogo, el horario y libre u ocupado).
- `reserva.ts:100`: `recepcion: true` lo marca el cliente y solo suma a las estadísticas (`anotarUso('reserva')`). Es datos falseables, no
  un riesgo de acceso.
- Arreglo: guardar `configReserva` en `cacheCorta` (es igual para todos) y limitar a 1 la búsqueda de semanas extra. Opcional: un límite
  global por minuto.

### SEG-AG-013 · Sin alcance por médico (decisión de Carlos)
- Ninguna lectura de la Agenda filtra por el médico que inicia sesión. Cualquiera con «Ver citas» ve todas las citas, notas y mensajes.
  Si un médico externo tiene cuenta, ve las citas de los demás.
- Arreglo (para proponer): un permiso «Ver solo mis citas» que agregue `medico_id = :yo` en `eventos`, `cita`, `buscar` y `exportar`.

## Bien resuelto (verificado en el código)
- Permiso por acción: cada escritura (`guardar`, `mover`, `eliminar`/`restaurar`, `cobrar`, `anular_cobro` con «Anular facturas»,
  `corregir_cobro` para admin o con su permiso, sobrecupo, serie, espera, avisos, cierre automático, TV) llama a `exigir(puede(…))` en el
  servicio. `papelera_hoy` y `por_revisar` vuelven vacíos si falta el permiso. Los extras del detalle (`detalleExtra.ts:11`) van por permiso.
- Cobros: transacción con `FOR UPDATE`. No se cobra dos veces ni con factura vigente en Ventas. La anulación pide motivo y queda en el
  historial y la bitácora. La corrección no acepta fechas futuras y rehace el asiento. Las escrituras son idempotentes (`idempotente`).
- SQL: todo va con parámetros (`:x`) a través de `lib/pg`. Los `LIKE` escapan `%`, `_` y `\`. No se encontró texto de fuera pegado a una
  consulta. `deleted_at IS NULL` está en las listas revisadas.
- Reserva pública:
  - CORS solo para `WEB_RESERVA_ORIGENES` y `revisarOrigen` en los POST;
  - `frenar` antes de leer el cuerpo, campo trampa y captcha (Turnstile o reCAPTCHA v2) revisado en el servidor: el host, la acción, que no
    tenga más de 125 s y que no se haya usado antes;
  - sin claves de captcha no se aceptan reservas en producción;
  - Zod (`ReservaWebSchema` / `ReservaV2Schema`) en el servidor, candado del día y tope diario en transacción;
  - las horas solo dicen libre u ocupada; el GET solo da el catálogo, el horario y las ARS (id y nombre).
- «Mi cita»: un código malo da 404 sin decir por qué; solo el primer nombre; `no-store`, `noindex` y `no-referrer`; no deja cambiar ni
  cancelar citas pagadas, facturadas o a menos de N horas; los cambios quedan en el historial y la bitácora.
- Recepcionista: sin LLM, todo por reglas. No consulta pacientes ni citas. Cuerpo de 20 KB máximo (`leerObjeto`) y Zod (300 caracteres).
  «Que me llamen» pide captcha, campo trampa y 3 cada 10 min, y crea una tarea interna. Lo que se guarda de lo que escribió la persona pasa
  por `limpiar` y se borra a los 90 días. La web pinta las respuestas como texto (no hay `dangerouslySetInnerHTML` en `modulos/reservar`) y
  los enlaces externos llevan `noopener noreferrer`.
- `/api/publico/meta`: HMAC-SHA256 de Meta, comparación por huella en tiempo constante y 1 MB máximo.
- Correos: las variables se escapan en las plantillas (`esc`/`h`), y el enlace del botón solo puede ser `http(s)`.
- TV: el token se compara en tiempo constante; solo quien tiene «Configurar sistema» lo ve o lo crea, y crearlo queda en la bitácora. Sin
  token, pide sesión con «Ver citas».
- `npm run revisar-rutas`: las 180 rutas están protegidas o son públicas a propósito (ejecutado).
