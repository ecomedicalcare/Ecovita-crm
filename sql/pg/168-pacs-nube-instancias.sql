-- 168 · pacs-d6b · el puente sube cada original DICOM al visor avanzado en la nube (plan
-- https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1). En cada latido avisa qué imágenes ya subieron; aquí queda cuáles
-- están en la nube (por UID, así sirve también para lo que todavía está en la bandeja sin asignar). Idempotente.

CREATE TABLE IF NOT EXISTS pacs.nube_instancias (
  sop_instance_uid   text        PRIMARY KEY,
  study_instance_uid text        NOT NULL,
  puente_id          bigint      REFERENCES pacs.puentes (id),
  subido_en          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS nube_instancias_study ON pacs.nube_instancias (study_instance_uid);

-- Cuántos originales esperan subir en cada puente (aviso «Originales sin subir», d6d).
ALTER TABLE pacs.puentes ADD COLUMN IF NOT EXISTS cola_nube integer;
ALTER TABLE pacs.puentes ADD COLUMN IF NOT EXISTS ultima_subida_nube timestamptz;
