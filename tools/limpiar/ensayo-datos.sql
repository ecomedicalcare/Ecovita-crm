-- Datos FICTICIOS para el ensayo del corte (tools/limpiar/ensayo-corte.sh): pacientes con seguro que se quedan, y citas,
-- notas, facturas y una empresa ocupacional que se borran. Nombres inventados; nada de pacientes reales.
INSERT INTO ocupacional.empresas (nombre) VALUES ('Empresa Ficticia SRL');
INSERT INTO finanzas.ars (nombre) VALUES ('ARS Ficticia');
INSERT INTO clinico.pacientes (nombre, empresa_id)
  SELECT 'Paciente Ficticio ' || g, (SELECT id FROM ocupacional.empresas LIMIT 1) FROM generate_series(1, 25) g;
INSERT INTO clinico.paciente_seguros (paciente_id, ars_id, numero_afiliado)
  SELECT p.id, (SELECT id FROM finanzas.ars LIMIT 1), 'AF-' || p.id FROM clinico.pacientes p;
INSERT INTO agenda.citas (paciente_id, nombre, estudio, fecha, estado)
  SELECT p.id, p.nombre, 'Sonografía abdominal', now() - (p.id || ' days')::interval, 'atendida' FROM clinico.pacientes p;
INSERT INTO clinico.notas_evolucion (paciente_id, fecha_nota, estado, subjetivo)
  SELECT p.id, current_date, 'firmada', 'Nota ficticia del ensayo' FROM clinico.pacientes p;
INSERT INTO finanzas.facturas (paciente_id, numero, total, estado)
  SELECT p.id, 'F-' || p.id, 1500, 'pagada' FROM clinico.pacientes p;
INSERT INTO sistema.auditoria (accion, modulo, descripcion) VALUES ('ensayo', 'sistema', 'Registro ficticio previo al vaciado');
