-- des-1 · Copia de los archivos del CRM viejo a la carpeta propia de Ecognia (docs/plan-desvincular-crm.md).
-- Un renglón por archivo encontrado en una columna de la base (o un ajuste): de dónde salió, a dónde se copió, su huella y
-- cómo terminó. La copia NO cambia la columna original: eso lo hace des-2, cuando las pantallas ya leen de Ecognia.
-- Repetible: lo copiado no se vuelve a copiar; dos filas con el mismo archivo (misma huella) comparten la copia.
CREATE TABLE IF NOT EXISTS sistema.archivos_copiados (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tabla       text NOT NULL,
  columna     text NOT NULL,
  fila_id     bigint NOT NULL,
  ruta_crm    text NOT NULL,
  ruta_nueva  text,
  sha256      text,
  bytes       integer,
  tipo        text,
  estado      text NOT NULL CHECK (estado IN ('copiado', 'faltante', 'rechazado', 'error')),
  error       text,
  fuente      text NOT NULL CHECK (fuente IN ('carpeta', 'web')),
  copiado_por bigint REFERENCES seguridad.usuarios (id),
  copiado_en  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tabla, columna, fila_id, ruta_crm)
);
CREATE INDEX IF NOT EXISTS archivos_copiados_sha_idx ON sistema.archivos_copiados (sha256) WHERE estado = 'copiado';
CREATE INDEX IF NOT EXISTS archivos_copiados_estado_idx ON sistema.archivos_copiados (estado);
