# Plan de avisos en tiempo real al celular (Carlos, 30-dic-2026)

**Aprobado** por Carlos el 30-dic-2026 («Sí, con los ajustes», tras la investigación del §8). av-1 a av-7 hechas (ver §6).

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
- **Perfiles de aviso** (como los de HubSpot, §8): el superadministrador arma combinaciones listas, por ejemplo «Dueño»,
  «Administrador» y «Recursos Humanos», y se las asigna a una persona de un toque; ella después puede afinar la suya.

### 4.2 Que el aviso salga al momento sin frenar la caja

- Patrón «bandeja de salida»: el cobro (o la nota de crédito, o la marca del ponche) escribe una fila en
  `sistema.avisos_cola` **dentro de la misma transacción**. Si la transacción se deshace, no hay aviso falso.
- Justo después de guardar, se despacha la cola sin esperar la respuesta (la cajera no nota nada). Si el proveedor falla,
  la tarea programada la reintenta (máx. 3 veces) y queda en `notificaciones_log`.
- Cada aviso tiene un id único por evento: nunca llega dos veces el mismo cobro.

### 4.3 Canales (de más barato a más caro)

1. **Notificación en el celular (push)**, con Ecognia instalada como app desde el navegador (Android y iPhone con iOS 16.4
   o más). Gratis, instantánea y no muestra el detalle en la pantalla bloqueada si así se configura. Canal principal para
   las irregularidades y, si la persona lo pide, para cada cobro.
2. **WhatsApp.** Para escribir al dueño fuera de una conversación abierta, Meta exige plantillas aprobadas (tipo
   «utilidad») y cobra por mensaje; sus precios cambian en 2026, se revisan antes de la ronda av-3. Recomendado para lo
   importante (anulaciones, notas de crédito, diferencias de caja, irregularidades) y para el cierre del día, no para cada
   cobro, salvo que Carlos lo elija (D1).
3. **Correo.** Gratis; lleva el cierre del día completo con su PDF.

Frecuencia por tema: **al momento**, **cada hora (agrupado)** o **solo en el cierre del día**. Valores iniciales, según
lo que hacen los sistemas modernos (§8): los cobros **cada hora** («de 9 a 10: 14 cobros, RD$ 38.500; 9 efectivo, 4
tarjeta, 1 seguro») y la pantalla «En vivo» para mirarlos cuando uno quiera; cada cobro al momento queda como opción de
cada persona. Las irregularidades siempre **al momento**.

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

Contra el cansancio de avisos: si en una hora salen más de 10 del mismo tipo, se juntan en uno («12 descuentos en la
última hora»), y hay un tope diario por persona.

### 4.6 Cierre automático del día

A la hora de corte del día (D4; configurable, como las «horas de reporte» de Square) sale un informe, **también los días
sin ventas** (así se sabe que el sistema funcionó), por correo (con PDF) y un resumen corto por WhatsApp/push:

- **Facturado y cobrado** del día, número de facturas, ticket promedio, por cobrar.
- **Por método:** efectivo, tarjeta, transferencia, cheque, seguro médico, otro.
- **Seguro médico:** por ARS, lo cubierto y la diferencia que pagó el paciente.
- **Notas de crédito, anulaciones y descuentos:** cuántas, cuánto, quién y por qué.
- **Caja por turno:** cada cajero con esperado, contado y diferencia; los turnos aún abiertos, en rojo.
- **Atendidos sin factura** (urgencias) que quedan «Por facturar».
- **Ponche:** quién vino, hora de entrada y salida, tardanzas, faltas y quién sigue sin marcar salida.
- **Citas del día** por origen cuando exista (lo construye la Agenda: quién agendó cada cita).

Los lunes sale además el **resumen de la semana** con la comparación contra la anterior.

«Automático» = el informe se arma y se envía solo. **El conteo del efectivo lo sigue haciendo una persona:** el sistema no
cierra un turno con dinero sin contar; lo marca como pendiente y avisa (D3). Tampoco marca la salida de quien olvidó
ponchar (Toast sí lo hace, pero en una clínica falsearía las horas): queda como «jornada incompleta».

### 4.7 Pantalla «En vivo» en el celular

