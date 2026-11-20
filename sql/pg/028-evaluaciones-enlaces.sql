-- 028 · Evaluación médica (evaluacion-4): enlaces con la Agenda y con la Historia clínica. No existen en el CRM PHP.
-- 1) La subcategoría del ítem dice si su cita «genera evaluación médica» (como pacs_modalidad para PACS): al completar la
--    cita se crea la evaluación en estado «solicitada» con el médico y la empresa del paciente. Mientras nadie lo elija
--    (NULL), vale el de fábrica: certificados y evaluaciones (lo calcula la API al leer, así sirve también para las
--    subcategorías que lleguen después con la copia del CRM). Se cambia en Evaluación médica › Desde la Agenda.
-- 2) La evaluación guarda su cita (una sola evaluación por cita: completarla dos veces no la duplica).
-- 3) Al firmar, la evaluación prellena la historia clínica: la consulta «Chequeo preventivo» que la resume lleva su
--    evaluacion_id (una sola por evaluación) y la evaluación guarda cuándo se pasó (hc_prellenada_en).
-- Idempotente; no toca datos clínicos.
ALTER TABLE finanzas.item_subcategorias ADD COLUMN IF NOT EXISTS genera_evaluacion boolean;

ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS cita_id bigint;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS hc_prellenada_en timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS evaluaciones_cita_unica ON clinico.evaluaciones (cita_id) WHERE cita_id IS NOT NULL AND deleted_at IS NULL;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evaluaciones_cita_id_fk') THEN
  ALTER TABLE clinico.evaluaciones ADD CONSTRAINT evaluaciones_cita_id_fk FOREIGN KEY (cita_id) REFERENCES agenda.citas(id) ON DELETE SET NULL;
END IF; END $$;

ALTER TABLE clinico.hc_consultas ADD COLUMN IF NOT EXISTS evaluacion_id bigint;
CREATE UNIQUE INDEX IF NOT EXISTS hc_consultas_evaluacion_unica ON clinico.hc_consultas (evaluacion_id) WHERE evaluacion_id IS NOT NULL AND deleted_at IS NULL;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hc_consultas_evaluacion_id_fk') THEN
  ALTER TABLE clinico.hc_consultas ADD CONSTRAINT hc_consultas_evaluacion_id_fk FOREIGN KEY (evaluacion_id) REFERENCES clinico.evaluaciones(id) ON DELETE SET NULL;
END IF; END $$;
