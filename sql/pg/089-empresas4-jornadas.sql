-- 089 · Empresas (empresas-4, plan-empresas §3, §7 y §13.4): jornadas de evaluación de una empresa.
-- Una jornada es un bloque de citas de la Agenda para varios empleados, en la clínica o «en sitio» (en la empresa). Cada
-- empleado citado queda en ocupacional.jornada_empleados con su cita y, si se pidió, su evaluación «solicitada»; así la
-- jornada sabe quién vino, quién tiene certificado y qué falta. Idempotente.

CREATE TABLE IF NOT EXISTS ocupacional.jornadas (
  id             bigserial PRIMARY KEY,
  empresa_id     bigint NOT NULL REFERENCES ocupacional.empresas(id) ON DELETE CASCADE,
  nombre         text NOT NULL,
  fecha          date NOT NULL,
  hora_inicio    time NOT NULL,
  minutos        integer NOT NULL DEFAULT 15 CHECK (minutos BETWEEN 5 AND 120),
  lugar          text NOT NULL DEFAULT 'clinica' CHECK (lugar IN ('clinica', 'sitio')),
  direccion      text,
  item_id        bigint REFERENCES finanzas.items(id) ON DELETE SET NULL,
  medico_id      bigint REFERENCES clinico.medicos(id) ON DELETE SET NULL,
  tipo_examen    text REFERENCES ocupacional.tipos_examen(clave) ON DELETE SET NULL,
  estado         text NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada', 'cerrada', 'anulada')),
  notas          text,
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  cerrado_por    bigint,
  cerrado_en     timestamptz,
  deleted_at     timestamptz
);
CREATE INDEX IF NOT EXISTS jornadas_empresa_idx ON ocupacional.jornadas (empresa_id, fecha DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS ocupacional.jornada_empleados (
  id             bigserial PRIMARY KEY,
  jornada_id     bigint NOT NULL REFERENCES ocupacional.jornadas(id) ON DELETE CASCADE,
  paciente_id    bigint NOT NULL REFERENCES clinico.pacientes(id) ON DELETE CASCADE,
  cita_id        bigint REFERENCES agenda.citas(id) ON DELETE SET NULL,
  evaluacion_id  bigint REFERENCES clinico.evaluaciones(id) ON DELETE SET NULL,
  orden          integer NOT NULL DEFAULT 0,
  creado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS jornada_empleados_uq ON ocupacional.jornada_empleados (jornada_id, paciente_id);
CREATE INDEX IF NOT EXISTS jornada_empleados_eval_idx ON ocupacional.jornada_empleados (evaluacion_id) WHERE evaluacion_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS jornada_empleados_cita_idx ON ocupacional.jornada_empleados (cita_id) WHERE cita_id IS NOT NULL;
