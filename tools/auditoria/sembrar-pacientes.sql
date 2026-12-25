-- Pacientes FICTICIOS de muestra para medir y capturar la lista y la ficha (docs/auditoria/README.md). Solo la base local
-- de prueba (tools/auditoria/levantar.sh la recrea). Cubre lo que pinta la pantalla: sexos, edades, con y sin historia,
-- seguros, etiquetas, alergia grave, saldo, estudio pendiente, nombres largos y expedientes incompletos.
INSERT INTO clinico.pacientes (codigo, nombre, apellido, sexo, fecha_nacimiento, pasaporte, sin_documento, nacionalidad, telefono, email, direccion, etiquetas, creado_en)
SELECT 'DEMO-' || lpad(i::text, 4, '0'),
  (ARRAY['Ana', 'Luis', 'María Fernanda', 'José', 'Rosa', 'Pedro', 'Altagracia del Carmen', 'Juan'])[1 + i % 8],
  (ARRAY['Prueba', 'Ficticio Demo', 'Ejemplo', 'Muestra de la Concepción', 'Inventada'])[1 + i % 5] || ' ' || i,
  (ARRAY['F', 'M', 'F', 'M', 'F', 'M', 'F', 'Otro'])[1 + i % 8],
  CASE WHEN i % 11 = 0 THEN NULL ELSE current_date - ((3 + (i * 7) % 85) * 365) END,
  CASE WHEN i % 6 = 0 THEN NULL ELSE 'DEMO' || lpad(i::text, 5, '0') END, i % 6 = 0, 'Dominicana',
  CASE WHEN i % 7 = 0 THEN NULL ELSE '809-555-' || lpad((2000 + i)::text, 4, '0') END,
  CASE WHEN i % 3 = 0 THEN NULL ELSE 'paciente.ficticio' || i || '@ejemplo.test' END,
  CASE WHEN i % 4 = 0 THEN NULL ELSE 'Calle Ficticia ' || i || ', Santo Domingo' END,
  CASE WHEN i % 9 = 0 THEN ARRAY['vip'] WHEN i % 10 = 0 THEN ARRAY['diabetico'] ELSE '{}'::text[] END,
  now() - (i * interval '4 days')
FROM generate_series(1, 46) i
WHERE NOT EXISTS (SELECT 1 FROM clinico.pacientes WHERE codigo = 'DEMO-0001');

INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, tipo_sangre, seguro_medico, creado_en, actualizado_en)
SELECT p.id, 'HC-' || p.codigo, 'O+', (ARRAY['ARS Ficticia', 'ARS Demo', NULL, 'Seguro de Prueba'])[1 + p.id % 4], now(), now()
FROM clinico.pacientes p
WHERE p.codigo LIKE 'DEMO-%' AND p.id % 3 <> 0 AND NOT EXISTS (SELECT 1 FROM clinico.historias_clinicas h WHERE h.paciente_id = p.id);

INSERT INTO clinico.hc_alergias (historia_clinica_id, tipo, agente, reaccion, severidad, creado_en)
SELECT h.id, 'medicamento', 'Penicilina', 'Dificultad para respirar', 'anafilaxia', now()
FROM clinico.historias_clinicas h
WHERE h.numero_expediente LIKE 'HC-DEMO-%' AND h.id % 5 = 1 AND NOT EXISTS (SELECT 1 FROM clinico.hc_alergias a WHERE a.historia_clinica_id = h.id);

INSERT INTO ventas.documentos (tipo, estado, paciente_id, cliente_nombre, subtotal, total, pagado)
SELECT 'factura', 'emitida', p.id, p.nombre || ' ' || p.apellido, 3500, 3500, 0 FROM clinico.pacientes p
WHERE p.codigo LIKE 'DEMO-%' AND p.id % 8 = 1 AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.paciente_id = p.id);

INSERT INTO pacs.estudios (paciente_id, estado) SELECT p.id, 'solicitado' FROM clinico.pacientes p
WHERE p.codigo LIKE 'DEMO-%' AND p.id % 9 = 2 AND NOT EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.paciente_id = p.id);
