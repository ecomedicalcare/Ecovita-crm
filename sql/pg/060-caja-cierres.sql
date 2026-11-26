-- flu-2 / H16 (docs/auditoria/flujo-2-anulaciones.md): al reabrir un turno cerrado, su cierre (totales, conteo, diferencia,
-- quién y cuándo) se guarda aquí antes de reabrir. Así volver a cerrarlo no borra el rastro de un faltante.
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS cierres jsonb NOT NULL DEFAULT '[]'::jsonb;
