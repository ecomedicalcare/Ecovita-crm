-- flu-1 / H4 (docs/auditoria/flujo-1-dinero.md): cobrar una cita con factura son varios pasos (cobro, factura, cobro de la
-- factura). Si la factura falla, el cobro de la cita queda y aquí se guarda por qué, para el aviso «Por revisar» de la Agenda
-- y su «Completar facturas». Se limpia cuando la factura queda emitida y cobrada.
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS factura_pendiente text;
CREATE INDEX IF NOT EXISTS citas_factura_pendiente_idx ON agenda.citas (id) WHERE factura_pendiente IS NOT NULL AND deleted_at IS NULL;
