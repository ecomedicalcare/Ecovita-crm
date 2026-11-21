-- 033 · Notas de evolución: flujo clínico (docs/plan-flujo-clinico.md, aprobado por Carlos el 21-nov-2026).
-- F1: la nota nace de una Evaluación médica o de una Consulta de Historia clínica (`origen`, `consulta_id`, `cita_id`).
-- F4: hora de la nota y fecha y hora de la firma (Reglamento técnico del expediente clínico, §6.1).
-- F2: una nota firmada no se edita: se corrige con adendas (fecha, hora, autor y motivo).
-- Las notas del CRM quedan con origen 'evaluacion'. Idempotente; no borra ni cambia datos del CRM.
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS origen text NOT NULL DEFAULT 'evaluacion';
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS consulta_id bigint;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS cita_id bigint;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS hora_nota time;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS firmado_en timestamptz;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS firmado_por bigint;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS anulado_en timestamptz;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS anulado_por bigint;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notas_evolucion_origen_chk') THEN
    ALTER TABLE clinico.notas_evolucion ADD CONSTRAINT notas_evolucion_origen_chk CHECK (origen IN ('evaluacion', 'consulta'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS notas_evolucion_consulta_id_idx ON clinico.notas_evolucion (consulta_id);
CREATE INDEX IF NOT EXISTS notas_evolucion_paciente_fecha_idx ON clinico.notas_evolucion (paciente_id, fecha_nota DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS clinico.notas_evolucion_adendas (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nota_id    bigint NOT NULL REFERENCES clinico.notas_evolucion(id) ON DELETE CASCADE,
  texto      text NOT NULL,
  motivo     text NOT NULL,
  autor_id   bigint,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS notas_evolucion_adendas_nota_idx ON clinico.notas_evolucion_adendas (nota_id) WHERE deleted_at IS NULL;