Ruta `/en-vivo`, pensada primero para el celular: lista que se actualiza sola con los cobros del día, la caja de cada turno,
quién está en el centro y una tarjeta de **excepciones** (anulaciones, notas de crédito, descuentos, diferencias), como las
tarjetas de la app del dueño de Toast y el «Quién está trabajando» de Square. Cada bloque sale solo con su permiso (§4.1). Es lo que abre cada aviso.

## 5. Seguridad

- Cada aviso enviado queda en la bitácora (quién lo recibió, cuándo, por qué canal).
- Nunca salen salarios, diagnósticos, estudios ni fotos del ponche.
- Límite de mensajes por persona y por hora; horas de silencio salvo «irregularidad».
- Los permisos nuevos se revisan en cada endpoint con `conAuth('puede_…')` (`npm run revisar-rutas`).
- Si el dueño pierde el celular, se le quita la suscripción desde Usuarios y se cierran sus sesiones.

## 6. Rondas

| Ronda | Qué entrega | Depende de |
|---|---|---|
| av-0 ✓ | Decisiones D1–D6 de Carlos (30-dic: las recomendaciones) | — |
| av-1 ✓ | Permisos nuevos, suscripciones, perfiles de aviso, bandeja de salida (`sistema.avisos_cola`) con resumen de cada hora y tope, bitácora (`sistema.avisos_envios`), Perfil › Avisos y Configuración › Avisos al equipo. Sale por correo; quien emite eventos llama a `encolar()` (modulos/avisos/cola.ts) | av-0 |
| av-2 ✓ | Notificación push al celular (app instalada) y pantalla «En vivo» | av-1 |
| av-3 ✓ | Avisos de facturación: cobros, anulaciones, notas de crédito, descuentos (modulos/avisos/eventos.ts, dentro de la transacción con punto de guardado; irregular si el efectivo pasa `avisos_umbral_efectivo` = 20.000, el descuento pasa `avisos_umbral_descuento` = 10 % o fuera de `avisos_horario_desde/hasta` = 07:00–20:00). WhatsApp queda para cuando Carlos dé de alta las plantillas en Meta | av-1 (av-2 para push) |
| av-4 ✓ | Cierre automático del día: correo con el desglose (imprimible; el PDF adjunto queda para después: la API no genera PDF) y resumen corto por push, a `avisos_cierre_hora` = 20:00, también sin ventas; resumen semanal los lunes (`avisos_resumen_semanal`). Dinero de la misma fuente que el cierre de la Agenda (`movimientos`). modulos/avisos/cierre*.ts | av-3 |
| av-5 ✓ | Asistencia en vivo para Recursos Humanos y avisos del ponche fuera del CRM (entradas y salidas al tema asistencia, solo si la marca es de los últimos 30 min; tardanza, falta, jornada incompleta y reloj callado de `ponche/avisos.ts` y las correcciones aprobadas al tema ponche). modulos/avisos/eventos-ponche.ts | av-1 |
| av-6 ✓ | Reglas de seguridad leídas de la bitácora (`sistema.auditoria`, desde `avisos_auditoria_ultimo`): permisos cambiados, borrados para siempre y entradas fuera de `avisos_horario_desde/hasta` o en domingo. Los umbrales de cobros van en av-3. modulos/avisos/eventos-seguridad.ts y reglas-seguridad.ts | av-3, av-5 |
| av-7 ✓ | `auditor-seguridad` y `auditor-privacidad-ui` con sus arreglos (endpoints push solo de servicios conocidos, permisos revisados también en el resumen de cada hora y en el cierre, despacho con SKIP LOCKED, avisos sin paciente, estudio, motivo ni IP, empleados abreviados) y pruebas vitest `apps/api/test/avisos.test.ts`. `probador-botones` queda para cuando haya base de prueba con datos | todas |
| av-8 ✓ | Lo que faltaba (30-dic): WhatsApp como canal (solo lo irregular y el cierre, al teléfono del perfil, por el proveedor de Configuración › Notificaciones), cierre con PDF adjunto (pdf-lib, `cierre-pdf.ts`), aviso al momento cuando un turno de caja cierra o se aprueba con diferencia (`avisarCaja`, tema caja), «Ajustes de los avisos» en Configuración › Notificaciones (`avisos/ajustes.ts`), y el cobro de una cita sin factura en la Agenda avisa y sale en «En vivo» (`avisarCobroCita`; «En vivo» suma con `movimientos()`, igual que el cierre). Prueba e2e `e2e/flujos/75-avisos.spec.ts` | av-7 |

