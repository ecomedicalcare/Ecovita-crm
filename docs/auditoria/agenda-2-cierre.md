# Auditoría ag-2 · Cierre de caja (Agenda ↔ Ventas › Caja)

> Ronda ag-2 de `docs/plan-auditoria-agenda.md` §4. La hizo el agente `auditor-finanzas` (solo lectura) el 27-nov-2026,
> con datos ficticios.
> **Decisión de Carlos:** manda el cierre de Ventas. El de la Agenda queda como reporte del día por médico y estudio, con
> el mismo total.
> - Consultas nuevas: **C63–C69** (las C51–C62 son de ag-4).
> - En `ecodev` dan 0 o cuadran: 39,300 = CAJ-1 (35,350) + CAJ-2 (3,950), con la devolución H8 de 2,200. La base casi no
>   las pone a prueba.

## Estado actual
- **Cierre de la Agenda** (`agenda/cierre.ts`, `cierreAuto.ts`, web `agenda/cierre/*`):
  - Es solo un reporte: suma `citas.pagado_at` del período y excluye `SOLO_EN_VENTAS`. «Por cobrar» va aparte (H7).
  - No ve las devoluciones H8, las notas de crédito ni los cierres H16. Una anulación borra `pagado_at` y la cita
    desaparece del día en que se cobró.
  - La zona horaria depende de un `SET` de la sesión.
  - El cierre automático solo corre en el navegador. La impresión no queda en la bitácora.
- **Ventas › Caja** (`ventas/caja.ts`, web `ventas/caja/*`):
  - Turno por usuario, con fondo, conteo y diferencia (solo pide una nota si se pasa de la tolerancia).
  - Reabrir guarda el cierre anterior (H16). `totalesDe` resta H8 e informa las devoluciones de las notas.
  - El turno no tiene fecha. Un cobro puede entrar sin turno (caja no obligatoria) y la moneda no se convierte.
  - No es ciego. El impreso es solo ticket, sin devoluciones ni reaperturas, y las firmas no llevan nombre.
  - No sabe de gastos de caja chica ni de depósitos.
- **Cobrar en la Agenda sin factura:** asienta en la caja chica o el banco, pero **no crea un cobro en ningún turno**.

## Diferencias con el PHP
- El PHP contaba las completadas sin cobro: ya está corregido (H7).
- El filtro de médico del PHP era solo por la cita; hoy cuenta la cita entera para cada médico (H4).
- El PHP guardaba la impresión en la bitácora; hoy no (H12).
- El arqueo del PHP no sumaba el fondo: ya está corregido.
- Ni el PHP ni hoy tienen firmas, cierre ciego ni aprobación.

