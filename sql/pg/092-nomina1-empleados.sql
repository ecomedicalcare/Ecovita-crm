-- 092 · Nómina nom-1 (plan-nomina §6, §4b y §5): empleados propios del centro, su historial de salario, departamentos,
-- cargos con escala salarial, centros de costo, dependientes, formación y habilitación, documentos privados y lotes de
-- importación. No se mezcla con ocupacional.empleados (empleados de las empresas cliente). Un empleado se enlaza con su
-- usuario y su médico; no se copian datos. Dinero en numeric(18,2); borrado lógico; idempotente.

CREATE TABLE IF NOT EXISTS nomina.departamentos (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre     text NOT NULL,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS departamentos_nombre_idx ON nomina.departamentos (lower(nombre)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS nomina.centros_costo (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo     text NOT NULL,
  nombre     text NOT NULL,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS centros_costo_codigo_idx ON nomina.centros_costo (lower(codigo)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS nomina.cargos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre          text NOT NULL,
  departamento_id bigint REFERENCES nomina.departamentos(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS cargos_nombre_idx ON nomina.cargos (lower(nombre)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cargos_departamento_idx ON nomina.cargos (departamento_id);

-- Escala salarial por cargo (Kontab «Nivel salarial»): cada nivel con su mínimo y su máximo mensual
CREATE TABLE IF NOT EXISTS nomina.cargo_niveles (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cargo_id   bigint NOT NULL REFERENCES nomina.cargos(id) ON DELETE CASCADE,
  nivel      text NOT NULL,
  minimo     numeric(18,2) NOT NULL CHECK (minimo >= 0),
  maximo     numeric(18,2) NOT NULL,
  deleted_at timestamptz,
  CHECK (maximo >= minimo)
);
CREATE UNIQUE INDEX IF NOT EXISTS cargo_niveles_uno_idx ON nomina.cargo_niveles (cargo_id, lower(nivel)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS nomina.importaciones (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  archivo      text,
  nuevos       integer NOT NULL DEFAULT 0,
  actualizados integer NOT NULL DEFAULT 0,
  omitidos     integer NOT NULL DEFAULT 0,
  creado_por   bigint REFERENCES seguridad.usuarios(id),
  creado_en    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS nomina.empleados (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo               text NOT NULL,
  nombres              text NOT NULL,
  apellidos            text NOT NULL,
  documento            text NOT NULL,
  sexo                 text CHECK (sexo IN ('M', 'F')),
  nacimiento           date,
  telefono             text,
  correo               text,
  direccion            text,
  nss                  text,
  tipo                 text NOT NULL DEFAULT 'fijo'
                       CHECK (tipo IN ('fijo', 'temporal', 'por_obra', 'medico_asalariado', 'honorarios')),
  -- Los dueños que trabajan y cobran salario cuentan como trabajadores (plan §2b punto 4)
  socio                boolean NOT NULL DEFAULT false,
  departamento_id      bigint REFERENCES nomina.departamentos(id),
  cargo_id             bigint REFERENCES nomina.cargos(id),
  nivel_id             bigint REFERENCES nomina.cargo_niveles(id),
  centro_costo_id      bigint REFERENCES nomina.centros_costo(id),
  usuario_id           bigint REFERENCES seguridad.usuarios(id),
  medico_id            bigint REFERENCES clinico.medicos(id),
  ingreso              date NOT NULL,
  estado               text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'baja')),
  salida               date,
  motivo_salida        text,
  forma_pago           text NOT NULL DEFAULT 'transferencia' CHECK (forma_pago IN ('transferencia', 'cheque', 'efectivo')),
  banco                text,
  tipo_cuenta          text CHECK (tipo_cuenta IN ('ahorro', 'corriente')),
  -- La cuenta va cifrada (lib/cifrado, AES-256-GCM); en pantalla solo los 4 últimos dígitos (plan §6)
  cuenta_cifrada       bytea,
  cuenta_ultimos4      text,
  emergencia_nombre    text,
  emergencia_telefono  text,
  emergencia_parentesco text,
  notas                text,
  importacion_id       bigint REFERENCES nomina.importaciones(id) ON DELETE SET NULL,
  creado_por           bigint REFERENCES seguridad.usuarios(id),
  creado_en            timestamptz NOT NULL DEFAULT now(),
  actualizado_en       timestamptz NOT NULL DEFAULT now(),
  deleted_at           timestamptz,
  deleted_by           bigint REFERENCES seguridad.usuarios(id),
  CHECK (estado = 'activo' OR salida IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS empleados_documento_idx ON nomina.empleados (documento) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS empleados_codigo_idx ON nomina.empleados (lower(codigo)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS empleados_usuario_idx ON nomina.empleados (usuario_id) WHERE deleted_at IS NULL AND usuario_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS empleados_medico_idx ON nomina.empleados (medico_id) WHERE deleted_at IS NULL AND medico_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS empleados_estado_idx ON nomina.empleados (estado) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS empleados_departamento_idx ON nomina.empleados (departamento_id);
CREATE INDEX IF NOT EXISTS empleados_cargo_idx ON nomina.empleados (cargo_id);

-- Historial de salario mensual con vigencia («Cambio de salario»): cada período usa el que regía en su fecha
CREATE TABLE IF NOT EXISTS nomina.salarios (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id   bigint NOT NULL REFERENCES nomina.empleados(id) ON DELETE CASCADE,
  monto         numeric(18,2) NOT NULL CHECK (monto >= 0),
  vigente_desde date NOT NULL,
  motivo        text NOT NULL DEFAULT '',
  creado_por    bigint REFERENCES seguridad.usuarios(id),
  creado_en     timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS salarios_uno_idx ON nomina.salarios (empleado_id, vigente_desde) WHERE deleted_at IS NULL;

-- Dependientes: los adicionales del SFS se descuentan al empleado en nom-3
CREATE TABLE IF NOT EXISTS nomina.dependientes (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id   bigint NOT NULL REFERENCES nomina.empleados(id) ON DELETE CASCADE,
  nombre        text NOT NULL,
  parentesco    text NOT NULL CHECK (parentesco IN ('conyuge', 'hijo', 'padre', 'madre', 'otro')),
  nacimiento    date,
  documento     text,
  adicional_sfs boolean NOT NULL DEFAULT false,
  deleted_at    timestamptz
);
CREATE INDEX IF NOT EXISTS dependientes_empleado_idx ON nomina.dependientes (empleado_id) WHERE deleted_at IS NULL;

-- Nivel académico, títulos y habilitación del personal de salud (exequátur, colegiatura, certificaciones con vencimiento)
CREATE TABLE IF NOT EXISTS nomina.formacion (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id bigint NOT NULL REFERENCES nomina.empleados(id) ON DELETE CASCADE,
  tipo        text NOT NULL CHECK (tipo IN ('academico', 'exequatur', 'colegiatura', 'certificacion')),
  descripcion text NOT NULL,
  institucion text,
  numero      text,
  fecha       date,
  vence       date,
  deleted_at  timestamptz
);
CREATE INDEX IF NOT EXISTS formacion_empleado_idx ON nomina.formacion (empleado_id) WHERE deleted_at IS NULL;

-- Expediente privado: archivos en la carpeta privada (lib/archivos), nunca con URL pública
CREATE TABLE IF NOT EXISTS nomina.documentos (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id bigint NOT NULL REFERENCES nomina.empleados(id) ON DELETE CASCADE,
  tipo        text NOT NULL CHECK (tipo IN ('contrato', 'cedula', 'titulo', 'certificado', 'amonestacion', 'otro')),
  nombre      text NOT NULL,
  ruta        text NOT NULL,
  ext         text NOT NULL,
  bytes       integer NOT NULL,
  subido_por  bigint REFERENCES seguridad.usuarios(id),
  creado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  deleted_by  bigint REFERENCES seguridad.usuarios(id)
);
CREATE INDEX IF NOT EXISTS documentos_empleado_idx ON nomina.documentos (empleado_id) WHERE deleted_at IS NULL;
