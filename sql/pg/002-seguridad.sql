-- 002 · Seguridad: usuarios, permisos (normalizados), preferencias, dispositivos de confianza, intentos y contraseñas.
CREATE TABLE IF NOT EXISTS seguridad.usuarios (
  id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario                text NOT NULL,
  email                  text,
  google_id              text,
  password_hash          text,
  nombre                 text NOT NULL DEFAULT '',
  telefono               text,
  foto                   text,
  bio                    text,
  especialidad           text,
  exequatur              text,
  rol                    text NOT NULL DEFAULT 'visor',  -- superadmin, admin, editor, visor y los roles propios del CRM
  activo                 boolean NOT NULL DEFAULT true,
  ultimo_acceso          timestamptz,
  ip_ultimo_acceso       text,
  intentos_fallidos      integer NOT NULL DEFAULT 0,
  bloqueado_hasta        timestamptz,
  password_cambiado_en   timestamptz,
  requiere_cambio_password boolean NOT NULL DEFAULT false,
  dosfa_secreto          text,
  dosfa_activo           boolean NOT NULL DEFAULT false,
  dosfa_respaldo         jsonb,
  dosfa_ultimo_paso      bigint,
  max_sesiones           smallint,
  origen                 text,
  email_verificado_en    timestamptz,
  aprobado_por           bigint,
  aprobado_en            timestamptz,
  solicitud_nota         text,
  registro_ip            text,
  notas_internas         text,
  creado_en              timestamptz NOT NULL DEFAULT now(),
  creado_por             bigint,
  actualizado_en         timestamptz NOT NULL DEFAULT now(),
  actualizado_por        bigint,
  deleted_at             timestamptz,
  deleted_by             bigint,
  motivo_borrado         text,
  legacy_id              bigint UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_usuario_uq ON seguridad.usuarios (lower(usuario)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS usuarios_email_idx ON seguridad.usuarios (lower(email));
DROP TRIGGER IF EXISTS usuarios_tocar ON seguridad.usuarios;
CREATE TRIGGER usuarios_tocar BEFORE UPDATE ON seguridad.usuarios FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

-- Permisos: antes una columna por permiso (140); ahora una fila por permiso concedido.
CREATE TABLE IF NOT EXISTS seguridad.usuario_permisos (
  usuario_id bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  permiso    text NOT NULL,
  PRIMARY KEY (usuario_id, permiso)
);
CREATE TABLE IF NOT EXISTS seguridad.rol_permisos (
  rol            text NOT NULL,
  permiso        text NOT NULL,
  valor          boolean NOT NULL DEFAULT false,
  modulo         text NOT NULL DEFAULT 'general',
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  legacy_id      bigint UNIQUE,
  PRIMARY KEY (rol, permiso)
);
CREATE TABLE IF NOT EXISTS seguridad.usuario_preferencias (
  usuario_id     bigint PRIMARY KEY REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  prefs          jsonb NOT NULL DEFAULT '{}',
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS seguridad.dispositivos_confianza (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  nombre     text,
  ip         text,
  vence_en   timestamptz,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  legacy_id  bigint UNIQUE
);
-- Intentos fallidos de acceso y de verificación de documentos (login_intentos_fallidos + login_attempts + validacion_intentos).
CREATE TABLE IF NOT EXISTS seguridad.intentos_acceso (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo         text NOT NULL DEFAULT 'login',
  usuario_id   bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL,
  usuario_intentado text,
  motivo       text,
  ip           text,
  agente       text,
  token        text,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  legacy_tabla text,
  legacy_id    bigint,
  CONSTRAINT intentos_legacy_uq UNIQUE (legacy_tabla, legacy_id)
);
CREATE INDEX IF NOT EXISTS intentos_ip_idx ON seguridad.intentos_acceso (ip, creado_en DESC);
CREATE TABLE IF NOT EXISTS seguridad.cambios_password (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id        bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  password_anterior text,
  cambiado_por      bigint,
  motivo            text,
  ip                text,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  legacy_id         bigint UNIQUE
);
