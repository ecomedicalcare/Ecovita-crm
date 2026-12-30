# Plan de avisos en tiempo real al celular (Carlos, 30-dic-2026)

Propuesta. Se construye solo lo que Carlos apruebe en el §7 (aprobación permanente del 25-dic para las propuestas, pero
estas decisiones cambian qué se manda fuera del CRM y cuánto cuesta, así que se le muestran primero).

## 1. Lo que pide Carlos

> «Crear y armar un plan de optimización del CRM que me permita en tiempo real en mi cel, ya sea por correo o WhatsApp,
> lo que se está facturando, cuánto pagó, método de pago, día, hora, nombre, y al final de la jornada laboral un cierre
> automático de caja desglosado: los que fueron con seguro médico, notas de crédito, ponche. Full automatización para un
> superadministrador y/o administrador, con opción de otorgar ese privilegio de forma selectiva: por ejemplo, la empleada
> de recursos humanos que lleva el ponche pueda ver en tiempo real quién llega, a qué hora llegó y a qué hora salió. Eso
> ayudaría a estar alerta de alguna irregularidad no autorizada del centro.»

En una frase: **el dueño (y quien él elija) se entera en el celular de cada cobro y de cada cosa rara al momento, y
recibe el cierre del día sin que nadie lo arme.**

## 2. Lo que ya existe y se reutiliza (no se rehace)

| Pieza | Dónde | Qué aporta |
|---|---|---|
| Canales correo, WhatsApp y SMS con 3 proveedores y cambio automático | `apps/api/src/modulos/comunicacion/` (`enrutar.ts`), `agenda/avisos/canales.ts` | El envío ya funciona y nunca rompe la acción que lo dispara; cada intento queda en `sistema.notificaciones_log` |
| Resumen diario al administrador (citas confirmadas) | `agenda/avisos/resumenDiario.ts` | Modelo del «una vez al día, a tal hora», por correo, WhatsApp y SMS |
| Tarea programada cada 30 min | `app/api/cron/agenda/route.ts` | Donde se cuelga el cierre del día y el reintento de avisos |
| Interruptor «envíos automáticos de Ecognia» | `ecognia_envios_automaticos` | Nada sale hasta el corte; este plan lo respeta |
| Caja por turno con totales por método (efectivo, tarjeta, transferencia, cheque, seguro, otro), esperado, contado, diferencia, tolerancia y aprobación | `ventas/caja.ts`, `ventas/cajaCierre.ts` | El cierre del día suma estos turnos, no recalcula nada |
| Cobros, anulaciones y notas de crédito | `ventas/cobros.ts`, `ventas/notaCredito.ts` | Los puntos exactos donde nace cada aviso de facturación |
| Ponche: marcas, avisos de tardanza, falta, jornada incompleta y reloj callado (en la campana, «sin correo ni WhatsApp por ahora») | `ponche/avisos.ts`, `ponche/hoy.ts`, `ponche/en-centro.ts` | Las reglas ya están; falta mandarlas fuera y verlas en vivo |
| Permisos `puede_*` con herencia | `packages/shared/src/permisos*.ts` | El «otorgar de forma selectiva» se hace con permisos nuevos, igual que el resto |
| Alertas del panel por gravedad | `tablero/alertas.ts` | Mismo criterio: solo se avisa de lo que la persona puede ver |

## 3. Lo que falta

1. **Al momento.** Hoy todo sale por la tarea de 30 min; un cobro debe avisar en segundos.
2. **Quién recibe qué.** Solo hay un destinatario fijo (el correo y el WhatsApp de la clínica). Falta que cada persona
   elija temas y canal, dentro de lo que su permiso le deja.
3. **Notificación al celular sin costo.** No hay avisos del navegador al celular (push).
4. **Cierre del día consolidado** con seguros, notas de crédito, anulaciones, descuentos y ponche en un solo informe.
5. **Reglas de irregularidad** con umbrales que el dueño ajuste.
6. **Asistencia en vivo** para Recursos Humanos sin darle la gestión completa del ponche.

## 4. Cómo funciona (diseño)

### 4.1 Suscripciones y privilegio selectivo

- Tabla nueva `sistema.avisos_suscripciones` (usuario, tema, canal, frecuencia, horas de silencio), con migración
  `sql/pg/NNN-avisos.sql`.
- **Temas** y el permiso que piden (grupo nuevo «Avisos al celular» en el catálogo):

