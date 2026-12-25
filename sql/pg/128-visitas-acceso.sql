-- 128 · qr-2a (docs/plan-documentos-acceso.md §6, V1–V6 aprobados por Carlos el 18-dic-2026): la visita del paciente y
-- su clave de acceso al portal. Una visita es el paciente en un día (la cita de la Agenda la ancla cuando existe) y
-- reúne todos los documentos de ese día. La clave se guarda solo como huella (scrypt), vence a los 90 días y cada
-- reimpresión la cambia: la anterior deja de servir. Idempotente.
CREATE SEQUENCE IF NOT EXISTS documentos.visitas_numero_seq;

CREATE TABLE IF NOT EXISTS documentos.visitas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero          text NOT NULL,
  paciente_id     bigint NOT NULL REFERENCES clinico.pacientes (id),
  dia             date NOT NULL,
  cita_id         bigint REFERENCES agenda.citas (id),
  clave_huella    text,
  clave_vence     timestamptz,
  clave_emitida   timestamptz,
  clave_por       bigint REFERENCES seguridad.usuarios (id),
  impresiones     int NOT NULL DEFAULT 0,
  creado_por      bigint REFERENCES seguridad.usuarios (id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS visitas_numero_uq ON documentos.visitas (numero);
CREATE UNIQUE INDEX IF NOT EXISTS visitas_paciente_dia_uq ON documentos.visitas (paciente_id, dia) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS visitas_cita_idx ON documentos.visitas (cita_id) WHERE cita_id IS NOT NULL;
