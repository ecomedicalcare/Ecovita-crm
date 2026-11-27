-- ag-1c (docs/auditoria/agenda-1-nueva-cita.md, §3.8): ausencias del médico (vacaciones, congreso, licencia). En esos días la
-- Agenda no ofrece sus horarios y el servidor no acepta citas suyas (salvo sobrecupo con su permiso).
CREATE TABLE IF NOT EXISTS clinico.medico_ausencias (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  medico_id   bigint NOT NULL REFERENCES clinico.medicos(id),
  desde       date NOT NULL,
  hasta       date NOT NULL CHECK (hasta >= desde),
  motivo      text NOT NULL,
  creado_por  bigint,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  deleted_by  bigint
);
CREATE INDEX IF NOT EXISTS medico_ausencias_idx ON clinico.medico_ausencias (medico_id, desde, hasta) WHERE deleted_at IS NULL;
