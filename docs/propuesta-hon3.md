# Propuesta hon-3 · Liquidación de honorarios: mínimo, retención, comprobante y pago (16-dic-2026)

Estado: **propuesta, espera la aprobación de Carlos.** No se construye nada hasta que la apruebe.

hon-3 convierte la **Producción** (hon-2b), que hoy solo se mira, en una **liquidación**. La liquidación se guarda, se
revisa, la aprueba otra persona, lleva su retención y su comprobante, y se paga por Tesorería con su asiento. Con hon-4
(IR-17, constancias y portal del médico) se cierra Nómina.

## Lo que ya existe y se usa (nada se duplica)
- **Producción** (`honorarios-produccion.ts`). Da, parte por parte, lo del paciente, lo de la ARS cuando paga, la glosa,
  los insumos y la regla vigente ese día. La liquidación guarda esa misma cuenta.
- **Acuerdo del médico** (hon-1). Ya tiene si cobra como persona física o como sociedad, su RNC, si emite su propio
  comprobante, el escalonado y el **mínimo al mes** (hasta ahora no se usaba).
- **Reglas de ley con fecha.** La retención a personas físicas es de **10 %** hasta el 30-jun-2026 y de **15 %** desde el
  1-jul-2026 (Ley 30-26, oficial). Se toma la tasa vigente **a la fecha del pago**.
- **Compras** (`compras.facturas` y `compras.pagos`). Ya tienen la retención de ISR con su tipo («02 · Honorarios por
  servicios independientes»), el 606, las cuentas por pagar, el pago desde caja o banco, el asiento y la anulación que lo
  revierte. **La liquidación aprobada se registra como una compra a nombre del médico**, así no hay un segundo sistema
  de pagos.

## Decisiones (con la recomendada)

| # | Decisión | Recomendada |
|---|---|---|
| L1 | **Período** | **Mensual** (del 1 al último día del mes), porque el mínimo garantizado es por mes. Se puede liquidar antes del cierre del mes solo como borrador. Una liquidación por médico y mes; los médicos sin producción no aparecen. |
| L2 | **Qué guarda** | Al **calcular**, se congela cada parte: su clave, fecha, servicio, quién pagó, base, insumos, regla y honorario. Así la liquidación no cambia aunque después se cambie una regla (H6). Una parte que ya entró en una liquidación **no vuelve a entrar** en otra. |
| L3 | **Anulaciones y lo que llega tarde** | Si después de liquidar se anula un cobro, o la ARS paga o glosa algo de un mes ya liquidado, entra como **ajuste** en la próxima liquidación, con su fecha y su motivo. Nunca se toca una liquidación ya pagada. |
| L4 | **Mínimo del mes** | Si el honorario del mes queda bajo el **mínimo** del acuerdo, se agrega la línea «Complemento al mínimo» por la diferencia. Los ajustes de meses anteriores no cuentan para el mínimo. |
| L5 | **Estados y quién hace qué** | **Borrador → Calculada → Aprobada → Pagada** (o **Anulada**). Calcula y revisa quien tiene `puede_gestionar_honorarios`. Aprueba quien tiene `puede_aprobar_nomina` y **no la calculó** (H11). Recalcular solo se puede antes de aprobar. Anular una aprobada sin pagos devuelve sus partes a la producción. Cada paso va a la bitácora. |
| L6 | **Revisión del médico** | Antes de aprobar se le puede **enviar al médico el detalle** (PDF media carta por el mismo enlace privado que el volante de nómina, nom-4c). Sus **objeciones** las anota quien gestiona, en la liquidación: estudio, motivo y cómo se resolvió (ajuste manual con motivo, o «se mantiene»). Que el médico responda desde su propio portal va en hon-4. |
| L7 | **Ajustes manuales** | Una línea «Ajuste» con monto (positivo o negativo) y **motivo obligatorio**. Solo antes de aprobar. Sale en el PDF y en la bitácora. |
| L8 | **Retención** | **Persona física:** se le retiene la tasa vigente a la fecha del pago (hoy 15 %), sobre el honorario bruto. **Sociedad (con RNC):** sin retención de ISR, porque los servicios de salud están exentos de ITBIS. La tasa sale de Reglas de ley, nunca fija. Si al pagar la tasa es distinta de la calculada, Ecognia avisa y la ajusta antes del pago. Su contador debe confirmar el caso de la sociedad antes de usarlo. |
| L9 | **Comprobante** | Si el médico **emite su comprobante** (acuerdo), al aprobar se escribe su NCF (B01 o E31), con la validación de Compras. Si **no lo emite** (persona física sin NCF), la clínica genera un **comprobante de compras** de su secuencia: B11 en papel, o E41 si la clínica ya emite e-CF. Si no hay secuencia B11 o E41 activa, no se puede aprobar y el aviso lleva a Fiscal › NCF. |
| L10 | **Pago y asiento** | Al aprobar se crea **la compra del médico**: honorario bruto como servicio, retención de ISR tipo 02, la cuenta de gasto «Honorarios médicos» y el comprobante de L9. El asiento queda como Gasto honorarios contra Proveedores e ISR retenido por pagar. **Se paga** desde la liquidación (o desde Compras) con el pago de siempre, desde caja o banco, parcial o total. Cuando queda pagada, la liquidación pasa a **Pagada**. Lo retenido aparece en el 606 y en el IR-17 de hon-4. |
| L11 | **Configuración** | En Configuraciones › Nómina y personal, una sección **«Honorarios»** con la cuenta de gasto, el concepto de compras y el día de pago sugerido. |
| L12 | **Impresos** | Un PDF **media carta** de la liquidación: médico, mes, partes agrupadas por servicio, ajustes, mínimo, bruto, retención y neto, comprobante y firma de quien aprueba. Al pagar, el **comprobante de pago** con la constancia de retención. Ninguno es público: van por el enlace privado y la descarga queda en la bitácora. |

## Maqueta (texto)

**Nómina › Honorarios**: el `Alternar` pasa a 5 opciones, **Acuerdos · Producción · Liquidaciones · Simulador · Quién
factura**. Si 5 no caben en el celular, pasa a fila deslizable, como el resto del kit.

**Liquidaciones**
1. Arriba, el mes (por defecto el anterior) y el botón **«Calcular el mes»**. Crea o recalcula las de todos los médicos
   con producción.
2. Una lista (la de Órdenes) con Médico · Estado · Bruto · Retención · Neto · Comprobante · Acciones (ver, enviar al
   médico, aprobar, pagar, PDF, anular).
3. **Detalle** de una liquidación: las partes del mes, los ajustes de meses anteriores, el complemento al mínimo, los
   ajustes manuales y las objeciones, con el total a la derecha. Abajo, una sola acción principal según el estado:
   Aprobar, Pagar o Ver pago.

**Producción** sigue igual, pero marca las partes que **ya están en una liquidación** para que no se cuenten dos veces.

## Rondas
- **hon-3a:** migración (liquidaciones, partes, ajustes y objeciones), calcular, recalcular, ajuste manual, objeciones,
  estados, aprobar (otra persona), anular y PDF. Producción marca lo liquidado.
- **hon-3b:** retención con fecha, comprobante (NCF del médico o B11/E41), la compra con su asiento, pagar desde la
  liquidación, «Pagada» automática, comprobante de pago, envío al médico y configuración.

## Lo que no entra
- El portal del médico, el IR-17 y las constancias anuales: hon-4.
- Pagar honorarios por la nómina de empleados (cotizan TSS): no aplica. El médico empleado se marca «No cobra
  honorarios» (H7).
