-- ag-4 (docs/auditoria/flujo-4-sin-cita.md, camino A, decisiones de Carlos 27-nov): la factura de un estudio a un
-- paciente (en Ventas o en el POS) crea su cita sola, completada a la hora de la factura, con PACS, evaluación e insumos.
-- * items.requiere_cita: «Se agenda (crea cita)». Al empezar, encendido en todos los servicios (D-A1).
-- * lineas.medico_id: el médico de cada estudio (producción por médico; también lo usa el cierre por médico, ag-2 §4.4).
-- * documentos.paciente_atendido_id: factura a una empresa y la cita a nombre del paciente atendido (D-A4).
-- * citas.venta_id: la factura que creó (o cobró) la cita. Una cita por factura (índice único); el 055 ya da una factura
--   vigente por cita.
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS requiere_cita boolean;
UPDATE finanzas.items SET requiere_cita = (coalesce(tipo_item, 'servicio') = 'servicio') WHERE requiere_cita IS NULL;
ALTER TABLE finanzas.items ALTER COLUMN requiere_cita SET DEFAULT false;
ALTER TABLE finanzas.items ALTER COLUMN requiere_cita SET NOT NULL;

ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS medico_id bigint REFERENCES clinico.medicos (id);
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS paciente_atendido_id bigint REFERENCES clinico.pacientes (id);
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS venta_id bigint REFERENCES ventas.documentos (id);
CREATE UNIQUE INDEX IF NOT EXISTS citas_venta_uq ON agenda.citas (venta_id) WHERE venta_id IS NOT NULL AND deleted_at IS NULL;
