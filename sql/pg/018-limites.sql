-- 018 · Límites de intentos y tokens de un solo uso compartidos por todos los procesos de la API (auditoría H-10).
-- Antes vivían en la memoria de cada proceso: un reinicio (cada despliegue) o un segundo proceso los ponía en cero.
-- Cada fila es un intento dentro de una ventana (clave = qué se limita + quién: «cert:ip», «cita:ip», «2fa:jti»…).
CREATE TABLE IF NOT EXISTS seguridad.limites (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave     text NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS limites_clave_idx ON seguridad.limites (clave, creado_en DESC);
CREATE INDEX IF NOT EXISTS limites_creado_idx ON seguridad.limites (creado_en);

-- Tokens firmados que ya se usaron (acceso pendiente del 2FA): no se pueden reutilizar mientras no venzan.
CREATE TABLE IF NOT EXISTS seguridad.tokens_gastados (
  jti      text PRIMARY KEY,
  vence_en timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS tokens_gastados_vence_idx ON seguridad.tokens_gastados (vence_en);
