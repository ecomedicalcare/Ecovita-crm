-- 133 · inf-4 (plan docs/plan-informe-pacs.md §B, aprobado por Carlos el 21-dic-2026): frases rápidas del informe de PACS.
-- Al escribir «/» en la hoja se abren las frases de la modalidad y de la sección donde está el cursor (vacío = todas).
-- El HTML pasa por el mismo saneador del informe y puede llevar campos (<span data-campo>). Idempotente.
CREATE TABLE IF NOT EXISTS pacs.frases (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  atajo          text NOT NULL,
  titulo         text NOT NULL,
  html           text NOT NULL DEFAULT '',
  modalidad      text,
  seccion        text,
  activa         boolean NOT NULL DEFAULT true,
  orden          integer NOT NULL DEFAULT 0,
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint
);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'frases_seccion_ck') THEN
  ALTER TABLE pacs.frases ADD CONSTRAINT frases_seccion_ck CHECK (seccion IS NULL OR seccion IN ('tecnica', 'hallazgos', 'conclusion', 'recomendaciones'));
END IF; END $$;
CREATE INDEX IF NOT EXISTS frases_modalidad_idx ON pacs.frases (modalidad) WHERE deleted_at IS NULL;
DROP TRIGGER IF EXISTS frases_tocar ON pacs.frases;
CREATE TRIGGER frases_tocar BEFORE UPDATE ON pacs.frases FOR EACH ROW EXECUTE FUNCTION sistema.tocar();
