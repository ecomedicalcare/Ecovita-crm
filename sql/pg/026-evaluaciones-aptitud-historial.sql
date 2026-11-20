-- 026 · Evaluación médica (evaluacion-2c parte 2): detalle de la aptitud (decisión del médico en 2 pasos: tipo temporal
-- o permanente, fecha de revisión, restricciones y recomendaciones), la firma («Completar y firmar»: quién y cuándo) y el
-- historial por sección (qué cambió en cada guardado, firmas y reaperturas con su motivo). No existen en el CRM PHP.
-- Idempotente; no toca datos.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS aptitud_det jsonb;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS firmado_en timestamptz;
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS firmado_por bigint;
CREATE TABLE IF NOT EXISTS clinico.evaluacion_historial (
  id bigserial PRIMARY KEY,
  evaluacion_id bigint NOT NULL REFERENCES clinico.evaluaciones(id),
  seccion text NOT NULL,
  tipo text NOT NULL DEFAULT 'cambio' CHECK (tipo IN ('cambio', 'firma', 'reapertura')),
  nota text,
  cambios jsonb NOT NULL DEFAULT '[]'::jsonb,
  usuario_id bigint,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evaluacion_historial_eval_idx ON clinico.evaluacion_historial (evaluacion_id, seccion, creado_en DESC);
