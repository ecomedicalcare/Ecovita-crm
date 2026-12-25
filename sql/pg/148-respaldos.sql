-- 148 · res-1 (docs/plan-respaldos.md): respaldo diario de la base, cifrado y guardado en la carpeta privada.
-- respaldo_claves guarda solo la clave PÚBLICA: la que abre los respaldos la tiene Carlos fuera del CRM, así que ni el
-- servidor ni quien entre a la base puede leer un respaldo. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.respaldo_claves (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  publica    text        NOT NULL UNIQUE,          -- X25519, base64url
  huella     text        NOT NULL,                 -- 8 letras para reconocerla en la pantalla y en el papel
  activa     boolean     NOT NULL DEFAULT true,
  creado_por bigint,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS respaldo_claves_una_activa ON sistema.respaldo_claves (activa) WHERE activa;

CREATE TABLE IF NOT EXISTS sistema.respaldos (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo       text        NOT NULL CHECK (tipo IN ('auto', 'manual')),
  estado     text        NOT NULL DEFAULT 'en_curso' CHECK (estado IN ('en_curso', 'listo', 'error')),
  archivo    text,                                  -- nombre dentro de <carpeta privada>/respaldos
  bytes      bigint,
  sha256     text,
  tablas     integer,
  filas      bigint,
  huella     text        NOT NULL,                  -- clave con la que se abre
  error      text,
  creado_por bigint,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  latido_en  timestamptz NOT NULL DEFAULT now(),    -- señal de vida: sin ella 10 minutos, se dio por cortado
  fin_en     timestamptz,
  deleted_at timestamptz                            -- el archivo se borró por la regla 7/4/12
);
-- Candado: un solo respaldo a la vez, aunque haya varios procesos de la API
CREATE UNIQUE INDEX IF NOT EXISTS respaldos_uno_en_curso ON sistema.respaldos (estado) WHERE estado = 'en_curso';
CREATE INDEX IF NOT EXISTS respaldos_recientes ON sistema.respaldos (creado_en DESC) WHERE deleted_at IS NULL;
