-- 082 · fin-13b (H6, D5 de Carlos 7-dic): con fin-13 cada orden trae su evaluación, así que una cita puede tener varias
-- (una por unidad facturada). La regla «una evaluación por cita» queda solo para las que no tienen orden (legado y la
-- creación automática de antes de fin-13). Idempotente.
DROP INDEX IF EXISTS clinico.evaluaciones_cita_unica;
CREATE UNIQUE INDEX IF NOT EXISTS evaluaciones_cita_unica ON clinico.evaluaciones (cita_id)
  WHERE cita_id IS NOT NULL AND orden_id IS NULL AND deleted_at IS NULL;
