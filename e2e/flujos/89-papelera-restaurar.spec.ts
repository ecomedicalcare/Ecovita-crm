/**
 * pap-2 (Carlos, 1-ene-2027): la Papelera general restaura en las 16 pestañas. Por cada tipo: se borra, se restaura y queda
 * igual; lo que se fue junto vuelve junto, y nada vuelve a ciegas (choques, permisos, 24 h de quien borró).
 * Datos FICTICIOS con la marca PAPR; al terminar se quitan de la base.
 */
import { execFileSync } from 'node:child_process';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const YO = "(SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e')";
const SIN = 'papr-sin-permisos';
const inserta = (q: string) => Number(sql(`WITH z AS (${q} RETURNING id) SELECT id FROM z`));

/** Cada tipo: su tabla y cómo se crea una fila viva (`p` paciente, `h` su historia, `c` una consulta). */
const TIPOS: [string, string, (x: { p: number; h: number; c: number }) => string][] = [
  ['cita', 'agenda.citas', ({ p }) => `(paciente_id, nombre, estudio, fecha, estado) VALUES (${p}, 'PAPR cita', 'PAPR', now() - interval '3 days', 'pendiente')`],
  ['estudio_pacs', 'pacs.estudios', ({ p }) => `(paciente_id, numero_estudio, tipo_estudio, estado) VALUES (${p}, 'PAPR-PACS', 'Sonografía', 'pendiente')`],
  ['evaluacion', 'clinico.evaluaciones', ({ p }) => `(paciente_id, codigo, estado) VALUES (${p}, 'PAPR-EV', 'finalizado')`],
  ['consulta', 'clinico.hc_consultas', ({ h }) => `(historia_clinica_id, motivo_consulta, estado) VALUES (${h}, 'PAPR borrador', 'borrador')`],
  ['alergia', 'clinico.hc_alergias', ({ h }) => `(historia_clinica_id, agente) VALUES (${h}, 'PAPR penicilina')`],
  ['vacuna', 'clinico.hc_vacunas', ({ h }) => `(historia_clinica_id, nombre_vacuna) VALUES (${h}, 'PAPR tétanos')`],
  ['antecedente_personal', 'clinico.hc_antecedentes_personales', ({ h }) => `(historia_clinica_id, diabetes) VALUES (${h}, true)`],
  ['antecedente_familiar', 'clinico.hc_antecedentes_familiares', ({ h }) => `(historia_clinica_id, cancer) VALUES (${h}, true)`],
  ['adenda', 'clinico.hc_adendas', ({ c }) => `(consulta_id, texto) VALUES (${c}, 'PAPR adenda')`],
  ['indicacion', 'documentos.indicaciones', ({ p }) => `(paciente_id, numero_indicacion, tipo, estado) VALUES (${p}, 'PAPR-IND', 'receta', 'activa')`],
  ['medico_legal', 'documentos.medico_legales', ({ p }) => `(paciente_id, procedimiento, estado) VALUES (${p}, 'PAPR consentimiento', 'pendiente')`],
  ['empresa', 'ocupacional.empresas', () => `(nombre, rnc) VALUES ('PAPR Empresa', 'PAPR-77001')`],
  ['certificado', 'documentos.certificados', ({ p }) => `(paciente_id, tipo_certificado, estado) VALUES (${p}, 'PAPR certificado', 'borrador')`],
  ['nota', 'clinico.notas_evolucion', ({ p }) => `(paciente_id, codigo, estado) VALUES (${p}, 'PAPR-NE', 'borrador')`],
  ['item', 'finanzas.items', () => `(codigo, nombre, estatus, activo) VALUES ('PAPR-IT', 'PAPR ítem', 'activo', true)`],
  ['articulo', 'inventario.articulos', () => `(codigo, nombre) VALUES ('PAPR-AR', 'PAPR guantes')`],
  ['ars', 'finanzas.ars', () => `(nombre) VALUES ('PAPR ARS')`],
  ['contacto', 'finanzas.contactos', () => `(nombre) VALUES ('PAPR Contacto')`],
  ['usuario', 'seguridad.usuarios', () => `(usuario, email, nombre, rol, activo) VALUES ('papr-cuenta', 'papr-cuenta@ejemplo.test', 'PAPR Cuenta', 'recepcion', true)`],
  ['historia', 'clinico.historias_clinicas', ({ p }) => `(paciente_id, numero_expediente) SELECT id, 'PAPR-HC-SOLA' FROM clinico.pacientes WHERE nombre = 'PAPR Solo' AND ${p} > 0`],
  ['paciente', 'clinico.pacientes', () => `(nombre, apellido, cedula) VALUES ('PAPR Ficha', 'Igual', 'PAPR-00100')`],
];

