-- 084 · acc-1 · Llaves de acceso (passkeys, WebAuthn): huella, Face ID, Windows Hello o una llave física.
-- Plan en docs/plan-acceso.md. Cada usuario puede tener varias; se borran con deleted_at. Idempotente.
CREATE TABLE IF NOT EXISTS seguridad.llaves_acceso (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id    bigint NOT NULL REFERENCES seguridad.usuarios (id) ON DELETE CASCADE,
  credencial_id text NOT NULL,                       -- id de la credencial (base64url), lo manda el navegador al entrar
  clave_publica bytea NOT NULL,                      -- clave pública COSE; la privada nunca sale del equipo
  contador      bigint NOT NULL DEFAULT 0,           -- contador de firmas (detecta llaves clonadas)
  transportes   text[] NOT NULL DEFAULT '{}',
  respaldada    boolean NOT NULL DEFAULT false,      -- sincronizada (iCloud, Google…) o atada a un solo equipo
  nombre        text NOT NULL,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  ultimo_uso    timestamptz,
  deleted_at    timestamptz,
  CONSTRAINT llaves_acceso_nombre_chk CHECK (char_length(nombre) BETWEEN 1 AND 60)
);
CREATE UNIQUE INDEX IF NOT EXISTS llaves_acceso_credencial_uq ON seguridad.llaves_acceso (credencial_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS llaves_acceso_usuario_idx ON seguridad.llaves_acceso (usuario_id) WHERE deleted_at IS NULL;
