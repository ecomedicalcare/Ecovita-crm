# Auditoría flu-1 · El dinero de la cita y del POS

> Ronda flu-1 de `docs/plan-auditoria-flujos.md`. La hizo el agente `auditor-flujos` (solo lectura) el 26-nov-2026, sobre la
> rama con pos-3 fusionado y flu-1 en curso. Usó PostgreSQL local con datos ficticios.
> Las 24 consultas de cuadre (C01–C24) están en **`tools/cuadre.sql`**. Se corren con
> `psql -f tools/cuadre.sql` y cada una debe dar 0 filas.
> El estado de cada hallazgo se actualiza cuando se arregla.

## Flujos trazados

**A. Cita**
1. Se cobra la cita en la Agenda (`agenda/cobros.ts`). Un `UPDATE` con condición deja pasar un solo cobro.
2. Se genera el asiento de la Agenda (`agenda/contab.ts`): caja chica o banco contra la cuenta de venta. La referencia es `cita:<id>`.
3. Si se pidió «facturar», `facturarCita` (`ventas/desdeCita.ts`) guarda, emite y cobra en 3 transacciones:
   - la factura lleva `origen='cita'`, así que Ventas no la asienta;
   - el recibo REC- entra al turno de Ventas.
4. Se cierra la caja de la Agenda (`agenda/cierre.ts`) y la de Ventas (`ventas/caja.ts`).
5. Se anula en la Agenda (`agenda/cobros.ts` › `anularCobro`) o en Ventas (`ventas/cobros.ts`).

**B. POS**
1. `pos_vender` (`ventas/pos.ts`) recibe la venta con su UUID: un índice único impide duplicarla.
2. Se emite la factura y se asienta (`venta:<id>`).
3. Cada pago es un cobro (`cobro:<id>`).
4. Lo vendido sin conexión entra por `pos_subir` (`ventas/posSubir.ts`), que valida el bloque y el cajero.

## Invariantes (antes de los arreglos de esta ronda)

| # | Estado | Resumen |
|---|---|---|
| I1 Una venta = un documento | a medias | En la cita, el `UPDATE` con condición y `facturaDeCita`; faltaba el índice (055, ya hecho). En el POS, el UUID único; los problemas son H13 y H14 |
| I2 Un cobro = una entrada de dinero | **rompe** | La cita facturada se contaba en los dos cierres (H1). Las completadas sin cobro se sumaban (H7). Corregir el cobro no tocaba Ventas (H18) |
| I3 Un hecho = un asiento | a medias | El dinero de la cita se asienta una sola vez. Faltan: candado en «Contabilizar» (H11), alertas de cobros y citas sin asiento (H11, H12) y que una factura con `cita_id` creada a mano no quede sin asiento (H6) |
| I4 NCF | no aplica (flu-5) | Hay índice único, `FOR UPDATE` y 608 |
| I5 Anular revierte todo | **rompe** | H2, H3 y H8 |
| I6 Una sola hora | **rompe** | La fecha de lo vendido sin conexión se tomaba en UTC (H9b) |
| I7 Inventario | no aplica (flu-3) | — |
| I8 Permisos y bitácora | cumple | — |
| I9 Nada a medias | **rompe** | H4, H10 y H12 |
| I10 Mismo cálculo | **rompe** | El descuento repartido no cuadraba con el total (H5); quedaban redondeos propios (H15) |

## Hallazgos