const LIMPIAR = `DELETE FROM clinico.hc_adendas WHERE texto LIKE 'PAPR%';
DELETE FROM clinico.hc_alergias WHERE agente LIKE 'PAPR%'; DELETE FROM clinico.hc_vacunas WHERE nombre_vacuna LIKE 'PAPR%';
DELETE FROM clinico.hc_antecedentes_personales x USING clinico.historias_clinicas h WHERE h.id = x.historia_clinica_id AND h.numero_expediente LIKE 'PAPR%';
DELETE FROM clinico.hc_antecedentes_familiares x USING clinico.historias_clinicas h WHERE h.id = x.historia_clinica_id AND h.numero_expediente LIKE 'PAPR%';
DELETE FROM clinico.hc_consultas WHERE motivo_consulta LIKE 'PAPR%'; DELETE FROM clinico.historias_clinicas WHERE numero_expediente LIKE 'PAPR%';
DELETE FROM agenda.citas WHERE nombre LIKE 'PAPR%'; DELETE FROM pacs.estudios WHERE numero_estudio LIKE 'PAPR%';
DELETE FROM clinico.evaluaciones WHERE codigo LIKE 'PAPR%'; DELETE FROM documentos.indicaciones WHERE numero_indicacion LIKE 'PAPR%';
DELETE FROM documentos.medico_legales WHERE procedimiento LIKE 'PAPR%'; DELETE FROM documentos.certificados WHERE tipo_certificado LIKE 'PAPR%';
DELETE FROM clinico.notas_evolucion WHERE codigo LIKE 'PAPR%'; DELETE FROM clinico.pacientes WHERE nombre LIKE 'PAPR%';
DELETE FROM ocupacional.empresas WHERE nombre LIKE 'PAPR%'; DELETE FROM finanzas.items WHERE codigo LIKE 'PAPR%';
DELETE FROM inventario.articulos WHERE codigo LIKE 'PAPR%'; DELETE FROM finanzas.ars WHERE nombre ILIKE 'PAPR%';
DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAPR%';
DELETE FROM seguridad.usuario_permisos p USING seguridad.usuarios u WHERE u.id = p.usuario_id AND u.usuario LIKE 'papr-%';
DELETE FROM sistema.eco_avisos a USING seguridad.usuarios u WHERE u.id = a.usuario_id AND u.usuario LIKE 'papr-%';
DELETE FROM seguridad.sesiones x USING seguridad.usuarios u WHERE u.id = x.usuario_id AND u.usuario LIKE 'papr-%';
DELETE FROM seguridad.usuarios WHERE usuario LIKE 'papr-cuenta%';`;

// Todo menos las marcas del borrado, la hora del último cambio, quién lo cambió y el número corrido de ítems (se reordena a propósito)
const foto = (tabla: string, id: number) => sql(`SELECT to_jsonb(x) - ARRAY['actualizado_en', 'fecha_actualizacion', 'actualizado_por', 'numero_secuencial', 'intentos_fallidos'] FROM ${tabla} x WHERE id = ${id}`);
const borrar = (tabla: string, id: number, quien = YO, hace = '0 hours') =>
  sql(`UPDATE ${tabla} SET deleted_at = now() - interval '${hace}', deleted_by = ${quien}, motivo_borrado = 'PAPR prueba' WHERE id = ${id}`);
const vivo = (tabla: string, id: number) => sql(`SELECT deleted_at IS NULL FROM ${tabla} WHERE id = ${id}`) === 't';
/** Cuántas restauraciones (ítems: «reactivado») hay en la bitácora. */
const bitacora = () => Number(sql(`SELECT count(*) FROM sistema.auditoria WHERE accion LIKE '%restaurar%'`));
const pedir = (request: APIRequestContext, headers: Record<string, string>, elementos: { tipo: string; id: number }[]) =>
  request.post('/api/papelera/restaurar', { headers, data: { elementos } });

let base: { p: number; h: number; c: number };
test.beforeAll(() => {
  sql(LIMPIAR);
  const p = inserta(`INSERT INTO clinico.pacientes (nombre, apellido, cedula) VALUES ('PAPR Paciente', 'Base', 'PAPR-00200')`);
  inserta(`INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPR Solo', 'Historia')`);
  const h = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${p}, 'PAPR-HC')`);
  const c = inserta(`INSERT INTO clinico.hc_consultas (historia_clinica_id, motivo_consulta, estado) VALUES (${h}, 'PAPR cerrada', 'cerrada')`);
  base = { p, h, c };
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en) SELECT '${SIN}', '${SIN}@ejemplo.test', 'Sin permisos', 'editor', password_hash, now()
    FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING;
    INSERT INTO sistema.eco_avisos (usuario_id, encendidos, bienvenida) SELECT id, false, now() FROM seguridad.usuarios WHERE usuario = '${SIN}' ON CONFLICT (usuario_id) DO NOTHING`);
});
test.afterAll(() => sql(LIMPIAR));