## Hallazgos
| # | Sev. | Hallazgo | Arreglo | Visible | Estado |
|---|---|---|---|---|---|
| H1 | Alta | Lo cobrado en la Agenda sin factura no entra a ningún turno: el cajón tiene un sobrante falso (C65) | §4.1: `agenda.cita_pagos` con `caja_sesion_id`, sumado en `totalesDe` | sí | **arreglado** (065, ag-2b) |
| H2 | Alta | Tres totales distintos para el mismo día (Agenda, Ventas y `resumen.ts`) | §4.4: una sola fuente (C63) | sí | **arreglado** (ag-2d): la producción por médico sale de una sola fuente |
| H3 | Media | Anular cambia días pasados del reporte de la Agenda; el día de la devolución no la muestra | Contar por movimiento | sí | **arreglado** (ag-2d) en la producción por médico: cuenta por movimiento |
| H4 | Media | Con el filtro de médico, cada médico recibe la cita entera | Prorrateo por estudio o línea | sí | **arreglado** (ag-2d) en la producción por médico: prorrateo por línea o estudio |
| H5 | Media | Un turno reabierto recibe cobros nuevos (C67) | Estado `revision`, que no cobra | no | **arreglado** (064): reabrir y el reconteo pasan el turno a «revisión», que no recibe cobros; probado |
| H6 | Media | Turno olvidado o que pasa la medianoche; solo su dueño lo cierra (C66) | Aviso, bloqueo y cierre por un supervisor | sí | **arreglado**: «Por revisar» lista los turnos de otros (y el propio de ayer); el supervisor los cuenta sin ver lo esperado y los cierra |
| H7 | Media | La moneda extranjera se suma como pesos (C68) | Totales por moneda | no | **arreglado** (ag-2e): en pesos con su tasa; el efectivo extranjero va aparte |
| H8 | Media | La zona horaria depende del `SET` de la sesión (falla con PgBouncer) | `AT TIME ZONE 'America/Santo_Domingo'` explícito | no | **arreglado**: `AT TIME ZONE 'America/Santo_Domingo'` explícito en el cierre, el período anterior y «Por cobrar» |
| H9 | Baja | El impreso de Ventas no trae devoluciones, reaperturas ni formato carta | §4.1 / §4.3 | sí | **arreglado** (ag-2b y ag-2e): devoluciones, reapertura y carta |
| H10 | Baja | Con selección manual se imprime igual «VALIDADO» | «PARCIAL» y sin sello | sí | **arreglado**: con selección manual sale «PARCIAL · n de N» y no el sello |
| H11 | Baja | El pie del recibo dice «cobradas o completadas» | Corregir el texto | no | **arreglado**: el pie dice que cuenta lo cobrado, que lo completado sin cobrar va aparte y que lo facturado va en Ventas › Caja |
| H12 | Baja | Imprimir el cierre no queda en la bitácora | `cierre_impreso` | no | **arreglado**: `cierre_impreso` deja en la bitácora el período, los filtros y si fue parcial |
| H13 | Baja | La caja usa los permisos de facturar | Ver la decisión 4 | sí | **arreglado** (permiso propio): `puede_supervisar_caja` hereda de «Anular facturas» (`PERMISOS_ECOGNIA`). Falta sumarlo al catálogo del CRM PHP para darlo por usuario |
| H14 | Info | Dos catálogos de métodos de pago, unidos por el nombre | `tipos_pago.metodo_cobro` | no | **arreglado en los reportes** (ag-2d); unir los catálogos al cobrar queda para Configuraciones › Finanzas |
| H15 | Info | El cierre automático imprime con turnos abiertos | «PRELIMINAR» y aviso | sí | **arreglado** (ag-2e): «PRELIMINAR» con turnos abiertos |

## Diseño por punto (migración 064 y siguientes)
- **§4.1 Por cajero y turno, con firmas.**
  - El turno se abre sobre una caja física (`caja_chica_id`).
  - Columnas `recibido_por`/`recibido_en` y estados `abierta`, `por_aprobar`, `cerrada` y `revision`.
  - Los cobros de la Agenda van en `agenda.cita_pagos` con su turno.
  - «Entregar» y «Recibir» los hacen personas distintas. Impreso en ticket y carta con nombres y firmas.
- **§4.3 Devoluciones y notas:** lista en el turno y en el reporte; cada una en su día y su turno.
- **§4.4 Producción por médico y estudio.**
  - `lineas.medico_id` (se comparte con ag-4) y `cita_estudio_id`.
  - El reporte de la Agenda sale de la fuente de C63, con prorrateo por línea y una fila «Sin médico»: Σ = total de
    Ventas.
- **§4.6 Gastos y depósitos.**
  - `caja_chica_movimientos.caja_sesion_id`.
  - Esperado = fondo + efectivo − devoluciones − gastos − depósitos.
- **§4.7 Cierre ciego.**
  - Opción `caja_cierre_ciego`: el servidor no envía el esperado.
  - Se guarda el primer conteo y se permite un reconteo.
- **§4.8 Aprobación.**
  - Si la diferencia pasa la tolerancia, el turno queda `por_aprobar`.
  - Aprueba un supervisor que no es el cajero, o pide reconteo.
- **Orden de construcción:**
  1. H8, H10, H11 y H12.
  2. Estados y H5/H6.
  3. §4.1 con H1.
  4. §4.3.
  5. §4.6.
  6. §4.4.
  7. §4.7 y §4.8.
  8. H7 y H14.

## Decisiones de Carlos (27-nov)
1. **Turno sobre una caja física:** todo el efectivo (Agenda, Ventas y POS) entra a esa caja y a su saldo; los gastos y
   depósitos del día salen de ella; un turno abierto por caja. El asiento lo revisa el contador.
2. **Caja obligatoria por defecto** para cobrar (se puede apagar en Configuraciones).
3. **Permiso nuevo «Supervisar caja»** (`puede_supervisar_caja`). Al principio lo tienen quienes pueden «Anular
   facturas». Sirve para aprobar diferencias, cerrar el turno de otro y reabrir.
