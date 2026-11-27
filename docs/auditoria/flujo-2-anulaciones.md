# Auditoría flu-2 · Anulaciones y reversos

> Ronda flu-2 de `docs/plan-auditoria-flujos.md`. La hizo el agente `auditor-flujos` (solo lectura) el 26-nov-2026, sobre
> la rama `claude/relaxed-keller-yc5vcs`, con PostgreSQL local y datos ficticios.
> Las consultas nuevas son C25–C42 (están en `tools/cuadre.sql`).
> - Sobre `ecodev` dan 0 filas, pero la base no tiene casos que las ejerciten (0 e-CF, 0 períodos contables, 0 turnos
>   reabiertos y 0 consumos de inventario). Hay que repetirlas con datos que reproduzcan los escenarios.
> - C01–C24 siguen en 0, salvo C13 (citas 7 y 8, ya conocido).

## Flujos trazados
**A. Anular un cobro en Ventas**
1. Pantalla: `web/modulos/ventas/doc/Vista.tsx` (motivo; botón solo con `puede_anular_facturas`).
2. Ruta y función: `ventas/[accion]/route.ts` → `ventas/cobros.ts` `anularCobro`.
3. En una transacción:
   - bloquea el cobro;
   - con el turno cerrado, la devolución queda en el turno abierto de quien anula (H8 de flu-1);
   - `desasentar` → `revertirAsiento`: con el período abierto cancela el asiento; con el período cerrado hace la reversa de
     hoy; si hoy también está cerrado, da 409;
   - recalcula la factura y aplica `sincronizarCitaPos`;
   - con `origen='cita'` y sin cobros vigentes, aplica `quitarCobroCita`.
4. La bitácora se escribe después del commit.

**B. Anular una factura o una cotización**
1. Función: `ventas/cobros.ts` `anularVenta`.
2. En una transacción:
   - bloquea el documento; un borrador se borra;
   - si tiene cobros vigentes, se rechaza;
   - pide el motivo 608 y aplica `desasentar`;
   - marca el documento `anulada` y guarda el NCF en `finanzas.ncf_anulados`.
3. Después del commit: `reabrirCitaPos` (D4) y `devolverCita`.
4. e-CF: nada (la cola `fiscal/ecf/envio.ts` no mira el estado).
5. Nota de crédito: no existe.

**C. Anular el cobro de una cita en la Agenda:** `agenda/cobros.ts` `anularCobro` (`puede_cambiar_estado`, como el PHP).
Bloquea la cita. Si tiene factura vigente responde 409 (H2 de flu-1); si no, `quitarCobroCita`.

**D. Cancelar, mandar a la papelera o restaurar una cita:**
- `escribir.ts` `cambiarEstado`: una cita cobrada no se cancela;
- `guardar.ts` `eliminarCita`: se rechaza si está cobrada;
- `restaurarCita`: solo quita `deleted_at`.

**E. Venta del POS:** se anula por A y B. Lo vendido sin conexión y anulado no se vuelve a subir (`posSubir.ts`).

**F. Reabrir una caja:** `ventas/caja.ts` `reabrirCaja` → al volver a cerrarla se recalcula y se sobrescribe el cierre.

**G. Anulación manual de NCF (608):** `fiscal/ncfEscribir.ts` `anularNcf`.

## Invariantes
| # | Estado | Resumen |
|---|---|---|
| I1 | cumple | Una venta anulada no se vuelve a subir; una factura vigente por cita (055) |
| I2 | **rompe** | Reabrir el turno resta dos veces una devolución (H5); carreras con el cierre (H6); cita del POS cobrada otra vez en la Agenda (H4) |
| I3 | **rompe** | Doble ingreso de la cita del POS (H4); asiento revertido que sigue «confirmado» (H11) |
| I4 | **rompe** | Un e-CF anulado se sigue enviando y no hay E34 (H2); la anulación manual no revisa si el NCF está en uso (H10) |
| I5 | **rompe** | Sin nota de crédito (H3); D4 fuera de la transacción (H7); anular en dos pasos (H8) |
| I6 | cumple | El 608 y las reversas usan la fecha de Santo Domingo |
| I7 | a medias | H7, H9 y H15; consumo y devolución son idempotentes |
| I8 | a medias | Sin bitácora si D4 falla (H7); permisos distintos para anular en la Agenda y en Ventas (H14) |
| I9 | **rompe** | H7, H8 y H12 |
| I10 | cumple | `redondear2` |

