# Propuesta nom-4 · Volante, pago y asiento de la quincena

Estado: **aprobada por Carlos (14-dic-2026, «Apruebo lo recomendado») y construida en nom-4 (15-dic).** Pendiente: el formato propio del banco de la clínica (D5). Plan: [`plan-nomina.md`](plan-nomina.md) §0.6, §7 y la fila nom-4;
ficha: [`modulos/nomina.md`](modulos/nomina.md). Antes: nom-3 (cálculo) y los pendientes FIN de su auditoría (rama
`modulo/nom-5`, migración 104).

## 1. Qué entra en nom-4
- **Volante de pago:** el recibo de cada empleado, línea por línea con su explicación, en PDF al papel que elija la
  clínica, con su logo (reglas de `lib/logoDoc.ts`).
- **Envío del volante:** por correo, a cada empleado o en lote.
- **Pago:** marcar cada recibo `pagado` con su forma de pago (transferencia, cheque o efectivo), el archivo del banco
  para las transferencias y, cuando todos están pagados, la quincena queda `pagada`.
- **Asientos:** uno al aprobar (lo que se debe) y otro al pagar (lo que sale del banco o la caja), con Tesorería.
- No entra todavía: archivos de la TSS (SUIR+) y del IR-3 de la DGII (nom-5), la regalía, las vacaciones y la
  liquidación al salir (bloque D), el portal del empleado y el envío por WhatsApp.

## 2. Asientos (cuentas en Parámetros › Cuentas, con las de siempre por defecto)
**Al aprobar la quincena** (devengo):

| Debe | Haber |
|---|---|
| Sueldos y salarios (bruto) | TSS por pagar (AFP y SFS del empleado y del empleador, SRL y dependientes) |
| Aportes patronales (AFP, SFS, SRL e INFOTEP del empleador) | ISR retenido por pagar |
| | INFOTEP por pagar (1 % del empleador + 0,5 % de la bonificación) |
| | Cuentas por cobrar a empleados (cuotas de préstamos y avances, 110207) |
| | Otros descuentos por pagar (embargo, sindical, pensión privada, crédito bancario) |
| | Nómina por pagar (neto) |

**Al pagar** (por cada pago o lote): Debe *Nómina por pagar* · Haber *Banco* o *Caja*. Con transferencia o cheque se suma
el impuesto del 0,20 % (Ley 30-26 art. 40): Debe *Gastos bancarios* · Haber *Banco*.

**Reabrir** (solo antes del primer pago, como en nom-3) reversa el asiento del devengo.

## 3. Decisiones para Carlos (lo recomendado va primero)
| # | Pregunta | Recomendado | Otra opción |
|---|---|---|---|
| D1 | ¿Cuándo va el asiento de lo que se debe? | **Al aprobar** la quincena; el pago solo mueve el banco | Un solo asiento al pagar |
| D2 | Papel del volante | **Media carta**, cambiable en Mi empresa como los demás documentos | Carta |
| D3 | ¿Cómo le llega el volante al empleado? | **Correo con enlace firmado de un solo uso** (el salario no va en el cuerpo del correo; §0.6) | PDF adjunto en el correo |
| D4 | Formas de pago | **Transferencia, cheque y efectivo**, según la ficha de cada empleado | Solo transferencia |
| D5 | Archivo del banco | **CSV genérico** (cédula, nombre, cuenta, monto) + el formato del banco de la clínica. **¿Cuál banco usa: Popular, Banreservas, BHD u otro?** | Solo el CSV genérico |
| D6 | Pago por empleado o por quincena | **Por empleado** (se puede pagar a unos hoy y a otros mañana); la quincena queda `pagada` cuando todos lo están | Todo de una vez |
| D7 | ¿Se reabre una quincena ya pagada? | **No**: se corrige con una novedad en la quincena siguiente | Sí, con reverso del pago |
| D8 | Separación de funciones | **Quien aprueba no paga**, y nadie marca pagado su propio recibo (como en préstamos, nom-2b) | Quien aprueba también paga |

## 4. Datos (migración 105)
- `nomina.recibos`: `pagado_en`, `pagado_por`, `forma_pago` (`transferencia | cheque | efectivo`), `referencia`,
  `pago_asiento_id`.
- `nomina.periodos`: `asiento_id` (devengo) y el estado `pagada`.
- Claves de configuración `nom_cuenta_*` (sueldos, aportes, TSS, ISR, INFOTEP, otros descuentos, nómina por pagar y gastos
  bancarios), con las cuentas del catálogo por defecto.
- Envíos del volante en la bitácora (quién, a quién, cuándo); el enlace firmado expira a los 7 días y se usa una vez.

## 5. Pantallas
- **Quincenas › una quincena aprobada:** botones *Volantes* (vista previa, imprimir todos, enviar todos o uno) y *Pagar*
  (elige banco o caja y la forma de pago, descarga el archivo del banco y marca pagados).
- **Volante:** encabezado de la empresa, datos del empleado (sin la cédula completa: últimos 4), período, ingresos,
  descuentos con su explicación, neto y forma de pago.
- Todo con las piezas del kit; tabla de Órdenes para la lista de recibos con su estado de pago.

## 6. Pruebas
- shared: armado del asiento (cuadra al centavo con los totales de la quincena), con vitest.
- API: aprobar → asiento; pagar uno y luego el resto → quincena `pagada`; reabrir con un pago hecho → rechazado; separación
  de funciones.
- e2e: aprobar, ver el volante, pagar en lote y descargar el archivo del banco (datos ficticios).
