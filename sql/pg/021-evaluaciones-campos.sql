-- 021 · Evaluación médica (evaluacion-2): columnas que el CRM crea solo con evAsegurarColumnas() y que la copia
-- inicial no traía: resultado de cada droga del panel toxicológico y la observación general de estudios.
-- Idempotente; no toca datos.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS est_tox_thc_resultado text;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS est_tox_coc_resultado text;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS est_tox_amp_resultado text;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS est_tox_opi_resultado text;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS est_tox_pcp_resultado text;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS est_obs text;
