-- ag-2e (docs/auditoria/agenda-2-cierre.md, decisión 5 de Carlos): quién aplicó el descuento de la cita. Queda al crear o
-- cambiar el descuento (el de la cita o el de un estudio) y sale en el recibo de la cita.
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS descuento_por bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL;
