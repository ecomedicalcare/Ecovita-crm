/**
 * pap-1 (Carlos, 1-ene-2027): la Papelera general lee las 16 pestañas, cada una de su tabla, con la protección que toca
 * por estado, y cada quien ve solo las suyas. Datos FICTICIOS con la marca PAP-E2E; al terminar se quitan de la base.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { sesion } from './api';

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
DELETE FROM seguridad.usuario_permisos p USING seguridad.usuarios u WHERE u.id = p.usuario_id AND u.usuario = 'e2e-medico' AND p.permiso = 'puede_ver_papelera_certificados';`;

test.beforeAll(() => { sql(LIMPIAR); sql(SEMILLA); });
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
  expect((await de('consultorio'))[0].proteccion.clase).toBe('ninguna');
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
  const m = await sesion(request, 'e2e-medico');
  expect((await request.get('/api/papelera/resumen', { headers: m.headers })).status()).toBe(403);
  sql(`INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, 'puede_ver_papelera_certificados' FROM seguridad.usuarios WHERE usuario = 'e2e-medico' ON CONFLICT DO NOTHING`);
  const c = await sesion(request, 'e2e-medico');
  const r = await c.leer('papelera/resumen');
  expect(r.pestanas.map((p: { clave: string }) => p.clave)).toEqual(['certificados']);
  expect((await c.leer('papelera/lista?q=PAP-E2E')).filas.every((f: { pestana: string }) => f.pestana === 'certificados')).toBe(true);
  expect((await request.get('/api/papelera/lista?pestana=pacientes', { headers: c.headers })).status()).toBe(403);
});
