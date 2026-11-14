-- 004 · Clínico (núcleo): empresas de salud ocupacional, especialidades, médicos con su horario y pacientes.
CREATE TABLE IF NOT EXISTS ocupacional.empresas (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre             text NOT NULL,
  nombre_comercial   text,
  rnc                text,
  sector             text,
  cantidad_empleados integer,
  contacto_nombre    text,
  contacto_cargo     text,
  contacto_email     text,
  contacto_telefono  text,
  telefono           text,
  email              text,
  direccion          text,
  notas              text,
  logo               text,
  activo             boolean NOT NULL DEFAULT true,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  creado_por         bigint,
  actualizado_en     timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,
  deleted_by         bigint,
  legacy_id          bigint UNIQUE
);
DROP TRIGGER IF EXISTS empresas_tocar ON ocupacional.empresas;
CREATE TRIGGER empresas_tocar BEFORE UPDATE ON ocupacional.empresas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.especialidades (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre      text NOT NULL,
  descripcion text,
  icono       text,
  orden       integer NOT NULL DEFAULT 0,
  activo      boolean NOT NULL DEFAULT true,
  legacy_id   bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS clinico.medicos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre          text NOT NULL,
  apellido        text NOT NULL DEFAULT '',
  sexo            text NOT NULL DEFAULT 'M' CHECK (sexo IN ('M','F')),
  cedula          text,
  fecha_nacimiento date,
  especialidad_id bigint REFERENCES clinico.especialidades(id) ON DELETE SET NULL,
  subespecialidad text,
  consultorio     text,
  exequatur       text,
  cmd             text,
  telefono        text,
  telefono_alt    text,
  email           text,
  direccion       text,
  notas           text,
  usuario_id      bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL,
  foto            text,
  firma           text,
  sello           text,
  sello_forma     text NOT NULL DEFAULT 'circular' CHECK (sello_forma IN ('circular','rectangular')),
  activo          boolean NOT NULL DEFAULT true,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  deleted_by      bigint,
  motivo_borrado  text,
  legacy_id       bigint UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS medicos_usuario_uq ON clinico.medicos (usuario_id) WHERE usuario_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS medicos_buscar_idx ON clinico.medicos USING gin (sistema.sin_tildes(nombre || ' ' || apellido) gin_trgm_ops);
DROP TRIGGER IF EXISTS medicos_tocar ON clinico.medicos;
CREATE TRIGGER medicos_tocar BEFORE UPDATE ON clinico.medicos FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS clinico.medico_horarios (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  medico_id   bigint NOT NULL REFERENCES clinico.medicos(id) ON DELETE CASCADE,
  dia_semana  smallint NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
  hora_inicio time NOT NULL,
  hora_fin    time NOT NULL CHECK (hora_fin > hora_inicio),
  activo      boolean NOT NULL DEFAULT true,
  legacy_id   bigint UNIQUE
);

CREATE TABLE IF NOT EXISTS clinico.pacientes (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo           text,
  nombre           text NOT NULL,
  apellido         text NOT NULL DEFAULT '',
  sexo             text NOT NULL DEFAULT 'Otro' CHECK (sexo IN ('M','F','Otro')),
  fecha_nacimiento date,
  cedula           text,
  pasaporte        text,
  sin_documento    boolean NOT NULL DEFAULT false,
  nacionalidad     text,
  telefono         text,
  telefono2        text,
  email            text,
  direccion        text,
  foto             text,
  notas            text,
  etiquetas        text[] NOT NULL DEFAULT '{}',
  empresa_id       bigint REFERENCES ocupacional.empresas(id) ON DELETE SET NULL,
  es_menor         boolean NOT NULL DEFAULT false,
  tutor_nombre     text,
  tutor_parentesco text,
  tutor_cedula     text,
  tutor_telefono   text,
  activo           boolean NOT NULL DEFAULT true,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  creado_por       bigint,
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  actualizado_por  bigint,
  deleted_at       timestamptz,
  deleted_by       bigint,
  motivo_borrado   text,
  -- Respaldo de la historia clínica que guardaba la papelera del CRM (se recupera al restaurar)
  papelera_hc      jsonb,
  legacy_id        bigint UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS pacientes_codigo_uq ON clinico.pacientes (codigo) WHERE codigo IS NOT NULL;
CREATE INDEX IF NOT EXISTS pacientes_cedula_idx ON clinico.pacientes (cedula) WHERE cedula IS NOT NULL;
CREATE INDEX IF NOT EXISTS pacientes_buscar_idx ON clinico.pacientes USING gin (sistema.sin_tildes(nombre || ' ' || apellido) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS pacientes_alta_idx ON clinico.pacientes (creado_en DESC) WHERE deleted_at IS NULL;
DROP TRIGGER IF EXISTS pacientes_tocar ON clinico.pacientes;
CREATE TRIGGER pacientes_tocar BEFORE UPDATE ON clinico.pacientes FOR EACH ROW EXECUTE FUNCTION sistema.tocar();
