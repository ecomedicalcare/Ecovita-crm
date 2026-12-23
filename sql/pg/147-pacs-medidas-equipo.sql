-- 147 · pacs-d3c: las medidas que el ecógrafo manda en un DICOM SR (DBP, LF, CC…). El puente las lee y Ecognia las
-- guarda con el estudio, con las mismas reglas de unión que las imágenes. Si no se pueden unir, quedan sin estudio
-- (estudio_id NULL) y se unen al asignar a un estudio las imágenes de ese mismo estudio DICOM en la bandeja.
-- Idempotente.
CREATE TABLE IF NOT EXISTS pacs.medidas_equipo (
  id                 bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id         bigint      REFERENCES pacs.estudios (id),
  puente_id          bigint      REFERENCES pacs.puentes (id),
  equipo_id          bigint      REFERENCES pacs.equipos (id),
  sop_instance_uid   text        NOT NULL UNIQUE,
  study_instance_uid text,
  medidas            jsonb       NOT NULL,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);
CREATE INDEX IF NOT EXISTS medidas_equipo_estudio ON pacs.medidas_equipo (estudio_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS medidas_equipo_study ON pacs.medidas_equipo (study_instance_uid) WHERE estudio_id IS NULL AND deleted_at IS NULL;
