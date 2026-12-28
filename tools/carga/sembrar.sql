-- Datos FICTICIOS de volumen para la prueba de carga (docs/plan-capacidad.md). Solo para la base local de pruebas
-- (e2e/preparar-base.sh); nunca en producción. 20.000 pacientes y ~200 citas por día durante dos meses alrededor de hoy.
-- uso: source e2e/entorno.sh && psql -q -f tools/carga/sembrar.sql
BEGIN;
INSERT INTO clinico.pacientes (codigo, nombre, apellido, sexo, fecha_nacimiento, cedula, telefono, email, creado_en)
SELECT 'CARGA-' || g, (ARRAY['María','José','Ana','Luis','Carmen','Pedro','Rosa','Juan'])[1 + g % 8],
       'Ficticio ' || g, CASE WHEN g % 2 = 0 THEN 'F' ELSE 'M' END, date '1950-01-01' + (g % 25000),
       lpad((40200000000 + g)::text, 11, '0'), '809555' || lpad((g % 10000)::text, 4, '0'), 'carga' || g || '@ejemplo.invalid',
       now() - make_interval(days => g % 400)
FROM generate_series(1, 20000) g;
INSERT INTO agenda.citas (nombre, paciente_nombre, paciente_apellido, estudio, costo_original, costo_final, telefono, paciente_id,
                          fecha, estado, fecha_registro, origen)
SELECT p.nombre || ' ' || p.apellido, p.nombre, p.apellido, 'Sonografía abdominal', 2500, 2500, p.telefono, p.id,
       date_trunc('day', now()) + make_interval(days => (g / 200) - 30, mins => 7 * 60 + (g % 200) * 3),
       (ARRAY['pendiente','confirmada','completada','cancelada'])[1 + g % 4], now(), 'interno'
FROM generate_series(0, 11999) g
JOIN clinico.pacientes p ON p.codigo = 'CARGA-' || (1 + g % 20000);
COMMIT;
ANALYZE clinico.pacientes; ANALYZE agenda.citas;
-- Historia clínica para la mitad de los pacientes ficticios (los conteos de Pacientes unen con ella)
INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, seguro_medico)
SELECT p.id, 'EXP-' || p.id, (ARRAY['ARS Ficticia A','ARS Ficticia B','ARS Ficticia C', NULL])[1 + p.id % 4]
FROM clinico.pacientes p WHERE p.codigo LIKE 'CARGA-%' AND p.id % 2 = 0;
ANALYZE clinico.historias_clinicas;
