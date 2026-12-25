-- 150 · con-4: los documentos que el médico emite desde su consulta quedan ligados a ella (receta, órdenes, referimiento,
-- certificado) y nacen dos tipos de certificado: licencia médica y constancia de asistencia, con a quién van dirigidos y
-- las horas de llegada y salida. D7 (Carlos, 25-dic-2026): al recetar de nuevo un medicamento activo, el nuevo reemplaza al
-- anterior; se anota en qué consulta para devolverlo si esa consulta se reabre. Idempotente.
ALTER TABLE documentos.indicaciones ADD COLUMN IF NOT EXISTS consulta_id bigint REFERENCES clinico.hc_consultas (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS indicaciones_consulta_id_idx ON documentos.indicaciones (consulta_id) WHERE consulta_id IS NOT NULL;

ALTER TABLE documentos.certificados
  ADD COLUMN IF NOT EXISTS consulta_id  bigint REFERENCES clinico.hc_consultas (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dirigido_a   text,
  ADD COLUMN IF NOT EXISTS hora_llegada time,
  ADD COLUMN IF NOT EXISTS hora_salida  time;
CREATE INDEX IF NOT EXISTS certificados_consulta_id_idx ON documentos.certificados (consulta_id) WHERE consulta_id IS NOT NULL;

ALTER TABLE clinico.hc_tratamientos ADD COLUMN IF NOT EXISTS reemplazado_en_consulta bigint REFERENCES clinico.hc_consultas (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS hc_tratamientos_reemplazado_idx ON clinico.hc_tratamientos (reemplazado_en_consulta) WHERE reemplazado_en_consulta IS NOT NULL;
