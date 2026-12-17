-- 119 · hon-3b (docs/propuesta-hon3.md, L8–L10 aprobadas por Carlos el 16-dic-2026): comprobante y pago de la liquidación.
-- Al aprobar se fija el comprobante (el NCF del médico o un B11 de la clínica, con su secuencia para el 608 si se anula)
-- y se crea la compra del médico (compra_id, ya en la 118). «Pagada» llega sola cuando la compra queda saldada. Idempotente.

ALTER TABLE nomina.honorario_liquidaciones ADD COLUMN IF NOT EXISTS ncf_origen text CHECK (ncf_origen IS NULL OR ncf_origen IN ('medico', 'clinica'));
ALTER TABLE nomina.honorario_liquidaciones ADD COLUMN IF NOT EXISTS ncf_tipo_id bigint REFERENCES finanzas.ncf_tipos(id);
ALTER TABLE nomina.honorario_liquidaciones ADD COLUMN IF NOT EXISTS secuencia_id bigint REFERENCES finanzas.ncf_secuencias(id);
ALTER TABLE nomina.honorario_liquidaciones ADD COLUMN IF NOT EXISTS pagada_en timestamptz;

DO $$ BEGIN
  ALTER TABLE nomina.honorario_liquidaciones ADD CONSTRAINT honorario_liq_compra_fk FOREIGN KEY (compra_id) REFERENCES compras.facturas(id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS honorario_liq_compra_uq ON nomina.honorario_liquidaciones (compra_id) WHERE compra_id IS NOT NULL AND estado <> 'anulada';
