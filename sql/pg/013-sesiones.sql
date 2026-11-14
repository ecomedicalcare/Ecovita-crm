-- 013 · Sesiones de Ecognia (antes jwt_sesiones y jwt_sesiones_nombres en el MySQL) y enlaces de un solo uso
-- (antes auth_tokens). No se copian del CRM: al pasar a PostgreSQL todos vuelven a iniciar sesión.

-- Un registro por refresh token emitido: cerrar sesión de verdad, rotar el token y detectar su reutilización.
CREATE TABLE IF NOT EXISTS seguridad.sesiones (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  jti_hash    text NOT NULL UNIQUE,        -- SHA-256 del jti del refresh token (nunca el token)
  familia     uuid NOT NULL,               -- cadena de rotación; se revoca completa si se reutiliza un token
  expira_en   timestamptz NOT NULL,
  revocado_en timestamptz,
  ip          text,
  agente      text,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sesiones_familia_idx ON seguridad.sesiones (familia);
CREATE INDEX IF NOT EXISTS sesiones_usuario_idx ON seguridad.sesiones (usuario_id);
CREATE INDEX IF NOT EXISTS sesiones_expira_idx ON seguridad.sesiones (expira_en);

-- Nombre que la persona le pone a una sesión (familia) en Mi perfil › Seguridad.
CREATE TABLE IF NOT EXISTS seguridad.sesion_nombres (
  familia        uuid PRIMARY KEY,
  usuario_id     bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  nombre         text NOT NULL,
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sesion_nombres_usuario_idx ON seguridad.sesion_nombres (usuario_id);

-- Enlaces de un solo uso (restablecer contraseña, verificar correo, invitación): solo el SHA-256 del token.
CREATE TABLE IF NOT EXISTS seguridad.tokens (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id   bigint REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,  -- vacío: pedido sin cuenta (cuenta para el freno por red)
  tipo         text NOT NULL CHECK (tipo IN ('reset', 'verificar', 'invitacion')),
  token_hash   text NOT NULL UNIQUE,
  expira_en    timestamptz NOT NULL,
  usado_en     timestamptz,
  ip_solicitud text,
  creado_en    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tokens_usuario_idx ON seguridad.tokens (usuario_id, tipo);
CREATE INDEX IF NOT EXISTS tokens_ip_idx ON seguridad.tokens (ip_solicitud, creado_en);