| Tema | Permiso nuevo | Hereda de |
|---|---|---|
| Cobros y facturas (monto, método, hora, paciente, cajero) | `puede_avisos_cobros` | `puede_ver_facturas` |
| Anulaciones, notas de crédito, descuentos y precios cambiados | `puede_avisos_anulaciones` | `puede_ver_facturas` |
| Caja: turnos abiertos, diferencias, cierre del día | `puede_avisos_caja` | `puede_ver_finanzas` |
| Asistencia en vivo: quién llegó, a qué hora entró y salió | `puede_ver_asistencia_vivo` | (propio: no pide gestionar el ponche ni ver la nómina) |
| Irregularidades del ponche (tardanza, falta, marca corregida, fuera de horario) | `puede_avisos_ponche` | `puede_ver_asistencia_vivo` |
| Seguridad: permisos cambiados, borrados para siempre, entrada fuera de horario o desde un equipo nuevo | `puede_avisos_seguridad` | `puede_ver_logs` |

- El superadministrador lo tiene todo; a los demás se les da en Usuarios › Permisos, uno por uno. Ejemplo de Carlos: la
  encargada de Recursos Humanos recibe `puede_ver_asistencia_vivo` y `puede_avisos_ponche`, y nada de dinero.
- Cada persona ve sus avisos en **Perfil › Avisos**: qué tema, por qué canal y con qué frecuencia; puede silenciarlos,
  pero no pedir uno que su permiso no da. El teléfono se verifica con un código antes del primer WhatsApp.
- Configuración › Notificaciones › **Avisos al equipo**: el administrador ve quién recibe qué y ajusta los umbrales (§4.5).

### 4.2 Que el aviso salga al momento sin frenar la caja

- Patrón «bandeja de salida»: el cobro (o la nota de crédito, o la marca del ponche) escribe una fila en
  `sistema.avisos_cola` **dentro de la misma transacción**. Si la transacción se deshace, no hay aviso falso.
- Justo después de guardar, se despacha la cola sin esperar la respuesta (la cajera no nota nada). Si el proveedor falla,
  la tarea programada la reintenta (máx. 3 veces) y queda en `notificaciones_log`.
- Cada aviso tiene un id único por evento: nunca llega dos veces el mismo cobro.

### 4.3 Canales (de más barato a más caro)

1. **Notificación en el celular (push)**, con Ecognia instalada como app desde el navegador (Android y iPhone con iOS 16.4
   o más). Gratis, instantánea y no muestra el detalle en la pantalla bloqueada si así se configura. **Canal principal
   recomendado** para cada cobro.
2. **WhatsApp.** Para escribir al dueño fuera de una conversación abierta, Meta exige plantillas aprobadas (tipo
   «utilidad») y cobra por mensaje; sus precios cambian en 2026, se revisan antes de la ronda av-3. Recomendado para lo
   importante (anulaciones, notas de crédito, diferencias de caja, irregularidades) y para el cierre del día, no para cada
   cobro, salvo que Carlos lo elija (D1).
3. **Correo.** Gratis; lleva el cierre del día completo con su PDF.

Frecuencia por tema: **al momento**, **cada hora (agrupado)** o **solo en el cierre del día**.

### 4.4 Cómo se ven

- Cobro: «💵 RD$ 3.500,00 · Tarjeta · 10:42 a. m. · Juan P. · cajera María · B02-00001234». Al tocarlo abre la factura
  en Ecognia (pide sesión).
- Nota de crédito: «↩️ Nota de crédito RD$ 1.200,00 sobre B02-00001230 · motivo: error de precio · por Ana · 3:15 p. m.»
- Ponche: «🟢 Pedro Gómez entró 7:58 a. m.» / «🔴 Pedro Gómez salió 5:02 p. m.» / «⚠️ Luisa Díaz no ha llegado (entrada
  8:00)».
- Privacidad (Ley 172-13): por defecto el nombre va abreviado y **nunca** el estudio ni el diagnóstico; el detalle está
  detrás del enlace con sesión (D2).

### 4.5 Reglas de irregularidad (umbrales ajustables)

| Regla | Valor inicial propuesto |
|---|---|
| Anulación de una factura ya cobrada | siempre |
| Nota de crédito | siempre |
| Descuento o precio distinto al del catálogo | más de 10 % |
| Cobro en efectivo grande | más de RD$ 20.000 |
| Cobro fuera del horario de la clínica | siempre |
| Diferencia de caja | más que la tolerancia de Caja |
| Turno de caja abierto a la hora del cierre | siempre |
| Cita completada sin factura | siempre |
| Marca de ponche corregida a mano o fuera de horario | siempre |
| Permisos cambiados, borrado para siempre, entrada de madrugada | siempre |

