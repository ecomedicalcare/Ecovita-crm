-- 134 · inf-3b (plan docs/plan-informe-pacs.md §3, aprobado por Carlos el 21-dic-2026): plantillas de PACS.
-- * Variantes ligadas: cada plantilla puede tener su pareja de la otra clasificación (normal ↔ patológica). En el informe
--   se pasa de una a otra conservando lo ya llenado en los campos.
-- * Versiones: antes de cada cambio se guarda cómo estaba; se puede «Restaurar».
-- El uso (informes que la aplicaron) se cuenta con pacs.informes.plantilla_id, sin columna nueva. Idempotente.
ALTER TABLE pacs.plantillas_informe ADD COLUMN IF NOT EXISTS pareja_id bigint;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plantillas_informe_pareja_fk') THEN
  ALTER TABLE pacs.plantillas_informe ADD CONSTRAINT plantillas_informe_pareja_fk FOREIGN KEY (pareja_id) REFERENCES pacs.plantillas_informe(id) ON DELETE SET NULL;
END IF; END $$;

CREATE TABLE IF NOT EXISTS pacs.plantillas_versiones (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plantilla_id         bigint NOT NULL REFERENCES pacs.plantillas_informe(id) ON DELETE CASCADE,
  version              integer NOT NULL,
  nombre               text,
  clasificacion        text,
  tecnica_base         text,
  hallazgos_base       text,
  conclusion_base      text,
  recomendaciones_base text,
  motivo               text,
  creado_por           bigint,
  creado_en            timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS plantillas_versiones_uq ON pacs.plantillas_versiones (plantilla_id, version);
CREATE INDEX IF NOT EXISTS informes_plantilla_id_idx ON pacs.informes (plantilla_id) WHERE deleted_at IS NULL;
