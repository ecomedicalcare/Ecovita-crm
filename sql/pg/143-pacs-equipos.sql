-- 143 · pacs-d1 (docs/plan-pacs-equipos.md, aprobado por Carlos el 22-dic-2026: D1–D8 y N1–N4 como se recomendaron).
-- Base para que los equipos de imágenes manden sus estudios solos por medio del puente de la clínica (Orthanc):
--   · pacs.puentes: la clave del puente (aquí solo su hash), con vencimiento y revocable desde Configuración › PACS.
--   · pacs.equipos: cada equipo con su AE Title; solo los dados de alta entran directo al estudio.
--   · pacs.estudios / pacs.archivos: los datos DICOM (UID del estudio, de la serie y de la instancia).
--   · pacs.sin_asignar: la bandeja de lo que no coincide (número de estudio E ID del paciente; nada por adivinanza, P0).
--   · pacs.puente_eventos: contactos con error, rechazos y avisos del puente.
-- Idempotente.

CREATE TABLE IF NOT EXISTS pacs.puentes (
  id              bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre          text        NOT NULL,
  token_hash      text        NOT NULL UNIQUE,
  estado          text        NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'revocado')),
  vence_el        date,
  ultima_conexion timestamptz,
  ultima_ip       text,
  version         text,
  cola            integer,
  ultimo_error    text,
  creado_por      bigint      REFERENCES seguridad.usuarios (id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  revocado_por    bigint      REFERENCES seguridad.usuarios (id),
  revocado_en     timestamptz,
  deleted_at      timestamptz
);

CREATE TABLE IF NOT EXISTS pacs.equipos (
  id             bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre         text        NOT NULL,
  modalidad      text        NOT NULL,
  ae_title       text        NOT NULL,
  ip             text,
  puerto         integer     CHECK (puerto IS NULL OR puerto BETWEEN 1 AND 65535),
  con_lista      boolean     NOT NULL DEFAULT true,
  activo         boolean     NOT NULL DEFAULT true,
  creado_por     bigint      REFERENCES seguridad.usuarios (id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz,
  deleted_at     timestamptz
);
-- El AE Title identifica al equipo en la red DICOM: no puede repetirse entre los vigentes.
CREATE UNIQUE INDEX IF NOT EXISTS equipos_ae_title_uq ON pacs.equipos (upper(ae_title)) WHERE deleted_at IS NULL;

ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS study_instance_uid text;
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS equipo_id bigint REFERENCES pacs.equipos (id);
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS origen text NOT NULL DEFAULT 'manual';
DO $$ BEGIN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_origen_chk CHECK (origen IN ('manual', 'equipo'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- La lista de trabajo busca por número de estudio (AccessionNumber) sin distinguir mayúsculas.
CREATE INDEX IF NOT EXISTS estudios_numero_upper_idx ON pacs.estudios (upper(numero_estudio)) WHERE deleted_at IS NULL;

ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS sop_instance_uid text;
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS series_instance_uid text;
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS numero_serie integer;
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS numero_instancia integer;
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS es_cine boolean NOT NULL DEFAULT false;
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS equipo_id bigint REFERENCES pacs.equipos (id);
-- Repetir un envío nunca duplica: cada imagen DICOM se reconoce por su SOPInstanceUID (también si se borró después).
CREATE UNIQUE INDEX IF NOT EXISTS archivos_sop_uq ON pacs.archivos (sop_instance_uid) WHERE sop_instance_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS pacs.sin_asignar (
  id                  bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  puente_id           bigint      REFERENCES pacs.puentes (id),
  equipo_id           bigint      REFERENCES pacs.equipos (id),
  motivo              text        NOT NULL CHECK (motivo IN ('sin_numero', 'estudio_no_existe', 'sin_paciente', 'paciente_distinto',
                                    'cancelado', 'firmado', 'equipo_desconocido')),
  sop_instance_uid    text        NOT NULL UNIQUE,
  study_instance_uid  text,
  series_instance_uid text,
  numero_serie        integer,
  numero_instancia    integer,
  es_cine             boolean     NOT NULL DEFAULT false,
  accession           text,
  paciente_id_equipo  text,
  paciente_nombre     text,
  fecha_nacimiento    text,
  sexo                text,
  modalidad           text,
  estacion_ae         text,
  fecha_estudio       text,
  estudio_propuesto   bigint      REFERENCES pacs.estudios (id),
  ruta_relativa       text        NOT NULL,
  tipo_mime           text,
  extension           text,
  tamano_bytes        integer,
  ancho_px            integer,
  alto_px             integer,
  recibida_en         timestamptz NOT NULL DEFAULT now(),
  asignada_estudio_id bigint      REFERENCES pacs.estudios (id),
  asignada_archivo_id bigint      REFERENCES pacs.archivos (id),
  resuelta_en         timestamptz,
  resuelta_por        bigint      REFERENCES seguridad.usuarios (id),
  descartada          boolean     NOT NULL DEFAULT false,
  motivo_descarte     text
);
CREATE INDEX IF NOT EXISTS sin_asignar_pend_idx ON pacs.sin_asignar (recibida_en DESC) WHERE resuelta_en IS NULL;

CREATE TABLE IF NOT EXISTS pacs.puente_eventos (
  id        bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  puente_id bigint      REFERENCES pacs.puentes (id),
  tipo      text        NOT NULL CHECK (tipo IN ('estado', 'error', 'rechazo')),
  detalle   text,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS puente_eventos_idx ON pacs.puente_eventos (puente_id, creado_en DESC);
