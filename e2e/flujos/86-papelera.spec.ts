/**
 * pap-1 (Carlos, 1-ene-2027): la Papelera general lee las 16 pestañas, cada una de su tabla, con la protección que toca
 * por estado, y cada quien ve solo las suyas. Datos FICTICIOS con la marca PAP-E2E; al terminar se quitan de la base.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { CLAVE, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const PESTANAS = ['agenda', 'pacs', 'evaluacion', 'consultorio', 'historia', 'documentos', 'medico_legales', 'empresas', 'certificados',
  'pacientes', 'notas', 'items', 'inventario', 'seguros', 'usuarios', 'contactos'];

const SEMILLA = `WITH pac AS (INSERT INTO clinico.pacientes (nombre, apellido, cedula, deleted_at, deleted_by, motivo_borrado) VALUES ('PAP-E2E Paciente', 'Borrado', NULL, now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'), 'Duplicado') RETURNING id),
hc AS (INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, deleted_at, deleted_by) SELECT id, 'PAP-E2E-HC', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac RETURNING id, paciente_id),
con AS (INSERT INTO clinico.hc_consultas (historia_clinica_id, motivo_consulta, estado, deleted_at, deleted_by, motivo_borrado) SELECT id, 'PAP-E2E consulta', 'borrador', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'), 'Borrador descartado' FROM hc RETURNING id),
a1 AS (INSERT INTO clinico.hc_alergias (historia_clinica_id, agente, deleted_at, deleted_by) SELECT id, 'PAP-E2E penicilina', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM hc),
a2 AS (INSERT INTO clinico.hc_vacunas (historia_clinica_id, nombre_vacuna, deleted_at, deleted_by) SELECT id, 'PAP-E2E tétanos', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM hc),
a3 AS (INSERT INTO clinico.hc_antecedentes_personales (historia_clinica_id, deleted_at, deleted_by) SELECT id, now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM hc),
a4 AS (INSERT INTO clinico.hc_antecedentes_familiares (historia_clinica_id, deleted_at, deleted_by) SELECT id, now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM hc),
a5 AS (INSERT INTO clinico.hc_adendas (consulta_id, texto, deleted_at, deleted_by) SELECT id, 'PAP-E2E adenda', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM con),
c AS (INSERT INTO agenda.citas (paciente_id, estudio, fecha, estado, deleted_at, deleted_by, motivo_borrado) SELECT id, 'PAP-E2E sonografía', now(), 'pendiente', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'), 'Se agendó dos veces' FROM pac),
e AS (INSERT INTO pacs.estudios (paciente_id, numero_estudio, tipo_estudio, estado, deleted_at, deleted_by) SELECT id, 'PAP-E2E-PACS', 'Sonografía', 'pendiente', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac),
ev AS (INSERT INTO clinico.evaluaciones (paciente_id, codigo, estado, deleted_at, deleted_by) SELECT id, 'PAP-E2E-EV', 'finalizado', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac),
ind AS (INSERT INTO documentos.indicaciones (paciente_id, numero_indicacion, tipo, estado, deleted_at, deleted_by) SELECT id, 'PAP-E2E-IND', 'receta', 'activa', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac),
ml AS (INSERT INTO documentos.medico_legales (paciente_id, procedimiento, estado, deleted_at, deleted_by) SELECT id, 'PAP-E2E consentimiento', 'pendiente', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac),
ce AS (INSERT INTO documentos.certificados (paciente_id, tipo_certificado, estado, deleted_at, deleted_by) SELECT id, 'PAP-E2E certificado', 'borrador', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac),
no AS (INSERT INTO clinico.notas_evolucion (paciente_id, codigo, estado, deleted_at, deleted_by) SELECT id, 'PAP-E2E-NE', 'borrador', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') FROM pac)
SELECT id FROM pac;
INSERT INTO ocupacional.empresas (nombre, deleted_at, deleted_by, motivo_borrado) VALUES ('PAP-E2E Empresa', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'), 'Ya no es cliente');
INSERT INTO finanzas.items (codigo, nombre, deleted_at, deleted_by) VALUES ('PAP-E2E-IT', 'PAP-E2E ítem', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'));
INSERT INTO inventario.articulos (codigo, nombre, deleted_at, deleted_by) VALUES ('PAP-E2E-AR', 'PAP-E2E guantes', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'));
INSERT INTO finanzas.ars (nombre, deleted_at, deleted_by, motivo_borrado) VALUES ('PAP-E2E ARS', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'), 'Cerró');
INSERT INTO seguridad.usuarios (usuario, nombre, rol, deleted_at, deleted_by) VALUES ('pap-e2e-borrado-' || floor(random()*1e9)::text, 'PAP-E2E Usuario', 'recepcion', now() - interval '29 days', (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'));
INSERT INTO finanzas.contactos (nombre, deleted_at, deleted_by) VALUES ('PAP-E2E Contacto', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'));`;

const LIMPIAR = `DELETE FROM clinico.hc_adendas WHERE texto LIKE 'PAP-E2E%';
DELETE FROM clinico.hc_alergias WHERE agente LIKE 'PAP-E2E%'; DELETE FROM clinico.hc_vacunas WHERE nombre_vacuna LIKE 'PAP-E2E%';
DELETE FROM clinico.hc_antecedentes_personales x USING clinico.historias_clinicas h WHERE h.id = x.historia_clinica_id AND h.numero_expediente = 'PAP-E2E-HC';
DELETE FROM clinico.hc_antecedentes_familiares x USING clinico.historias_clinicas h WHERE h.id = x.historia_clinica_id AND h.numero_expediente = 'PAP-E2E-HC';
DELETE FROM clinico.hc_consultas WHERE motivo_consulta LIKE 'PAP-E2E%'; DELETE FROM clinico.historias_clinicas WHERE numero_expediente = 'PAP-E2E-HC';
DELETE FROM agenda.citas WHERE estudio LIKE 'PAP-E2E%'; DELETE FROM pacs.estudios WHERE numero_estudio LIKE 'PAP-E2E%';
DELETE FROM clinico.evaluaciones WHERE codigo LIKE 'PAP-E2E%'; DELETE FROM documentos.indicaciones WHERE numero_indicacion LIKE 'PAP-E2E%';
DELETE FROM documentos.medico_legales WHERE procedimiento LIKE 'PAP-E2E%'; DELETE FROM documentos.certificados WHERE tipo_certificado LIKE 'PAP-E2E%';
DELETE FROM clinico.notas_evolucion WHERE codigo LIKE 'PAP-E2E%'; DELETE FROM clinico.pacientes WHERE nombre LIKE 'PAP-E2E%';
DELETE FROM ocupacional.empresas WHERE nombre LIKE 'PAP-E2E%'; DELETE FROM finanzas.items WHERE codigo LIKE 'PAP-E2E%';
DELETE FROM inventario.articulos WHERE codigo LIKE 'PAP-E2E%'; DELETE FROM finanzas.ars WHERE nombre LIKE 'PAP-E2E%';
DELETE FROM seguridad.usuarios WHERE usuario LIKE 'pap-e2e-borrado%'; DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAP-E2E%';
DELETE FROM seguridad.usuario_permisos p USING seguridad.usuarios u WHERE u.id = p.usuario_id AND u.usuario = 'pap-e2e-sin-permisos';
DELETE FROM sistema.eco_avisos a USING seguridad.usuarios u WHERE u.id = a.usuario_id AND u.usuario = 'pap-e2e-sin-permisos';
DELETE FROM seguridad.sesiones x USING seguridad.usuarios u WHERE u.id = x.usuario_id AND u.usuario = 'pap-e2e-sin-permisos';`;

// Un usuario propio sin ningún permiso: los flujos anteriores le dan permisos a e2e-medico y la prueba no debe depender de eso
const SIN = 'pap-e2e-sin-permisos';
const USUARIO_SIN = `INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
  SELECT '${SIN}', '${SIN}@ejemplo.test', 'Sin permisos de prueba', 'editor', password_hash, now() FROM seguridad.usuarios WHERE usuario = 'e2e'
  ON CONFLICT DO NOTHING;
INSERT INTO sistema.eco_avisos (usuario_id, encendidos, bienvenida) SELECT id, false, now() FROM seguridad.usuarios WHERE usuario = '${SIN}' ON CONFLICT (usuario_id) DO NOTHING;`;

test.beforeAll(() => { sql(LIMPIAR); sql(SEMILLA); sql(USUARIO_SIN); });
test.afterAll(() => sql(LIMPIAR));

test('las 16 pestañas listan lo suyo, con la protección de su estado', async ({ request }) => {
  const s = await sesion(request);
  const r = await s.leer('papelera/resumen');
  expect(r.pestanas.map((p: { clave: string }) => p.clave)).toEqual(PESTANAS);
  for (const p of r.pestanas) expect(p.total, p.clave).toBeGreaterThan(0);
  const de = async (pestana: string, q = 'PAP-E2E') => (await s.leer(`papelera/lista?pestana=${pestana}&q=${encodeURIComponent(q)}`)).filas;
  for (const p of PESTANAS) expect((await de(p)).length, p).toBeGreaterThan(0);
  expect((await de('historia')).length).toBe(6);
  // Borrador libre, emitido o finalizado protegido (plazos legales §6)
  expect((await de('certificados'))[0].proteccion.clase).toBe('ninguna');
  // Con adenda ya estuvo cerrada, aunque hoy sea borrador (pap-4)
  expect((await de('consultorio'))[0].proteccion.clase).toBe('expediente');
  expect((await de('evaluacion'))[0].proteccion.clase).toBe('expediente');
  expect((await de('documentos'))[0].proteccion.clase).toBe('expediente');
  const [pac] = await de('pacientes');
  expect(pac.proteccion.clase).toBe('expediente');
  const d = await s.leer(`papelera/detalle?tipo=paciente&id=${pac.id}`);
  expect(d.puede_borrar).toBe(false);
  expect(d.arrastra).toContainEqual({ etiqueta: 'Historias clínicas', n: 1 });
  // El usuario borrado hace 29 días vence esta semana
  const pronto = (await s.leer('papelera/lista?vence_pronto=1&q=PAP-E2E')).filas;
  expect(pronto.map((f: { tipo: string }) => f.tipo)).toEqual(['usuario']);
});

test('sin permisos de papelera no entra; con el de un módulo ve solo esa pestaña', async ({ request }) => {
  const m = await sesion(request, SIN);
  expect((await request.get('/api/papelera/resumen', { headers: m.headers })).status()).toBe(403);
  sql(`INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, 'puede_ver_papelera_certificados' FROM seguridad.usuarios WHERE usuario = '${SIN}' ON CONFLICT DO NOTHING`);
  const c = await sesion(request, SIN);
  const r = await c.leer('papelera/resumen');
  expect(r.pestanas.map((p: { clave: string }) => p.clave)).toEqual(['certificados']);
  expect((await c.leer('papelera/lista?q=PAP-E2E')).filas.every((f: { pestana: string }) => f.pestana === 'certificados')).toBe(true);
  expect((await request.get('/api/papelera/lista?pestana=pacientes', { headers: c.headers })).status()).toBe(403);
});

/** Carlos, 1-ene-2027: mientras el abogado valida, el superadministrador borra para siempre los pacientes de PRUEBA. */
test('borrar para siempre un paciente de prueba: solo superadmin, con contraseña y nombre, y nunca lo fiscal ni lo firmado', async ({ request }) => {
  const pid = sql(`WITH p AS (INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAP-E2E Prueba', 'Borrar') RETURNING id),
    h AS (INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) SELECT id, 'PAP-E2E-HC2' FROM p RETURNING id),
    c AS (INSERT INTO clinico.hc_consultas (historia_clinica_id, motivo_consulta, estado) SELECT id, 'PAP-E2E consulta 2', 'borrador' FROM h RETURNING id),
    a AS (INSERT INTO clinico.hc_alergias (historia_clinica_id, agente) SELECT id, 'PAP-E2E polen' FROM h),
    x AS (INSERT INTO agenda.citas (paciente_id, estudio, fecha, estado) SELECT id, 'PAP-E2E cita 2', now(), 'completada' FROM p),
    e AS (INSERT INTO clinico.evaluaciones (paciente_id, codigo, estado) SELECT id, 'PAP-E2E-EV2', 'borrador' FROM p)
    SELECT id FROM p`);
  const m = await sesion(request, SIN);
  expect((await request.post('/api/papelera/borrar_paciente_prueba', { headers: m.headers, data: { id: pid, nombre: 'PAP-E2E Prueba Borrar' } })).status()).toBe(403);
  const s = await sesion(request);
  // Sin la contraseña confirmada no borra nada
  const sin = await request.post('/api/papelera/borrar_paciente_prueba', { headers: s.headers, data: { id: pid, nombre: 'PAP-E2E Prueba Borrar' } });
  expect((await sin.json()).codigo).toBe('confirmar_identidad');
  const { pase } = await s.enviar('perfil/confirmar', { password: CLAVE });
  const h = { ...s.headers, 'X-Confirmacion': pase };
  expect((await request.post('/api/papelera/borrar_paciente_prueba', { headers: h, data: { id: pid, nombre: 'otro nombre' } })).status()).toBe(400);
  const ok = await request.post('/api/papelera/borrar_paciente_prueba', { headers: h, data: { id: pid, nombre: 'pap-e2e prueba  borrar' } });
  expect(ok.status(), await ok.text()).toBe(200);
  expect(sql(`SELECT (SELECT count(*) FROM clinico.pacientes WHERE id = ${pid}) + (SELECT count(*) FROM clinico.historias_clinicas WHERE numero_expediente = 'PAP-E2E-HC2')
    + (SELECT count(*) FROM clinico.hc_consultas WHERE motivo_consulta = 'PAP-E2E consulta 2') + (SELECT count(*) FROM agenda.citas WHERE estudio = 'PAP-E2E cita 2')
    + (SELECT count(*) FROM clinico.evaluaciones WHERE codigo = 'PAP-E2E-EV2') + (SELECT count(*) FROM clinico.hc_alergias WHERE agente = 'PAP-E2E polen')`)).toBe('0');
  expect(sql(`SELECT count(*) FROM sistema.auditoria WHERE accion = 'paciente_borrado_definitivo' AND referencia_id = ${pid}`)).toBe('1');
  // Con algo firmado o emitido, tampoco (Carlos, 1-ene-2027)
  const firma = sql(`INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAP-E2E Firmado', 'NoBorrar') RETURNING id`);
  const hc = sql(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${firma}, 'PAP-E2E-HC') RETURNING id`);
  const FIRMADOS: [RegExp, string, string][] = [
    [/evaluaciones firmadas/, 'clinico.evaluaciones', `(paciente_id, codigo, estado) VALUES (${firma}, 'PAP-E2E-EV3', 'finalizado')`],
    [/consultas cerradas/, 'clinico.hc_consultas', `(historia_clinica_id, motivo_consulta, estado) VALUES (${hc}, 'PAP-E2E consulta 3', 'cerrada')`],
    [/recetas u órdenes emitidas/, 'documentos.indicaciones', `(paciente_id, numero_indicacion, tipo, estado) VALUES (${firma}, 'PAP-E2E-IND3', 'receta', 'activa')`],
    [/certificados emitidos/, 'documentos.certificados', `(paciente_id, tipo_certificado, estado) VALUES (${firma}, 'PAP-E2E cert 3', 'activo')`],
    [/notas firmadas/, 'clinico.notas_evolucion', `(paciente_id, codigo, estado) VALUES (${firma}, 'PAP-E2E-NE3', 'finalizado')`],
    [/documentos firmados/, 'documentos.medico_legales', `(paciente_id, procedimiento, estado) VALUES (${firma}, 'PAP-E2E legal 3', 'firmado')`],
  ];
  for (const [texto, tabla, fila] of FIRMADOS) {
    const x = sql(`INSERT INTO ${tabla} ${fila} RETURNING id`);
    const r = await request.post('/api/papelera/borrar_paciente_prueba', { headers: h, data: { id: firma, nombre: 'PAP-E2E Firmado NoBorrar' } });
    expect([r.status(), await r.text()]).toEqual([409, expect.stringMatching(texto)]);
    expect(sql(`SELECT count(*) FROM ${tabla} WHERE id = ${x}`)).toBe('1');
    sql(`DELETE FROM ${tabla} WHERE id = ${x}`);
  }
  // Con una factura, no se borra nada
  const fid = sql(`INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAP-E2E Fiscal', 'NoBorrar') RETURNING id`);
  sql(`INSERT INTO ventas.documentos (tipo, estado, paciente_id) VALUES ('cotizacion', 'borrador', ${fid})`);
  const no = await request.post('/api/papelera/borrar_paciente_prueba', { headers: h, data: { id: fid, nombre: 'PAP-E2E Fiscal NoBorrar' } });
  expect(no.status()).toBe(409);
  expect(sql(`SELECT count(*) FROM clinico.pacientes WHERE id = ${fid}`)).toBe('1');
  sql(`DELETE FROM ventas.documentos WHERE paciente_id = ${fid}; DELETE FROM clinico.pacientes WHERE id = ${fid}`);
});
