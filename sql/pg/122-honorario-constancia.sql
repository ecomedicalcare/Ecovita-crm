-- 122 · hon-4a2 · Constancia anual de retención (docs/propuesta-hon4.md, P6 aprobada por Carlos el 17-dic-2026). El
-- enlace privado de un solo uso (120) también lleva la constancia, que es del médico y del año, no de una liquidación.
-- Idempotente.
ALTER TABLE nomina.honorario_enlaces ALTER COLUMN liquidacion_id DROP NOT NULL;
ALTER TABLE nomina.honorario_enlaces ADD COLUMN IF NOT EXISTS medico_id bigint REFERENCES clinico.medicos(id);
ALTER TABLE nomina.honorario_enlaces ADD COLUMN IF NOT EXISTS anio integer;
ALTER TABLE nomina.honorario_enlaces DROP CONSTRAINT IF EXISTS honorario_enlaces_doc_check;
ALTER TABLE nomina.honorario_enlaces ADD CONSTRAINT honorario_enlaces_doc_check CHECK (doc IN ('liquidacion', 'pago', 'constancia'));
ALTER TABLE nomina.honorario_enlaces DROP CONSTRAINT IF EXISTS honorario_enlaces_destino_check;
ALTER TABLE nomina.honorario_enlaces ADD CONSTRAINT honorario_enlaces_destino_check
  CHECK (CASE WHEN doc = 'constancia' THEN medico_id IS NOT NULL AND anio IS NOT NULL ELSE liquidacion_id IS NOT NULL END);
CREATE INDEX IF NOT EXISTS honorario_enlaces_medico_idx ON nomina.honorario_enlaces (medico_id, anio) WHERE doc = 'constancia';