test('cada tipo: se borra, se restaura y queda igual', async ({ request }) => {
  const s = await sesion(request);
  for (const [tipo, tabla, valores] of TIPOS) {
    const id = inserta(`INSERT INTO ${tabla} ${valores(base)}`), antes = foto(tabla, id);
    borrar(tabla, id);
    const d = await s.leer(`papelera/detalle?tipo=${tipo}&id=${id}`);
    expect(d.choques, tipo).toEqual([]);
    expect(d.puede_restaurar, tipo).toBe(true);
    const huella = bitacora();
    const r = await s.enviar('papelera/restaurar', { elementos: [{ tipo, id }] });
    expect(r.restaurados, tipo).toEqual([{ tipo, id }]);
    expect(JSON.parse(foto(tabla, id)), tipo).toEqual(JSON.parse(antes));
    expect(bitacora(), `${tipo}: bitácora`).toBe(huella + 1);
    // Otra vez (doble clic): ya está hecho, no falla
    expect((await pedir(request, s.headers, [{ tipo, id }])).status(), tipo).toBe(200);
  }
});

test('el paciente vuelve con su historia; lo que se borró antes por su cuenta se queda', async ({ request }) => {
  const s = await sesion(request);
  const p = inserta(`INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPR Junto', 'Vuelve')`);
  const h = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${p}, 'PAPR-HC-J')`);
  const vieja = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, deleted_at) VALUES (${p}, 'PAPR-HC-V', now() - interval '5 days')`);
  const cita = inserta(`INSERT INTO agenda.citas (paciente_id, nombre, estudio, fecha, estado) VALUES (${p}, 'PAPR junto', 'PAPR', now() - interval '1 day', 'pendiente')`);
  borrar('agenda.citas', cita);
  await s.enviar('pacientes/papelera', { ids: [p], motivo: 'PAPR prueba' });
  expect(vivo('clinico.historias_clinicas', h)).toBe(false);
  // La cita sola no vuelve: quedaría sin paciente
  const sola = await pedir(request, s.headers, [{ tipo: 'cita', id: cita }]);
  expect(sola.status()).toBe(409);
  expect((await sola.json()).error).toContain('restaura primero al paciente');
  expect((await s.leer(`papelera/detalle?tipo=paciente&id=${p}`)).arrastra).toContainEqual({ etiqueta: 'Historias clínicas', n: 1 });
  // En lote, sin importar el orden, el paciente va primero
  const r = await s.enviar('papelera/restaurar', { elementos: [{ tipo: 'cita', id: cita }, { tipo: 'historia', id: h }, { tipo: 'paciente', id: p }] });
  expect(r.fallidos).toEqual([]);
  expect(r.restaurados).toHaveLength(3);
  for (const [t, id] of [['clinico.pacientes', p], ['clinico.historias_clinicas', h], ['agenda.citas', cita]] as const) expect(vivo(t, id), t).toBe(true);
  expect(vivo('clinico.historias_clinicas', vieja)).toBe(false);
});

