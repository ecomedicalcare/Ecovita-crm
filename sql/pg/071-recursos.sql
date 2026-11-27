-- ag-1c parte 2 (docs/auditoria/agenda-1-nueva-cita.md, §3.7): salas y equipos. Cada ítem dice qué sala o equipo usa
-- (Carlos, 27-nov: «en el ítem»); la cita lo copia en cada estudio, y dos citas que usan el mismo a la misma hora chocan
-- aunque sean de médicos distintos.
CREATE TABLE IF NOT EXISTS agenda.recursos (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre      text NOT NULL,
  tipo        text NOT NULL DEFAULT 'equipo' CHECK (tipo IN ('sala', 'equipo')),
  notas       text,
  activo      boolean NOT NULL DEFAULT true,
  creado_por  bigint,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  deleted_by  bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS recursos_nombre_uq ON agenda.recursos (lower(nombre)) WHERE deleted_at IS NULL;

ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS recurso_id bigint REFERENCES agenda.recursos(id);
ALTER TABLE agenda.cita_estudios ADD COLUMN IF NOT EXISTS recurso_id bigint REFERENCES agenda.recursos(id);
CREATE INDEX IF NOT EXISTS cita_estudios_recurso_idx ON agenda.cita_estudios (recurso_id) WHERE recurso_id IS NOT NULL AND deleted_at IS NULL;