Condiciones para que salga algo real: el corte del 30-dic hecho, `ecognia_envios_automaticos` encendido, la tarea
programada `/api/cron/agenda` llamándose en el servidor (`docs/pendientes-produccion.md`) y, para WhatsApp, las
plantillas aprobadas por Meta (suele tardar de horas a unos días).

## 7. Decisiones para Carlos

| # | Pregunta | Recomendación |
|---|---|---|
| D1 | ¿Cómo llegan los cobros? | Agrupados cada hora (push) + «En vivo»; cada cobro al momento, opcional; WhatsApp solo para irregularidades y cierre |
| D2 | ¿El nombre del paciente completo o abreviado en el mensaje? | Abreviado (Juan P.), sin estudio |
| D3 | ¿El cierre solo informa, o también cierra solo los turnos abiertos? | Solo informa y marca los abiertos |
| D4 | ¿A qué hora sale el cierre? | 30 min después del fin del horario de la clínica de ese día, aunque no haya ventas |
| D5 | ¿Quién recibe por defecto? | Solo el superadministrador; a los demás se les otorga |
| D6 | ¿Valen los umbrales del §4.5? | Sí, ajustables después en Configuración |

## 8. Cómo lo hacen los sistemas modernos (investigación del 30-dic)

| Sistema | Qué hace | Qué tomamos |
|---|---|---|
| Toast (POS) | Resumen diario por correo a una lista de personas con el permiso de reportes, también los días en cero; cierre del día automático de madrugada; anulaciones, reembolsos y descuentos en un informe de excepciones y en tarjetas de su app, sin aviso por cada uno; la caja se cuenta a mano | Destinatarios con permiso, cierre aunque sea cero, tarjeta de excepciones. Nosotros además avisamos cada excepción al momento |
| Square (POS) | Correo por cada pago y reembolso, resumen diario o mensual, horas de reporte configurables, app del dueño con ventas en vivo y «Quién está trabajando» | Hora de corte configurable, pantalla «En vivo», asistencia en vivo |
| Deputy (turnos) | Aviso al encargado si alguien llega tarde más de los minutos que él fija, por sede | Umbral de tardanza ajustable (ya existe en el ponche) |
| HubSpot (CRM) | Cada usuario elige canal (campana, correo, push del celular) por tipo; el superadmin fija perfiles por defecto; agrupa cuando hay muchos y pone tope diario | Perfiles de aviso, preferencias por persona, agrupar y tope |
| Loyverse (POS) | Turno con efectivo esperado contra contado y diferencia; se puede impedir que el cajero vea lo esperado | Ya lo tiene la Caja de Ecognia |

Conclusión: el plan concuerda en lo grande (permisos por persona, cierre automático, el dinero lo cuenta una persona,
umbrales). Cambios hechos tras la investigación: cobros agrupados por hora en vez de uno por uno, perfiles de aviso,
cierre también en días sin ventas, resumen semanal, tope contra el cansancio y tarjeta de excepciones en «En vivo».

Fuentes: [Toast, correos nocturnos](https://support.toasttab.com/en/article/Contact-Settings-Email-List-Configuration-Nightly-Emails-1492812482238),
[Toast, excepciones](https://support.toasttab.com/en/article/Exceptions-Report-Overview?lang=en_US),
[Toast, cierre del día](https://support.toasttab.com/en/article/Close-Out-Day-Z-Report-Auto-Capture),
[Toast Now](https://support.toasttab.com/en/article/Get-Started-with-the-Toast-Now-App),
[Square, correos](https://squareup.com/help/us/en/article/3843-email-notifications-from-square),
[Square, app del dueño](https://squareup.com/help/us/en/article/5618-get-started-with-the-square-dashboard-app),
[Deputy, tardanzas](https://help.deputy.com/hc/en-au/articles/4692702925839),
[HubSpot, perfiles](https://knowledge.hubspot.com/settings/create-notification-profiles),
[HubSpot, avisos](https://knowledge.hubspot.com/user-management/how-to-set-up-user-notifications-in-hubspot),
[Loyverse, turnos](https://help.loyverse.com/help/shift-management-loyverse-pos).