| # | Sev. | Hallazgo | Escenario | Arreglo | Estado |
|---|---|---|---|---|---|
| H1 | Alta | El cierre de la Agenda contaba la cita facturada, que también estaba en el turno de Ventas: va contra D2 | Una cita de 2,000 cobrada con factura aparecía en los dos cierres | Excluir del cierre de la Agenda (y del período anterior) las citas con factura vigente cuyo cobro está en un turno de Ventas | **arreglado**: `SOLO_EN_VENTAS` en el cierre y en el período anterior (probado: el cierre de la Agenda da 0 con citas facturadas) |
| H2 | Alta | Anular el cobro en la Agenda dejaba la factura «pagada», con su NCF y su recibo | El 607 llevaba un servicio que no se cobró; el turno esperaba efectivo que ya no estaba | Bloquear la anulación desde la Agenda si hay factura vigente: se anula en Ventas (H3) | **arreglado**: la Agenda responde 409 y pide anular en Ventas (probado) |
| H3 | Alta | Anular el cobro o la factura de una cita en Ventas no tocaba la cita: seguía cobrada, con su asiento y el dinero en la caja chica o el banco | La cita quedaba «cobrada sin factura» y no se podía volver a facturar | Al anular el cobro de una factura `origen='cita'`, cancelar el cobro y el asiento de la cita en la misma transacción. En una venta del POS, la cita vuelve a pendiente (D4) | **arreglado**: `quitarCobroCita` en la misma transacción (probado: la cita quedó sin cobro); en una venta del POS, D4 |
| H4 | Media | La factura de la cita se hace en 3 transacciones; si el cobro falla, el reintento no cobra y no hay «Por revisar» | El turno se cierra a mitad del proceso | Una sola transacción, o reintentar el cobro; agregar «Por revisar» en la Agenda | **arreglado** con reintento seguro: volver a cobrar cobra solo el saldo; si la factura falla, la cita guarda por qué (`factura_pendiente`, 059) y la Agenda muestra «Por revisar» con «Completar facturas» (emite lo que falte, nunca cobra dos veces; probado). No se hizo una sola transacción: emitir el e-CF no puede ir dentro de una transacción con la cita |
| H5 | Media | El descuento repartido como porcentaje da una factura de 2,000.01 por un cobro de 2,000.00 | 3 estudios de 1,000 con precio final de 2,000 | Repartir en montos: la última línea absorbe la diferencia | **arreglado**: reparto en montos, la última línea absorbe los centavos |
| H6 | Media | `guardar` de Ventas aceptaba `cita_id` del cliente (`origen='cita'` y nunca se asienta) | Un POST a mano | Ignorar `cita_id` en el POST público | **arreglado**: la ruta pone `cita_id: null` |
| H7 | Media | El cierre de la Agenda suma las completadas **sin** cobro (viene del CRM PHP) | Una cita completada a crédito se contaba como dinero | Contar solo lo cobrado y mostrar lo «Por cobrar» aparte. **Mostrar a Carlos** antes | **arreglado** (Carlos lo aprobó el 26-nov): el cierre y el período anterior cuentan solo lo cobrado, por la fecha del cobro; «Por cobrar» aparte en la pantalla y en el ticket (probado) |
| H8 | Media | Anular un cobro de un turno ya cerrado cambia ese turno sin rastro | Al día siguiente se anula un cobro del turno de ayer | Exigir turno abierto o registrarlo en el actual | **arreglado**: el turno cerrado no cambia; la anulación exige turno abierto y queda en él como devolución (resta de lo esperado; `anulado_caja_sesion_id`, 057). Probado |
| H9 | Media | Sin conexión: (a) el cobro entra al turno abierto al momento de subir, con la hora de la subida; (b) la fecha salía en UTC | (a) Una venta de las 17:30 se subió al día siguiente. (b) Una venta de las 21:00 del 30-nov quedaba con fecha 1-dic | (a) Asignar el cobro al turno que cubre la venta. (b) Fecha en America/Santo_Domingo | **(b) arreglado** (fecha en Santo Domingo, en la API y en el ticket); **(a) arreglado**: el cobro entra al turno del cajero que estaba abierto a la hora de la venta; si ese turno ya se cerró, queda en él (no en el de hoy) y la subida avisa «revisa su diferencia» |
| H10 | Media | POS: (a) el reintento después de un cobro fallido decía «ya registrada» sin avisar del saldo; (b) el servidor no exigía que los pagos sumaran el total | Pago mixto con un fallo | (a) Avisar si no está pagada. (b) En contado, exigir Σ pagos = total | **arreglado**: aviso del saldo y Σ pagos = total en contado (probado) |
| H11 | Media | «Contabilizar» sin `FOR UPDATE` puede duplicar asientos; los cobros sin asiento no tienen alerta | Dos contadores a la vez | `FOR UPDATE`, índice único por referencia y la alerta | **arreglado**: `FOR UPDATE` al asentar, índice único `venta:`/`cobro:` (058, con guarda si ya hubiera duplicados), alerta de cobros sin asiento y «Contabilizar» también los asienta. Probado |
| H12 | Baja | Cita cobrada sin asiento: solo un aviso | Falta la cuenta de venta del ítem | Alerta con «Contabilizar» | **arreglado**: alerta «citas cobradas en la Agenda sin asiento» con «Contabilizar», que les hace su asiento (probado: dice qué cuenta falta) |
| H13 | Baja | El índice del UUID incluye los documentos borrados y bloquea el reintento | Se descarta el borrador de un UUID | Liberar el UUID del documento borrado | **arreglado**: `borradorDe` libera el UUID del documento borrado |
| H14 | Baja | El UUID era opcional en `pos_vender` | Un cliente de la API sin UUID | Exigirlo | **arreglado**: el UUID es obligatorio (probado) |
| H15 | Baja | Quedaban redondeos propios en `ventas/cobros.ts` y `agenda/cierreAuto.ts` | Casos límite de un centavo | `redondear2` | **arreglado** |
| H16 | Info | El POS todavía no creaba la cita (P3, D1, D3, D4) | — | Construirlo según el §4 del plan | **hecho**: el POS crea la cita o cobra la de hoy, con médico; consumidor final incluido; anular deja la cita pendiente (probado) |
| H17 | Baja | Un cobro de factura sin turno no sale en ningún cierre (relacionado con H1) | Caja no obligatoria y sin turno abierto | Con H1: excluir de la Agenda solo lo que sí está en un turno | **arreglado** con H1: solo se excluye lo que está en un turno de Ventas |
| H18 | Media | Corregir el método del cobro en la Agenda no cambiaba el cobro de Ventas de su factura | Efectivo corregido a tarjeta: faltante en el turno | Actualizar el método del cobro de la factura en la misma transacción | **arreglado**: el método del cobro de Ventas se actualiza en la misma transacción |

