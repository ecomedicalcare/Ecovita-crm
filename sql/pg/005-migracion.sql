-- 005 · Registro de cada copia desde el CRM (MySQL → PostgreSQL): qué área, cuándo, quién y el informe por tabla.
CREATE TABLE IF NOT EXISTS sistema.migracion_corridas (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  area        text NOT NULL,
  usuario_id  bigint,
  inicio      timestamptz NOT NULL DEFAULT now(),
  fin         timestamptz,
  ok          boolean,
  informe     jsonb NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS migracion_corridas_area_idx ON sistema.migracion_corridas (area, inicio DESC);
