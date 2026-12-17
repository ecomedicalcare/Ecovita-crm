-- 123 · hon-4b (docs/propuesta-hon4.md, P7–P9 aprobadas por Carlos el 17-dic-2026): portal «Mis honorarios».
-- El médico marca su liquidación «Conforme» (no hace falta para aprobar) y puede objetar una línea antes de que se
-- apruebe: la objeción queda marcada como suya y apunta a la parte que objetó. Idempotente.

ALTER TABLE nomina.honorario_liquidaciones ADD COLUMN IF NOT EXISTS conforme_en timestamptz;
ALTER TABLE nomina.honorario_liq_lineas ADD COLUMN IF NOT EXISTS por_medico boolean NOT NULL DEFAULT false;
ALTER TABLE nomina.honorario_liq_lineas ADD COLUMN IF NOT EXISTS parte_id bigint REFERENCES nomina.honorario_liq_partes(id);

-- La campana de quien gestiona busca las objeciones del médico que siguen pendientes
CREATE INDEX IF NOT EXISTS honorario_liq_lineas_medico_idx ON nomina.honorario_liq_lineas (liquidacion_id)
  WHERE por_medico AND estado = 'pendiente' AND deleted_at IS NULL;
