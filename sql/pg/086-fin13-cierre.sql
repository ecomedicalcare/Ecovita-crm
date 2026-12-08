-- 086 · cierre de fin-13 (auditor-flujos, 8-dic-2026): un estudio de la cita = una orden vigente (fuera de la ARS, que ya
-- tiene `ordenes_ars_uq`). Re-facturar lo anulado vuelve a ligar la orden anterior en vez de abrir otra (clinico/ordenes.ts
-- `religar`); urgencia sin factura y factura a la vez ya no duplican el estudio. Idempotente; con fin-13 apagado no hay órdenes.
CREATE UNIQUE INDEX IF NOT EXISTS ordenes_ce_uq ON clinico.ordenes (cita_estudio_id)
  WHERE cita_estudio_id IS NOT NULL AND estado <> 'anulada' AND origen <> 'ars';
