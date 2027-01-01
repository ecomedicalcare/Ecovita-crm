-- A1 (docs/plan-pruebas.md): datos FICTICIOS para las pruebas de punta a punta. Nunca datos de pacientes reales.
-- Se aplica sobre una base vacía con todas las migraciones de sql/pg. La clave del usuario la pone preparar-base.sh.
INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
VALUES ('e2e', 'e2e@ejemplo.test', 'Prueba Automática', 'superadmin', :'hash', now());
-- Queda como invitado (creado_por). Desde el 7-dic-2026 todos eligen la empresa al entrar: entrar() de e2e/flujos/api.ts la toca
UPDATE seguridad.usuarios SET creado_por = id WHERE usuario = 'e2e';

-- Los dos pasos obligatorios (migración 193) se apagan aquí para que las pruebas entren con la clave; los prueba el flujo 91
UPDATE sistema.configuracion SET valor = 'ninguno' WHERE clave = 'seg_2fa_obligatorio';

-- Secuencias de comprobantes ficticias: consumo (B02), crédito fiscal (B01) y sus electrónicos (E32, E31)
INSERT INTO finanzas.ncf_secuencias (ncf_tipo_id, serie, desde, hasta, actual, vence_el, activo, alerta_agot, creado_en, actualizado_en)
SELECT t.id, t.codigo, 1, 100000, 0, (current_date + 365), true, 10, now(), now() FROM finanzas.ncf_tipos t WHERE t.codigo IN ('B01', 'B02', 'E31', 'E32');

-- Caja física y método de pago para cobrar citas (Agenda) y abrir el turno de caja (Ventas)
INSERT INTO contabilidad.caja_chica (nombre, responsable_id, monto_fondo, saldo_actual, estatus)
SELECT 'Caja de prueba', id, 1000, 0, 'activo' FROM seguridad.usuarios WHERE usuario = 'e2e';
INSERT INTO contabilidad.tipos_pago (nombre, requiere_referencia, estatus, restringe_cuenta) VALUES ('Efectivo', false, 'activo', 'cualquiera');

-- e-CF contra el simulador local de la DGII (tools/simulador-dgii.mjs en 127.0.0.1:4500), con un RNC ficticio válido
INSERT INTO sistema.configuracion (clave, valor, tipo, categoria) VALUES
  ('clinic_rnc', '101000007', 'string', 'clinica'), ('clinic_name', 'Clínica de Prueba E2E', 'string', 'clinica'),
  ('ecf_conector', 'directo', 'string', 'facturacion_electronica'), ('ecf_ambiente', 'pruebas', 'string', 'facturacion_electronica'),
  ('ecf_req_autorizacion', '1', 'bool', 'facturacion_electronica'), ('ecf_req_certificado', '1', 'bool', 'facturacion_electronica'),
  ('ecf_url_base', 'http://127.0.0.1:4500', 'string', 'facturacion_electronica'), ('ecf_url_fc', 'http://127.0.0.1:4500', 'string', 'facturacion_electronica'),
  ('ecf_url_estatus', 'http://127.0.0.1:4500/api/estatusservicios/obtenerestatus', 'string', 'facturacion_electronica');

-- hon-4c2: médico FICTICIO 9001 vinculado al usuario e2e, para Honorarios y el portal «Mis honorarios» (e2e/flujos/15-honorarios)
INSERT INTO clinico.medicos (id, nombre, apellido, sexo, usuario_id) OVERRIDING SYSTEM VALUE
SELECT 9001, 'Marta', 'Prueba Ficticia', 'F', id FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT (id) DO NOTHING;

-- con-2: otro médico FICTICIO (9002) con su propio usuario, sin ser superadmin: el Consultorio no le deja ver lo del 9001 (e2e/flujos/48-consultorio)
INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
VALUES ('e2e-medico', 'e2e-medico@ejemplo.test', 'Médico de Prueba', 'editor', :'hash', now());
INSERT INTO clinico.medicos (id, nombre, apellido, sexo, usuario_id) OVERRIDING SYSTEM VALUE
SELECT 9002, 'Tomás', 'Prueba Ficticio', 'M', id FROM seguridad.usuarios WHERE usuario = 'e2e-medico' ON CONFLICT (id) DO NOTHING;
INSERT INTO seguridad.usuario_permisos (usuario_id, permiso)
SELECT u.id, x.permiso FROM seguridad.usuarios u CROSS JOIN (VALUES ('puede_ver_historia_clinica'), ('puede_crear_historia_clinica'), ('puede_editar_historia_clinica'),
  ('puede_ver_consultorio'), ('puede_atender_consultorio'), ('puede_ver_indicaciones'), ('puede_crear_indicaciones'), ('puede_editar_indicaciones'), ('puede_imprimir_indicaciones'),
  ('puede_ver_certificados'), ('puede_crear_certificados'), ('puede_editar_certificados')) AS x (permiso) WHERE u.usuario = 'e2e-medico' ON CONFLICT DO NOTHING;
-- con-5: su panel principal es el del médico (e2e/flujos/50-panel-medico)
INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT u.id, p FROM seguridad.usuarios u, unnest(ARRAY['puede_ver_dashboard', 'puede_ver_evaluaciones']) p WHERE u.usuario = 'e2e-medico' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.usuario_panel (usuario_id, vista) SELECT id, 'medico' FROM seguridad.usuarios WHERE usuario = 'e2e-medico' ON CONFLICT (usuario_id) DO NOTHING;
-- eco-5: los usuarios de prueba empiezan con los avisos de Eco apagados, para que no tapen lo que prueba cada flujo (55-eco los enciende)
INSERT INTO sistema.eco_avisos (usuario_id, encendidos, bienvenida) SELECT id, false, now() FROM seguridad.usuarios WHERE usuario IN ('e2e', 'e2e-medico') ON CONFLICT (usuario_id) DO UPDATE SET encendidos = false, bienvenida = now();

-- CI en paralelo (30-dic-2026): paciente FICTICIO 1, que usan muchos flujos (PAC = 1). Antes lo creaba 11-corte, que ahora
-- puede correr en otra máquina; con la semilla cada parte lo tiene desde el arranque.
INSERT INTO clinico.pacientes (id, nombre, apellido, sexo, telefono) OVERRIDING SYSTEM VALUE
VALUES (1, 'Paciente', 'Ficticio Uno', 'F', '8095550001') ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('clinico.pacientes', 'id'), greatest(1, (SELECT max(id) FROM clinico.pacientes)));
-- Los usuarios ficticios ya aceptaron los Términos (versión de packages/shared/src/legal-version.ts). En el orden de antes
-- los aceptaba un flujo anterior; en una máquina aparte el aviso salía encima de Eco. Si la versión sube, se cambia aquí.
INSERT INTO seguridad.aceptaciones_legales (usuario_id, documento, version, accion)
SELECT id, d, '2026.11', CASE d WHEN 'terminos' THEN 'aceptado' ELSE 'visto' END FROM seguridad.usuarios, unnest(ARRAY['terminos', 'cookies']) d
ON CONFLICT DO NOTHING;
