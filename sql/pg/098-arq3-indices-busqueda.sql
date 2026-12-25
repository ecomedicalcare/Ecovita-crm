-- sin-transaccion
-- arq-3 (docs/plan-auditoria-arquitectura.md §4): índices medidos con volumen ficticio. CONCURRENTLY no bloquea las
-- tablas mientras se crean; por eso esta migración corre sentencia por sentencia, fuera de una transacción.

-- D1: buscar pacientes (pacientes/buscar.ts) por cédula sin guiones, pasaporte, teléfonos, correo o código con ILIKE '%…%' (302 ms → <1 ms)
CREATE INDEX CONCURRENTLY IF NOT EXISTS pacientes_cedula_trgm ON clinico.pacientes USING gin (replace(cedula, '-', '') gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS pacientes_pasaporte_trgm ON clinico.pacientes USING gin (pasaporte gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS pacientes_telefono_trgm ON clinico.pacientes USING gin (telefono gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS pacientes_telefono2_trgm ON clinico.pacientes USING gin (telefono2 gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS pacientes_email_trgm ON clinico.pacientes USING gin (email gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS pacientes_codigo_trgm ON clinico.pacientes USING gin (codigo gin_trgm_ops);

-- D2: buscar en la bitácora (configuracion/bitacora.ts) por descripción, acción, módulo o IP (180 ms → <1 ms)
CREATE INDEX CONCURRENTLY IF NOT EXISTS auditoria_texto_trgm ON sistema.auditoria
  USING gin ((coalesce(descripcion, '') || ' ' || accion || ' ' || modulo || ' ' || coalesce(ip, '')) gin_trgm_ops);

-- D3: páginas de la bitácora por fecha, de la más reciente a la más vieja (56 ms → 0,1 ms)
CREATE INDEX CONCURRENTLY IF NOT EXISTS auditoria_creado_idx ON sistema.auditoria (creado_en DESC, id DESC);
