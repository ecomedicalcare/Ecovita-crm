-- 127 · qr-1 (docs/plan-documentos-acceso.md §6, Q1–Q6 aprobados por Carlos el 18-dic-2026): validación pública única
-- en /validar/:codigo. Bitácora de cada consulta del QR (sin datos del paciente; la IP va con huella HMAC) y código
-- opaco para el médico-legal (el viejo ?c=&h= sigue validando). Idempotente.
CREATE TABLE IF NOT EXISTS seguridad.validaciones (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo      text NOT NULL,
  accion    text NOT NULL DEFAULT 'consulta',
  resultado text NOT NULL,
  ip_huella text,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS validaciones_creado_idx ON seguridad.validaciones (creado_en DESC);
CREATE INDEX IF NOT EXISTS validaciones_tipo_idx ON seguridad.validaciones (tipo, creado_en DESC);

ALTER TABLE documentos.medico_legales ADD COLUMN IF NOT EXISTS token_pub text;
CREATE UNIQUE INDEX IF NOT EXISTS medico_legales_token_pub_idx ON documentos.medico_legales (token_pub) WHERE token_pub IS NOT NULL;
