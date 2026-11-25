-- 051 · Finanzas, ronda fin-8c (docs/plan-finanzas.md): asientos automáticos de Ventas y alertas contables.
--  · ventas.documentos.asiento_id: el asiento de la factura emitida (Debe CxC · Haber ingresos + ITBIS).
--  · ventas.cobros.asiento_id: el del cobro (Debe caja/banco según el método · Haber CxC).
--  · contabilidad.alertas.clave: las alertas se calculan en vivo; aquí solo quedan las descartadas (tipo:entidad), que
--    vuelven a salir si el problema se arregla y luego reaparece (el CRM guardaba copias que quedaban viejas).
-- Idempotente.
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS asiento_id bigint;
ALTER TABLE ventas.cobros ADD COLUMN IF NOT EXISTS asiento_id bigint;
CREATE INDEX IF NOT EXISTS documentos_sin_asiento_idx ON ventas.documentos (fecha) WHERE asiento_id IS NULL AND deleted_at IS NULL AND tipo = 'factura';

ALTER TABLE contabilidad.alertas ADD COLUMN IF NOT EXISTS clave text;
ALTER TABLE contabilidad.alertas ADD COLUMN IF NOT EXISTS descartada_por bigint;
CREATE UNIQUE INDEX IF NOT EXISTS alertas_clave_uq ON contabilidad.alertas (clave) WHERE clave IS NOT NULL AND deleted_at IS NULL;
