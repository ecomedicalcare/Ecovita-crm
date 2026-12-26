-- 155 · fcu-4 (N1): la nota de evolución es la consulta tipo «Control» del Consultorio, en formato SOAP. La consulta guarda
-- cómo evolucionó el paciente, y al finalizarse su nota sale sola en Notas de evolución (lista, PDF, ZIP y CSV) marcada
-- `de_control`: se corrige en la consulta, no en Notas. Una por consulta. Las notas que ya existen no cambian. Idempotente.
ALTER TABLE clinico.hc_consultas ADD COLUMN IF NOT EXISTS estado_evolucion text;
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS de_control boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS notas_evolucion_de_control_uq ON clinico.notas_evolucion (consulta_id) WHERE de_control AND deleted_at IS NULL;
