-- 094 · Empresas (empresas-7, plan-empresas §10): portal de la empresa.
-- Decisión de Carlos (9-dic-2026): RR. HH. entra con un enlace de un solo uso enviado a su correo, sin contraseña. Las
-- cuentas del portal son aparte de los usuarios del CRM (nunca tienen permisos del CRM) y se crean desde la ficha de la
-- empresa. El enlace vence en 15 minutos; la sesión, en 12 horas. Solo se guarda el hash de cada token.
-- La nómina que sube la empresa queda «recibida»: la clínica la revisa (nuevos, cambios, bajas) y la aplica o descarta;
-- nada cambia en Pacientes sin su visto bueno. Idempotente.

CREATE TABLE IF NOT EXISTS ocupacional.portal_usuarios (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id    bigint NOT NULL REFERENCES ocupacional.empresas(id),
  nombre        text NOT NULL,
  correo        text NOT NULL,
  activo        boolean NOT NULL DEFAULT true,
  ultimo_acceso timestamptz,
  creado_por    bigint REFERENCES seguridad.usuarios(id),
  creado_en     timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
-- Un correo, una cuenta (el enlace se pide solo con el correo).
CREATE UNIQUE INDEX IF NOT EXISTS portal_usuarios_correo_uq ON ocupacional.portal_usuarios (lower(correo)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS portal_usuarios_empresa_idx ON ocupacional.portal_usuarios (empresa_id) WHERE deleted_at IS NULL;

-- Enlaces de entrada y sesiones abiertas.
CREATE TABLE IF NOT EXISTS ocupacional.portal_tokens (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint NOT NULL REFERENCES ocupacional.portal_usuarios(id) ON DELETE CASCADE,
  tipo        text NOT NULL CHECK (tipo IN ('enlace', 'sesion')),
  token_hash  text NOT NULL UNIQUE,
  vence       timestamptz NOT NULL,
  usado_en    timestamptz,
  ip          text,
  agente      text,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS portal_tokens_usuario_idx ON ocupacional.portal_tokens (usuario_id, tipo, creado_en);

CREATE TABLE IF NOT EXISTS ocupacional.nominas_recibidas (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id   bigint NOT NULL REFERENCES ocupacional.empresas(id),
  usuario_id   bigint REFERENCES ocupacional.portal_usuarios(id),
  archivo      text NOT NULL DEFAULT '',
  filas        jsonb NOT NULL,
  total        integer NOT NULL,
  estado       text NOT NULL DEFAULT 'recibida' CHECK (estado IN ('recibida', 'aplicada', 'descartada')),
  revisado_por bigint REFERENCES seguridad.usuarios(id),
  revisado_en  timestamptz,
  creado_en    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS nominas_recibidas_empresa_idx ON ocupacional.nominas_recibidas (empresa_id, estado);
