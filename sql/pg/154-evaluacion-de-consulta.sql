-- 154 · fcu-3b (N2): la evaluación ocupacional se atiende en el Consultorio. La evaluación que el médico abre desde su
-- consulta queda ligada a ella: sale en «Documentos de esta consulta» y trae sus signos vitales. Idempotente.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS consulta_id bigint REFERENCES clinico.hc_consultas (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS evaluaciones_consulta_id_idx ON clinico.evaluaciones (consulta_id) WHERE consulta_id IS NOT NULL;
