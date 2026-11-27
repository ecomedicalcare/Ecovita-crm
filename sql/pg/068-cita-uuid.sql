-- ag-1a (docs/auditoria/agenda-1-nueva-cita.md, A1): el modal manda una clave por cita nueva. Si la misma petición llega
-- dos veces (doble clic, la red que reintenta), la segunda devuelve la cita ya creada en vez de crear otra.
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS uuid_cliente uuid;
CREATE UNIQUE INDEX IF NOT EXISTS citas_uuid_cliente_uq ON agenda.citas (uuid_cliente) WHERE uuid_cliente IS NOT NULL;
