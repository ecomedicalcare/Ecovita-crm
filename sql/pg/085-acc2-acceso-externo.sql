-- 085 · acc-2/acc-3 · Entrar con Google y con Microsoft (docs/plan-acceso.md). google_id ya existe (002); se agrega el
-- identificador de Microsoft (inquilino:objeto, estable aunque cambie el correo) y los índices de búsqueda. Idempotente.
ALTER TABLE seguridad.usuarios ADD COLUMN IF NOT EXISTS microsoft_id text;
CREATE INDEX IF NOT EXISTS usuarios_google_id_idx ON seguridad.usuarios (google_id) WHERE google_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS usuarios_microsoft_id_idx ON seguridad.usuarios (microsoft_id) WHERE microsoft_id IS NOT NULL AND deleted_at IS NULL;
