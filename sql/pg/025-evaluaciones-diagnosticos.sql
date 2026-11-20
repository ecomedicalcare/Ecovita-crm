-- 025 · Evaluación médica (evaluacion-2c): diagnósticos CIE-10 (sugeridos por el motor de hallazgos o buscados por el
-- médico), la post-evaluación (recomendaciones, alertas críticas y estudios complementarios) y las decisiones del médico
-- sobre lo sugerido (confirmado / descartado, como traza). La API los valida con limpiarDiagEval
-- (packages/shared/src/evaluacion-diag.ts). No existen en el CRM PHP. Idempotente; no toca datos.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS diagnosticos jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS post jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS decisiones jsonb;