test('los choques no dejan restaurar y dicen por qué', async ({ request }) => {
  const s = await sesion(request);
  const choca = async (tipo: string, tabla: string, id: number, texto: string) => {
    expect((await s.leer(`papelera/detalle?tipo=${tipo}&id=${id}`)).choques.join(' '), tipo).toContain(texto);
    const r = await pedir(request, s.headers, [{ tipo, id }]);
    expect(r.status(), tipo).toBe(409);
    expect((await r.json()).error, tipo).toContain(texto);
    expect(vivo(tabla, id), tipo).toBe(false);
  };
  // La misma cédula, escrita de otra forma
  const pac = inserta(`INSERT INTO clinico.pacientes (nombre, apellido, cedula) VALUES ('PAPR Doble', 'Uno', '999-0000001-7')`);
  borrar('clinico.pacientes', pac);
  inserta(`INSERT INTO clinico.pacientes (nombre, apellido, cedula) VALUES ('PAPR Doble', 'Dos', '99900000017')`);
  await choca('paciente', 'clinico.pacientes', pac, 'misma cédula');
  // Un nombre de ARS que ya se volvió a crear
  const ars = inserta(`INSERT INTO finanzas.ars (nombre) VALUES ('PAPR Repetida')`);
  borrar('finanzas.ars', ars);
  inserta(`INSERT INTO finanzas.ars (nombre) VALUES ('papr repetida')`);
  await choca('ars', 'finanzas.ars', ars, 'mismo nombre');
  // La nota de un control se maneja desde su consulta
  const nota = inserta(`INSERT INTO clinico.notas_evolucion (paciente_id, codigo, estado, de_control, consulta_id) VALUES (${base.p}, 'PAPR-NC', 'borrador', true, ${base.c})`);
  borrar('clinico.notas_evolucion', nota);
  await choca('nota', 'clinico.notas_evolucion', nota, 'consulta de control');
  // Otra cita tomó su hora mientras estaba en la papelera
  const cuando = "date_trunc('day', now()) + interval '400 days 10 hours'";
  const cita = inserta(`INSERT INTO agenda.citas (nombre, estudio, fecha, estado) VALUES ('PAPR hora 1', 'PAPR', ${cuando}, 'pendiente')`);
  borrar('agenda.citas', cita);
  const otra = inserta(`INSERT INTO agenda.citas (nombre, estudio, fecha, estado) VALUES ('PAPR hora 2', 'PAPR', ${cuando}, 'pendiente')`);
  await choca('cita', 'agenda.citas', cita, 'Su hora ya la tiene otra cita');
  sql(`UPDATE agenda.citas SET estado = 'cancelada' WHERE id = ${otra}`);
  expect((await pedir(request, s.headers, [{ tipo: 'cita', id: cita }])).status()).toBe(200);
  // En un lote, lo que choca se dice y lo demás vuelve
  const it = inserta(`INSERT INTO finanzas.items (codigo, nombre) VALUES ('PAPR-LOTE', 'PAPR lote')`);
  borrar('finanzas.items', it);
  const r = await s.enviar('papelera/restaurar', { elementos: [{ tipo: 'ars', id: ars }, { tipo: 'item', id: it }] });
  expect(r.restaurados).toEqual([{ tipo: 'item', id: it }]);
  expect(r.fallidos[0]).toMatchObject({ tipo: 'ars', id: ars, titulo: 'PAPR Repetida' });
});

test('permisos: lo propio en 24 h, el del módulo, y una cuenta solo quien maneja usuarios', async ({ request }) => {
  const ELLA = `(SELECT id FROM seguridad.usuarios WHERE usuario = '${SIN}')`;
  const art = (n: string) => inserta(`INSERT INTO inventario.articulos (codigo, nombre) VALUES ('PAPR-${n}', 'PAPR ${n}')`);
  const [propio, tarde, ajeno] = [art('P1'), art('P2'), art('P3')];
  borrar('inventario.articulos', propio, ELLA);
  borrar('inventario.articulos', tarde, ELLA, '25 hours');
  borrar('inventario.articulos', ajeno);
  const m = await sesion(request, SIN);
  const estado = async (h: Record<string, string>, tipo: string, id: number) => (await pedir(request, h, [{ tipo, id }])).status();
  expect(await estado(m.headers, 'articulo', propio)).toBe(200);
  expect(await estado(m.headers, 'articulo', tarde)).toBe(403);
  expect(await estado(m.headers, 'articulo', ajeno)).toBe(403);
  // Lo que no existe contesta igual: no confirma qué hay en la papelera
  expect(await estado(m.headers, 'articulo', 999999999)).toBe(403);
  // «Restaurar elementos» abre todas las pestañas menos las cuentas de usuario
  sql(`INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) VALUES (${ELLA}, 'puede_restaurar_citas') ON CONFLICT DO NOTHING`);
  const c = await sesion(request, SIN);
  expect(await estado(c.headers, 'articulo', ajeno)).toBe(200);
  const cuenta = inserta(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol) VALUES ('papr-cuenta-2', 'papr-cuenta-2@ejemplo.test', 'PAPR Otra', 'recepcion')`);
  borrar('seguridad.usuarios', cuenta, ELLA);
  expect(await estado(c.headers, 'usuario', cuenta)).toBe(403);
  expect(vivo('seguridad.usuarios', cuenta)).toBe(false);
  // Datos mal mandados
  const s = await sesion(request);
  expect((await pedir(request, s.headers, [])).status()).toBe(400);
  expect((await pedir(request, s.headers, [{ tipo: 'factura', id: 1 }])).status()).toBe(400);
});