4. **Firma con sesión y contraseña:** quien recibe no puede ser el cajero; el impreso lleva los nombres.
5. Por defecto (sin pregunta): los montos por médico piden «Ver facturas», y se registra quién autorizó el descuento
   (`citas.descuento_por`).

## Consultas de cuadre
C63–C69 están en `tools/cuadre.sql` (bloque «ag-2»): el total del día con una sola fuente, los turnos del día, la cita
cobrada fuera de turno, el turno de un día anterior, el turno reabierto con cobros, la moneda extranjera y el cierre
fuera de la tolerancia.

## ag-2a hecho (27-nov-2026)
- **Migración 064:**
  - estados `por_aprobar` y `revision`;
  - `aprobada_por`/`aprobada_en`/`motivo_aprobacion` y `recibido_por`/`recibido_en`;
  - `caja_chica_id`, con un turno abierto por caja;
  - caja obligatoria por defecto.
- **§4.8 Aprobación:**
  - si la diferencia pasa la tolerancia, el turno queda por aprobar;
  - un supervisor que no sea el cajero lo aprueba o pide un reconteo (pasa a revisión);
  - el superadmin puede aprobar el suyo.
- **H5, H6, H8, H10, H11, H12 y H13** arreglados (ver la tabla).
- **Pantalla:** sección «Por revisar» en Ventas › Caja, con Aprobar, Reconteo, «Contar y cerrar» y «Cerrar turno» de otro;
  el conteo del supervisor es ciego. Probado a 375 y 1280 px.
- **Cuadre:** C64–C69.

## ag-2b hecho (27-nov-2026)
- **Migración 065:** `agenda.cita_pagos` guarda el turno (`caja_sesion_id`), el método, quién cobró y la anulación
  (`anulado_en`, `anulado_caja_sesion_id`).
- **H1 · cobros de la Agenda en el turno:**
  - con «caja obligatoria», cobrar en la Agenda pide un turno abierto (409 `sin_caja`);
  - el efectivo va a la caja física del turno y suma en el cierre de Ventas (fila `AGENDA-<cita>`);
  - si la cita se factura y se cobra en Ventas, el cobro de la Agenda no se cuenta dos veces;
  - anular el cobro en la Agenda (o con una nota de crédito) lo saca del turno; si es de otro turno, sale como devolución.
- **§4.1 caja física:** al abrir el turno se elige la caja (si hay cajas configuradas); una caja tiene un solo turno abierto.
- **§4.1 quién recibe:** al cerrar, quien recibe el dinero puede firmar con su usuario y su contraseña (no puede ser el cajero).
  Sale en el historial y en el ticket del cierre (Entrega / Recibe).
- **§4.3 devoluciones:** el ticket y los totales del turno las muestran aparte.
- **Producción por médico (base de §4.4):** cuando el POS cobra una cita elegida, los estudios de la cita pasan a ser las
  líneas «Se agenda» de la factura, con su médico y su neto (manda Ventas). Si la factura se anula, la cita vuelve a
  pendiente con los estudios de la factura.
- **Cuadre:** C17 suma los cobros de la Agenda; C08 y C28 no cuentan la cita que se volvió a cobrar en la Agenda después de
  anular su factura.
- Probado por la API y en pantalla (375 y 1280 px, claro y oscuro).

## ag-2c hecho (27-nov-2026)
- **Migración 066:**
  - `caja_chica_movimientos.caja_sesion_id`;
  - `caja_sesiones.primer_contado` y `reconteos`.
- **Decisión 1 · el efectivo entra a la caja física:**
  - el cobro en efectivo de Ventas y del POS deja un `ingreso` (origen `cobro`) en la caja del turno y sube su saldo;
  - anularlo o devolverlo con una nota de crédito deja un `gasto` en la caja del turno donde se devuelve;
  - el asiento del cobro y el de la devolución van a la cuenta contable de esa caja si la tiene (si no, a la cuenta
    general de cobros en efectivo);
  - antes, solo la Agenda llevaba el efectivo a la caja.
- **§4.6 gastos y depósitos:**
  - lo que entra o sale de la caja física en Tesorería mientras el turno está abierto queda en el turno: gastos,
    reposiciones y transferencias a un banco;
  - lo esperado es fondo + efectivo + entradas − salidas (`esperadoCaja`, una sola fórmula para la API y la pantalla);
  - se ven en «Gastos y depósitos de la caja», en el modal de cierre y en el ticket.
