-- 156 · fcu-5 (R3): los signos vitales viven hoy en 4 tablas con 4 nombres (consultas de Historia y del Consultorio,
-- notas de evolución, evaluaciones y certificados). Esta vista los junta para LEER con los nombres de la tabla única
-- (packages/shared/src/signos-vitales.ts), el peso en kg y la talla en cm, una fila por toma y sin repetir:
--   · la nota que es un control (de_control) ya está en su consulta;
--   · la evaluación que pasó a la historia al firmarse (hc_consultas.evaluacion_id) o que salió de una consulta, también;
--   · el certificado emitido desde una consulta lleva los signos de esa consulta.
-- `firmado` dice si la toma ya quedó firmada (consulta cerrada, nota o evaluación finalizada, certificado emitido).
-- No mueve ni cambia datos. `fecha` es la hora de Santo Domingo. Idempotente.
CREATE OR REPLACE VIEW clinico.v_signos_vitales AS
SELECT 'consulta'::text AS origen, c.id AS origen_id, h.paciente_id, (c.fecha_consulta AT TIME ZONE 'America/Santo_Domingo') AS fecha,
       sv.presion_sistolica, sv.presion_diastolica, sv.frecuencia_cardiaca, sv.frecuencia_resp, sv.temperatura, sv.saturacion_o2,
       sv.peso, sv.talla, sv.imc, sv.glucosa::numeric AS glucemia, sv.perimetro_abdominal, NULL::integer AS dolor_eva,
       (c.estado = 'cerrada') AS firmado
  FROM clinico.hc_signos_vitales sv
  JOIN clinico.hc_consultas c ON c.id = sv.consulta_id AND c.deleted_at IS NULL
  JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL
 WHERE sv.deleted_at IS NULL
UNION ALL
SELECT 'nota', n.id, n.paciente_id, (n.fecha_nota + coalesce(n.hora_nota, time '12:00'))::timestamp,
       n.ta_sistolica, n.ta_diastolica, n.fc, n.fr, n.temperatura, n.spo2, n.peso, NULL, NULL, n.glucemia, NULL, n.dolor_eva,
       (n.estado = 'finalizado')
  FROM clinico.notas_evolucion n
 WHERE n.deleted_at IS NULL AND NOT n.de_control AND coalesce(n.estado, '') <> 'anulado' AND n.fecha_nota IS NOT NULL
   AND coalesce(n.ta_sistolica, n.ta_diastolica, n.fc, n.fr, n.temperatura, n.spo2, n.peso, n.glucemia, n.dolor_eva) IS NOT NULL
UNION ALL
SELECT 'evaluacion', e.id, e.paciente_id, (coalesce(e.firmado_en, e.creado_en) AT TIME ZONE 'America/Santo_Domingo'),
       e.sv_presion_sistolica, e.sv_presion_diastolica, e.sv_fc, e.sv_fr, e.sv_temperatura, e.sv_spo2,
       CASE WHEN e.sv_peso_unidad = 'lbs' THEN round(e.sv_peso * 0.45359237, 1) ELSE e.sv_peso END,
       CASE WHEN e.sv_talla_unidad = 'ft' THEN round(e.sv_talla * 30.48, 1) ELSE e.sv_talla END, e.sv_imc, NULL, NULL, NULL,
       (e.estado = 'finalizado')
  FROM clinico.evaluaciones e
 WHERE e.deleted_at IS NULL AND e.consulta_id IS NULL
   AND NOT EXISTS (SELECT 1 FROM clinico.hc_consultas x WHERE x.evaluacion_id = e.id AND x.deleted_at IS NULL)
   AND coalesce(e.sv_presion_sistolica, e.sv_presion_diastolica, e.sv_fc, e.sv_fr, e.sv_temperatura, e.sv_spo2, e.sv_peso) IS NOT NULL
UNION ALL
SELECT 'certificado', ce.id, ce.paciente_id, (coalesce(ce.fecha_emision, ce.creado_en) AT TIME ZONE 'America/Santo_Domingo'),
       ce.sv_ta_sistolica, ce.sv_ta_diastolica, ce.sv_fc, ce.sv_resp, NULL, NULL,
       CASE WHEN ce.sv_peso_unidad IN ('lb', 'lbs') THEN round(ce.sv_peso * 0.45359237, 1) ELSE ce.sv_peso END, ce.sv_talla, NULL, NULL, NULL, NULL,
       coalesce(ce.estado, '') <> 'borrador'
  FROM documentos.certificados ce
 WHERE ce.deleted_at IS NULL AND ce.consulta_id IS NULL AND coalesce(ce.estado, '') NOT LIKE 'anulad%'
   AND coalesce(ce.sv_ta_sistolica, ce.sv_ta_diastolica, ce.sv_fc, ce.sv_resp, ce.sv_peso) IS NOT NULL;

COMMENT ON VIEW clinico.v_signos_vitales IS 'fcu-5: todas las tomas de signos vitales del paciente, una fila por toma, solo lectura';
