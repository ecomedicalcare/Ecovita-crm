-- 032 · Reporte de salud (reporte-salud-3, M11): seguimiento de los pacientes prioritarios. Por cada evaluación
-- prioritaria se guarda si ya se atendió (quién, cuándo y una nota) y la tarea de seguimiento creada desde el reporte.
-- No existe en el CRM PHP (la lista era solo informativa). «Deshacer» = deleted_at. Idempotente; no toca datos.
CREATE TABLE IF NOT EXISTS ocupacional.rs_seguimiento (
  evaluacion_id bigint PRIMARY KEY REFERENCES clinico.evaluaciones(id) ON DELETE CASCADE,
  atendido_en   timestamptz,
  atendido_por  bigint,
  nota          text,
  tarea_id      bigint,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