**Concurrencia:**
- Doble clic o dos personas anulando a la vez: el segundo recibe 404 o «ya estaba anulado».
- Anular mientras otro cobra: el segundo espera, porque los dos bloquean el documento.
- **Falla** contra el cierre de caja: H6.

## Hallazgos
La columna «Carlos» indica si el arreglo necesita su decisión.

| # | Sev. | Hallazgo | Escenario | Arreglo | Carlos | Estado |
|---|---|---|---|---|---|---|
| H1 | **Crítica** | La acción `emitir` de Ventas quedó dentro de un comentario (`ventas/[accion]/route.ts`, commit 99038e6) | «Emitir factura» del editor responde 404 | Poner `emitir` en su propia línea | no | **arreglado** (PR #179): `emitir` en su propia línea; probado |
| H2 | Alta | Anular un e-CF no lo saca de la cola de la DGII ni emite nota de crédito E34; el e-NCF va al 608 como si fuera de papel | Se emite un E32 y se anula a los 2 minutos: la DGII lo recibe igual (C27) | Si no se envió: sacarlo de la cola y anularlo con ANECF. Si se envió: bloquear y pedir E34. No enviar documentos anulados | **sí** | pendiente |
| H3 | Alta | No hay notas de crédito (B04/E34) y los mensajes las ofrecen | Factura pagada de un período cerrado, o devolución parcial | Ronda propia: nota de crédito con documento de origen; Σ ≤ total; asiento contrario; devolución en el turno; insumos opcionales; E34 | **sí** | pendiente |
| H4 | Alta | Doble ingreso: la Agenda deja cobrar una cita del POS cuyo cobro se anuló en Ventas | Asiento `cita:` y `venta:` del mismo servicio (C31, C40, C42) | El cobro de la Agenda responde 409 si la cita tiene una factura vigente que no es de la Agenda | no | **arreglado**: la Agenda responde 409 «cóbrala en Ventas» si la cita tiene factura vigente que no es de la Agenda (también dentro del UPDATE); probado |
| H5 | Alta | Reabrir el turno después de una devolución de H8: al volver a cerrarlo, el cobro sale dos veces | C17, C32 | `totalesDe` cuenta lo anulado con devolución en otro turno | no | **arreglado**: `totalesDe` cuenta lo devuelto en otro turno; probado: reabrir y volver a cerrar deja el mismo total (35,350) |
| H6 | Media | Anular y cobrar no bloquean el turno: carreras con el cierre | C33, C34 | `FOR UPDATE` del turno al anular y al cobrar | no | **arreglado**: anular bloquea el turno del cobro (`FOR UPDATE`) y cobrar lo toma con `FOR SHARE` dentro de la transacción |
| H7 | Media | D4 va fuera de la transacción: si falla, la cita sigue completada, los insumos no vuelven y no queda bitácora | C28 | La cita y su historial en la misma transacción; la bitácora antes | no | **arreglado**: D4 (cita a pendiente y su historial) va en la misma transacción; la bitácora se escribe antes de devolver insumos; probado |
| H8 | Media | Anular una venta cobrada son dos pasos; a medias, la factura queda emitida en el 607 | C41 | «Anular venta»: cobros y factura en una sola transacción | **sí** | **arreglado** (Carlos, 27-nov): el modal «Anular» lista los cobros vigentes y «Anular venta y cobros» lo hace todo en una transacción (`con_cobros`); con un cobro de turno cerrado y sin turno abierto responde 409 y no toca nada; probado |
| H9 | Media | Una cita del POS con factura vigente se puede cancelar o borrar; después `sincronizarCitaPos` la marca pagada | C30 | Tratar «factura vigente» como cobrada; filtrar estado y `deleted_at` en `sincronizarCitaPos` | no | **arreglado**: cancelar, «no se presentó» y papelera responden 409 si hay factura vigente; `sincronizarCitaPos` no toca citas canceladas o borradas; probado |
| H10 | Media | La anulación manual de NCF no revisa si el rango tiene documentos vigentes | C26 | Rechazar el rango si tiene NCF en uso | no | **arreglado**: rechaza el rango si tiene un NCF en una factura vigente; probado |
| H11 | Baja | El asiento revertido en período cerrado sigue «confirmado» | C10 marca un falso duplicado | Ajustar C10 a C35 (lo que tiene reversa no cuenta) | no | **arreglado** en el cuadre: C10 ya no cuenta lo que tiene reversa |
| H12 | Baja | Anular la factura de una cita con `factura_pendiente`: «Completar facturas» la vuelve a facturar | Sale otra factura con otro NCF | Al anular, limpiar `factura_pendiente` | **sí** | **a medias**: al anular la factura se limpia `factura_pendiente` (ya no se vuelve a facturar sola). **Carlos (27-nov): sí** → **arreglado**: al anular la factura de una cita, si la cita sigue cobrada sin cobro vigente en Ventas, su cobro (asiento y dinero) también se anula; probado |
| H13 | Baja | El servidor deja anular una cotización «aceptada» | C39 | Rechazarlo en el servidor | no | **arreglado**: el servidor rechaza anular una cotización aceptada |
| H14 | Baja | Anular el cobro en la Agenda pide `puede_cambiar_estado` y en Ventas `puede_anular_facturas` | Una recepcionista devuelve dinero | Decidir el permiso | **sí** | **arreglado** (Carlos, 27-nov): la Agenda pide `puede_anular_facturas` (API y menú «Cobro»); probado con un usuario de recepción (403) |
| H15 | Baja | Insumos: (a) una cita cobrada que sale de «completada» devuelve sus insumos y sigue cobrada; (b) borrar una completada sin cobro no los devuelve | C29 | (a) Exigir anular el cobro antes. (b) Devolver al borrar y consumir al restaurar | **sí** (a) | **(b) arreglado**: la papelera devuelve los insumos y restaurar los vuelve a usar. **(a) arreglado** (Carlos, 27-nov): una cita cobrada no sale de «completada» (409 «anula primero el cobro»); el menú ya no ofrece «Volver a pendiente»; probado |
| H16 | Baja | Volver a cerrar un turno reabierto sobrescribe el primer cierre | Un faltante que se tapa al reabrir | Guardar el historial de cierres | no | **arreglado** (migración 060): al reabrir, el cierre anterior se guarda en `caja_sesiones.cierres`; probado |
| H17 | Info | NCF de 9 caracteres en `ecodev`: datos de prueba mal cargados | — | Revisar en flu-5 | no | pendiente |

## Orden de arreglo sugerido
1. H1 (de inmediato), H4 y H5.
2. H6, H7, H9 y H10.
3. Decisiones de Carlos:
   - H2 + H3: ronda «nota de crédito / E34 / ANECF»;
   - H8, H12, H14 y H15a.
4. H11, H13, H15b y H16.
5. Repetir la ronda con datos que cubran los escenarios.

## Estado al cerrar la ronda (26-nov-2026)
- Arreglados: H1, H4, H5, H6, H7, H9, H10, H11, H13, H15b y H16. Migración **060**.
- C25–C42 están en `tools/cuadre.sql` (C32 se quitó: con H5 ya no resta dos veces), y C17 se alineó con `totalesDe`.
  Todo en 0 salvo C13 (base de prueba sin cuentas contables).
- **Esperan a Carlos:**
  - **H2 + H3:** ronda «nota de crédito, E34 y ANECF»;
  - **H8:** un solo botón «Anular venta»;
  - **H12:** al anular la factura de una cita, ¿anular también su cobro?;
  - **H14:** permiso para anular el cobro en la Agenda;
  - **H15a:** exigir anular el cobro antes de sacar una cita de «completada».

## Decisiones de Carlos y arreglos (27-nov-2026)
- **H8, H12, H14 y H15a arreglados** (sin migración), como se propuso. Probado por la API con datos ficticios: anular con 2
  cobros, rollback con turno cerrado, devolución en el turno abierto, recepción sin permiso, cita completada cobrada.
  `tools/cuadre.sql`: todo en 0 salvo C24 (cita «Por cobrar», estado válido) y C38 (un cobro anulado a mano en la prueba).
- **H2 + H3 (siguiente ronda, «nota de crédito, E34 y ANECF»):** la nota de crédito puede ser **parcial o total** (Σ ≤ total
  de la factura); al devolver ítems físicos, casilla **«Devolver al inventario»** en cada nota (marcada en productos,
  desmarcada en servicios).