## Orden de arreglo sugerido
1. H1 + H17, H2, H3 y H18.
2. H4, H5 y H6.
3. H9, H10, H11 y H8.
4. H7, H12, H13, H14 y H15.
5. H16: construir y repetir la ronda con citas ficticias para que C05–C09, C12, C13 y C24 se prueben con datos.

## Resultado de la ronda (26-nov-2026)
- Se probó por la API con datos ficticios:
  - venta a una paciente con médico: la cita se crea solo con los servicios;
  - venta a consumidor final;
  - cobrar en el POS la cita de hoy, también si el cliente ya es contacto;
  - UUID repetido;
  - anular la factura (D4);
  - cobrar en la Agenda con factura, el bloqueo de H2 y el arreglo de H3, y volver a cobrar;
  - el cierre de la Agenda (D2).
- **Cuadre** (`tools/cuadre.sql`, con las consultas C09, C13 y C21 ajustadas a las reglas nuevas): todo da 0. Solo queda la
  cita 8 en C13, que es el caso H12: la base de prueba no tiene cuentas contables.
- **Pendientes:** ninguno de esta ronda.

## Cierre de los pendientes (26-nov-2026, segunda parte)
- H4, H7, H8, H9a, H11 y H12 arreglados (ver la tabla). Migraciones 057, 058 y 059.
- Nuevo, visto en el cuadre: al anular **solo el cobro** de una venta del POS, la cita seguía cobrada (C06). Ahora la cita
  queda por cobrar mientras la factura no tenga cobros y vuelve a cobrada cuando se paga en Ventas (`sincronizarCitaPos`).
- C17 del cuadre ajustada a H8: un cobro anulado después con devolución en otro turno sigue contando en su turno cerrado.
- Cuadre al final: todo en 0 salvo C13 (citas 7 y 8: la base de prueba no tiene cuentas contables; ahora sale la alerta de H12).