- **§4.7 cierre ciego** (Configuraciones › Finanzas › Caja, apagado por defecto):
  - el cajero sin «Supervisar caja» no recibe lo esperado ni los montos: ve el fondo y cuántos cobros lleva;
  - si el primer conteo no cuadra, se guarda (`primer_contado`) y se pide un reconteo sin decir cuánto falta;
  - el segundo conteo cierra; si sigue fuera de la tolerancia, pide notas y queda por aprobar.
- **Pantalla:**
  - la vista del turno pasa a `TurnoVivo.tsx`;
  - las tarjetas de la Caja ya no cortan el monto en el celular: antes salía «RD$…», porque la regla de dos columnas de
    Ventas pisaba la de una columna de la Caja.
- **Cuadre:** C70 (efectivo de un turno que no entró a su caja) y C71 (esperado guardado distinto de la fórmula). C60 ya
  no cuenta las citas canceladas.
- Probado por la API y en pantalla (375 y 1280 px, claro y oscuro; cierre ciego con una cajera ficticia).

## ag-2d hecho (27-nov-2026)
- **§4.4 Producción por médico y estudio:** bloque nuevo en el recibo de cierre de la Agenda (`/api/agenda/produccion`).
  - **H2, una sola fuente:** suma los cobros de Ventas y del POS y lo cobrado en la Agenda sin factura cobrada en Ventas.
    El total del día y del mes es igual al de C64.
  - **H3, por movimiento:** el cobro cuenta el día que entró y su anulación resta el día que se anuló. Ya no cambia días
    pasados.
  - **H4, prorrateo:** cada cobro se reparte entre las líneas de su factura, o los estudios de su cita, según su monto.
    Lo que no tiene médico va en «Sin médico».
  - Solo lo ve quien tiene «Ver facturas» (decisión 5).
  - Tocar un médico filtra el recibo por él.
  - Sin migración.
- **El recibo completo pasa al mismo total** (Carlos, 27-nov: «sí quiero que el recibo completo pase al mismo total»):
  - una sola fuente, `agenda/dinero.ts` (`CTE_DINERO` y `movimientos()`), para el recibo, la producción y el período
    anterior;
  - cuenta lo cobrado en la Agenda, Ventas y el POS, por movimiento: las anulaciones salen en negativo el día que se
    anularon;
  - con el filtro de médico, solo su parte de cada cobro;
  - los métodos salen del catálogo único de Ventas (Efectivo, Tarjeta, Transferencia…; H14 en los reportes), y el filtro
    de método usa ese catálogo;
  - textos: «Cobros» en vez de «Citas», y el pie dice que suma la Agenda, Ventas y el POS;
  - el «Mejor día» ya no se corta en el celular.
  - Probado: el recibo, la producción y el filtro por médico dan el mismo total (día RD$ 2,681; mes RD$ 41,981).
- Probado por la API y en pantalla (375 y 1280 px, claro y oscuro).

## ag-2e hecho (27-nov-2026) · ag-2 completo
- **Migración 067:** `citas.descuento_por`. Guarda quién aplicó el descuento de la cita o de un estudio; si el descuento
  no cambia, se queda quien lo puso. Sale en el recibo de la cita (decisión 5).
- **H7, moneda:**
  - lo cobrado en otra moneda cuenta en pesos con la tasa de su factura: en los totales del turno, en el recibo y en la
    producción;
  - el efectivo en otra moneda va aparte (`extranjero`, «Efectivo en USD, cuéntalo aparte») y no entra en lo esperado en
    pesos, ni en el saldo de la caja física.
- **H15, PRELIMINAR:** con turnos de caja abiertos, el recibo de cierre (también el automático) sale «PRELIMINAR · n
  turnos abiertos» sin el sello, y el panel lo avisa.
- **H9, impreso del turno:** botón «Imprimir en carta» en cada turno cerrado. Incluye las devoluciones (ag-2b) y dice si
  el turno se reabrió.
- **H14:** en los reportes los métodos ya salen del catálogo único (ag-2d). Al cobrar en la Agenda se sigue eligiendo el
  tipo de pago de Contabilidad, que `metodoDe` traduce a ese catálogo; unir los dos catálogos en Configuraciones queda
  para cuando se rehaga Configuraciones › Finanzas.
- **Cuadre:** C23 ya cuenta la reposición como entrada; C67 pasa a informativa.
- Probado por la API: venta en USD, descuento con su autor y PRELIMINAR con un turno abierto.
