-- 167 · pacs-d6 · visor avanzado en la nube (plan https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1, opción A elegida
-- por Carlos el 24-dic-2026; construir, 26-dic-2026).
-- La clave del visor: Ecognia la crea al tocar «Abrir en visor avanzado». Dura 30 minutos, abre UN solo estudio, solo
-- sirve para mirar y aquí se guarda solo su hash (como las claves del puente y del portal). El servidor de la nube
-- (Orthanc) pregunta por ella en /api/pacs/visor/validar. Idempotente.

CREATE TABLE IF NOT EXISTS pacs.visor_sesiones (
  id                 bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash         text        NOT NULL UNIQUE,
  estudio_id         bigint      NOT NULL REFERENCES pacs.estudios (id),
  study_instance_uid text        NOT NULL,
  usuario_id         bigint      NOT NULL REFERENCES seguridad.usuarios (id),
  ip                 text,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  vence_en           timestamptz NOT NULL,
  usos               integer     NOT NULL DEFAULT 0,
  ultimo_uso         timestamptz
);

-- «Acceso raro» (d6d): cuántos estudios abrió cada usuario en la última hora.
CREATE INDEX IF NOT EXISTS visor_sesiones_usuario ON pacs.visor_sesiones (usuario_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS visor_sesiones_vence ON pacs.visor_sesiones (vence_en);
