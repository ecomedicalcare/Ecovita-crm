-- 023 · Evaluación médica (evaluacion-2b): pruebas ocupacionales en una columna jsonb. Audiometría (umbrales por
-- frecuencia y oído), espirometría (FVC, FEV1, FEV1/FVC), valores de laboratorio y reporte de rayos X. La API la valida
-- con limpiarPruebasEval (packages/shared/src/evaluacion-pruebas.ts). No existe en el CRM PHP. Idempotente; no toca datos.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS pruebas jsonb;