### 4.6 Cierre automático del día

A la hora elegida (D4) sale un informe por correo (con PDF) y un resumen corto por WhatsApp/push:

- **Facturado y cobrado** del día, número de facturas, ticket promedio, por cobrar.
- **Por método:** efectivo, tarjeta, transferencia, cheque, seguro médico, otro.
- **Seguro médico:** por ARS, lo cubierto y la diferencia que pagó el paciente.
- **Notas de crédito, anulaciones y descuentos:** cuántas, cuánto, quién y por qué.
- **Caja por turno:** cada cajero con esperado, contado y diferencia; los turnos aún abiertos, en rojo.
- **Atendidos sin factura** (urgencias) que quedan «Por facturar».
- **Ponche:** quién vino, hora de entrada y salida, tardanzas, faltas y quién sigue sin marcar salida.
- **Citas del día** por origen cuando exista (lo construye la Agenda: quién agendó cada cita).

«Automático» = el informe se arma y se envía solo. **El conteo del efectivo lo sigue haciendo una persona:** el sistema no
cierra un turno con dinero sin contar; lo marca como pendiente y avisa (D3).

### 4.7 Pantalla «En vivo» en el celular

Ruta `/en-vivo`, pensada primero para el celular: lista que se actualiza sola con los cobros del día, la caja de cada turno
y quién está en el centro. Cada bloque sale solo con su permiso (§4.1). Es lo que abre cada aviso.

## 5. Seguridad

- Cada aviso enviado queda en la bitácora (quién lo recibió, cuándo, por qué canal).
- Nunca salen salarios, diagnósticos, estudios ni fotos del ponche.
- Límite de mensajes por persona y por hora; horas de silencio salvo «irregularidad».
- Los permisos nuevos se revisan en cada endpoint con `conAuth('puede_…')` (`npm run revisar-rutas`).
- Si el dueño pierde el celular, se le quita la suscripción desde Usuarios y se cierran sus sesiones.

## 6. Rondas

| Ronda | Qué entrega | Depende de |
|---|---|---|
| av-0 | Decisiones D1–D6 de Carlos | — |
| av-1 | Permisos nuevos, suscripciones, bandeja de salida, bitácora, Perfil › Avisos y Configuración › Avisos al equipo | av-0 |
| av-2 | Notificación push al celular (app instalada) y pantalla «En vivo» | av-1 |
| av-3 | Avisos de facturación al momento: cobros, anulaciones, notas de crédito, descuentos; plantillas de WhatsApp enviadas a Meta | av-1 (av-2 para push) |
| av-4 | Cierre automático del día (correo con PDF, resumen por WhatsApp y push) | av-3 |
| av-5 | Asistencia en vivo para Recursos Humanos y avisos del ponche fuera del CRM | av-1 |
| av-6 | Reglas de irregularidad y de seguridad con umbrales | av-3, av-5 |
| av-7 | Pruebas (`escritor-pruebas-modulo`, `probador-botones`), `auditor-seguridad` y `auditor-privacidad-ui`; cierre | todas |

Condiciones para que salga algo real: el corte del 30-dic hecho, `ecognia_envios_automaticos` encendido, la tarea
programada `/api/cron/agenda` llamándose en el servidor (`docs/pendientes-produccion.md`) y, para WhatsApp, las
plantillas aprobadas por Meta (suele tardar de horas a unos días).

## 7. Decisiones para Carlos

| # | Pregunta | Recomendación |
|---|---|---|
| D1 | ¿Cada cobro por WhatsApp, o por notificación al celular (gratis) y WhatsApp solo para lo importante y el cierre? | Push para cada cobro; WhatsApp para irregularidades y cierre |
| D2 | ¿El nombre del paciente completo o abreviado en el mensaje? | Abreviado (Juan P.), sin estudio |
| D3 | ¿El cierre solo informa, o también cierra solo los turnos abiertos? | Solo informa y marca los abiertos |
| D4 | ¿A qué hora sale el cierre? | 30 min después del fin del horario de la clínica de ese día |
| D5 | ¿Quién recibe por defecto? | Solo el superadministrador; a los demás se les otorga |
| D6 | ¿Valen los umbrales del §4.5? | Sí, ajustables después en Configuración |
