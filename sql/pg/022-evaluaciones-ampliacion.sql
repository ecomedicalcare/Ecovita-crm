-- 022 · Evaluación médica (evaluacion-2a bis): datos ampliados que pidió Carlos (18-nov-2026). No existen en el CRM PHP:
-- antecedentes quirúrgicos y alergias como listas, antecedentes laborales (puestos anteriores y accidentes), agudeza
-- visual, hallazgos y referidos a especialistas por sección, y la unidad en que se tomó la talla (cm o pies/pulgadas;
-- sv_talla se guarda siempre en cm). La API los valida con limpiarExtraEval (packages/shared/src/evaluacion-extra.ts).
-- Idempotente; no toca datos.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS quirurgicos jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS alergias jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS laborales jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS vision jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS hallazgos jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS referidos jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS sv_talla_unidad text;
