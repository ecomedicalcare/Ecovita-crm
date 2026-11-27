-- fin-9d · Pago de la ARS y glosas (docs/plan-seguros-ars.md). La glosa (lo que la ARS no paga de un reclamo) va en una nota de
-- crédito a la ARS (Carlos, 27-nov); si la ARS está configurada para que la glosa la pague el paciente, se le factura a él.
ALTER TABLE finanzas.ars_reclamos ADD COLUMN IF NOT EXISTS glosa numeric(14, 2) NOT NULL DEFAULT 0 CHECK (glosa >= 0);
ALTER TABLE finanzas.ars_reclamos ADD COLUMN IF NOT EXISTS glosa_motivo text;
ALTER TABLE finanzas.ars_reclamos ADD COLUMN IF NOT EXISTS glosa_documento_id bigint REFERENCES ventas.documentos(id);
ALTER TABLE finanzas.ars_lotes ADD COLUMN IF NOT EXISTS pagado numeric(14, 2) NOT NULL DEFAULT 0;
ALTER TABLE finanzas.ars_lotes ADD COLUMN IF NOT EXISTS glosado numeric(14, 2) NOT NULL DEFAULT 0;
ALTER TABLE finanzas.ars_lotes ADD COLUMN IF NOT EXISTS nota_credito_id bigint REFERENCES ventas.documentos(id);
