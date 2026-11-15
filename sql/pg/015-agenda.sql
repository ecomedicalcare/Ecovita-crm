-- 015 · Agenda sobre PostgreSQL (ronda agenda-1).
-- Turnos de la sala de espera: en el CRM eran un JSON del día en configuracion_clinica (clave tv_sala_dia). Aquí, una
-- fila por cita y día (el número no se repite: único por fecha) y el registro de cada llamado a la pantalla.
CREATE TABLE IF NOT EXISTS agenda.sala_turnos (
  fecha    date    NOT NULL,
  cita_id  bigint  NOT NULL,
  turno    integer NOT NULL,
  veces    integer NOT NULL DEFAULT 0,
  creado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (fecha, cita_id),
  UNIQUE (fecha, turno)
);
CREATE TABLE IF NOT EXISTS agenda.sala_llamados (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fecha     date    NOT NULL,
  cita_id   bigint,
  turno     integer,
  por       text,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sala_llamados_fecha_idx ON agenda.sala_llamados (fecha, id);

-- Búsquedas del calendario
CREATE INDEX IF NOT EXISTS citas_fecha_vivas_idx ON agenda.citas (fecha) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS cita_estudios_cita_idx ON agenda.cita_estudios (cita_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS historial_citas_cita_idx ON agenda.historial_citas (cita_id);
