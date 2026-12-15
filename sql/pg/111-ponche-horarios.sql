-- 111 · Ponche pon-1: horarios (aprobado por Carlos el 15-dic-2026, docs/propuesta-ponche.md D1–D3, D9, D11). Idempotente.
-- Turnos con sus días (fijo de lunes a domingo, o ciclo de N días para rotativos y guardias), la asignación de cada
-- empleado con su sede, la geocerca de cada sede y las reglas del ponche. Todavía sin marcas (pon-2).

-- Turno: `dias` es la lista del ciclo, validada con turnoSchema de shared. Cada día: trabaja, entrada (HH:MM), duración y
-- almuerzo en minutos. La duración (y no la hora de salida) evita dudas con los turnos que cruzan la medianoche.
CREATE TABLE IF NOT EXISTS nomina.turnos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre         text NOT NULL,
  tipo           text NOT NULL CHECK (tipo IN ('fijo', 'rotativo', 'guardia')),
  dias           jsonb NOT NULL,
  creado_por     bigint REFERENCES seguridad.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  deleted_by     bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS turnos_nombre_uq ON nomina.turnos (lower(nombre)) WHERE deleted_at IS NULL;

-- Asignación: el turno vigente es el de `desde` más reciente sin `hasta`. Asignar otro cierra el anterior el día antes.
-- `inicio_ciclo` es la fecha que cuenta como día 1 del ciclo (rotativos y guardias).
CREATE TABLE IF NOT EXISTS nomina.empleado_turnos (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id  bigint NOT NULL REFERENCES nomina.empleados(id),
  turno_id     bigint NOT NULL REFERENCES nomina.turnos(id),
  sucursal_id  bigint REFERENCES finanzas.sucursales(id),
  desde        date NOT NULL,
  hasta        date,
  inicio_ciclo date NOT NULL,
  creado_por   bigint REFERENCES seguridad.usuarios(id),
  creado_en    timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  deleted_by   bigint REFERENCES seguridad.usuarios(id),
  CHECK (hasta IS NULL OR hasta >= desde)
);
CREATE INDEX IF NOT EXISTS empleado_turnos_emp_idx ON nomina.empleado_turnos (empleado_id, desde DESC) WHERE deleted_at IS NULL;

-- Geocerca de cada sede (D3): sin ubicación no se marca desde el teléfono en esa sede.
ALTER TABLE finanzas.sucursales ADD COLUMN IF NOT EXISTS lat numeric(9,6);
ALTER TABLE finanzas.sucursales ADD COLUMN IF NOT EXISTS lng numeric(9,6);
ALTER TABLE finanzas.sucursales ADD COLUMN IF NOT EXISTS radio_m integer NOT NULL DEFAULT 150;
DO $$ BEGIN
  ALTER TABLE finanzas.sucursales ADD CONSTRAINT sucursales_radio_chk CHECK (radio_m BETWEEN 50 AND 1000);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reglas del ponche (una sola fila). Todo configurable: la ley está por confirmar en el texto oficial (propuesta §4).
CREATE TABLE IF NOT EXISTS nomina.ponche_config (
  id                  smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tolerancia_min      integer NOT NULL DEFAULT 10 CHECK (tolerancia_min BETWEEN 0 AND 60),
  nocturno_desde      time NOT NULL DEFAULT '21:00',
  nocturno_hasta      time NOT NULL DEFAULT '07:00',
  recargo_nocturno    numeric(5,2) NOT NULL DEFAULT 15 CHECK (recargo_nocturno BETWEEN 0 AND 200),
  horas_semana        numeric(5,2) NOT NULL DEFAULT 44 CHECK (horas_semana BETWEEN 1 AND 80),
  horas_tramo1        numeric(5,2) NOT NULL DEFAULT 68 CHECK (horas_tramo1 BETWEEN 1 AND 120),
  recargo_extra1      numeric(5,2) NOT NULL DEFAULT 35 CHECK (recargo_extra1 BETWEEN 0 AND 200),
  recargo_extra2      numeric(5,2) NOT NULL DEFAULT 100 CHECK (recargo_extra2 BETWEEN 0 AND 300),
  tope_trimestre      integer NOT NULL DEFAULT 80 CHECK (tope_trimestre BETWEEN 0 AND 500),
  recargo_feriado     numeric(5,2) NOT NULL DEFAULT 100 CHECK (recargo_feriado BETWEEN 0 AND 300),
  actualizado_por     bigint REFERENCES seguridad.usuarios(id),
  actualizado_en      timestamptz NOT NULL DEFAULT now()
);
INSERT INTO nomina.ponche_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
