-- 014 · Historia clínica sobre PostgreSQL (ronda historia-clinica).
-- Un registro de signos vitales por consulta (en el CRM era UNIQUE KEY consulta_id): si la copia trajo repetidos, los
-- más viejos quedan como borrados (no se pierde nada) y desde aquí no puede haber dos vivos para la misma consulta.
UPDATE clinico.hc_signos_vitales s SET deleted_at = now(), motivo_borrado = 'Duplicado de signos de la misma consulta'
 WHERE s.deleted_at IS NULL
   AND EXISTS (SELECT 1 FROM clinico.hc_signos_vitales o WHERE o.consulta_id = s.consulta_id AND o.deleted_at IS NULL AND o.id > s.id);
CREATE UNIQUE INDEX IF NOT EXISTS hc_signos_consulta_uq ON clinico.hc_signos_vitales (consulta_id) WHERE deleted_at IS NULL;

-- Búsquedas frecuentes de la Historia clínica
CREATE INDEX IF NOT EXISTS hc_consultas_hc_fecha_idx ON clinico.hc_consultas (historia_clinica_id, fecha_consulta DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS hc_consultas_fecha_idx ON clinico.hc_consultas (fecha_consulta) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS hc_consultas_estado_idx ON clinico.hc_consultas (estado) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS historias_paciente_vivas_idx ON clinico.historias_clinicas (paciente_id) WHERE deleted_at IS NULL;
