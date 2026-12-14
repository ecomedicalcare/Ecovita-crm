-- 103 · Reserva en línea v2, ronda res-6 (docs/propuesta-reserva-v2.md, aprobada por Carlos el 14-dic-2026, R2–R6).
-- La cita de la web guarda para quién es, el tipo de documento y si el teléfono tiene WhatsApp. Nombres, apellidos,
-- fecha de nacimiento, sexo y ARS ya tenían columna en agenda.citas.
-- El consentimiento del aviso de privacidad (Ley 172-13) y el permiso de recordatorios por WhatsApp quedan en su propia
-- tabla, con fecha, IP, navegador y la versión del aviso: es la evidencia, y no se borra con la cita. Idempotente.

ALTER TABLE agenda.citas
  ADD COLUMN IF NOT EXISTS documento_tipo text CHECK (documento_tipo IS NULL OR documento_tipo IN ('cedula', 'pasaporte')),
  ADD COLUMN IF NOT EXISTS telefono_whatsapp boolean,
  ADD COLUMN IF NOT EXISTS reserva_para text CHECK (reserva_para IS NULL OR reserva_para IN ('mi', 'otro')),
  ADD COLUMN IF NOT EXISTS reserva_por_nombre text,
  ADD COLUMN IF NOT EXISTS reserva_parentesco text;

COMMENT ON COLUMN agenda.citas.reserva_para IS 'res-6: «mi» = el paciente reservó; «otro» = la reservó un familiar o tutor (reserva_por_nombre, reserva_parentesco)';

CREATE TABLE IF NOT EXISTS agenda.cita_consentimientos (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id     bigint NOT NULL REFERENCES agenda.citas (id),
  tipo        text NOT NULL CHECK (tipo IN ('privacidad', 'recordatorios_whatsapp')),
  aceptado    boolean NOT NULL,
  version     text NOT NULL DEFAULT '',          -- versión del aviso de privacidad mostrado (LEGAL_VERSION)
  ip          text NOT NULL DEFAULT '',
  navegador   text NOT NULL DEFAULT '',
  creado_en   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cita_id, tipo)
);

CREATE INDEX IF NOT EXISTS cita_consentimientos_cita ON agenda.cita_consentimientos (cita_id);
