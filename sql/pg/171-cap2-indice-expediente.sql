-- sin-transaccion
-- 171 · cap-2 (docs/plan-capacidad.md, LAT-012): buscar pacientes por número de expediente (pacientes/buscar.ts usa
-- `numero_expediente ILIKE '%…%'`) recorría todas las historias. Índice trigram como los de la migración 098; solo las
-- historias vivas, que son las que busca. CONCURRENTLY no bloquea la tabla mientras se crea.
CREATE INDEX CONCURRENTLY IF NOT EXISTS historias_expediente_trgm ON clinico.historias_clinicas
  USING gin (numero_expediente gin_trgm_ops) WHERE deleted_at IS NULL;
