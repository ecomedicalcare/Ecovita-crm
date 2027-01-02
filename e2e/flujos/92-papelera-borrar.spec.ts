/**
 * pap-4 (Carlos, 1-ene-2027): borrar para siempre, solo el superadministrador. Lo protegido se conserva 5 años, lo fiscal y
 * la evaluación anulada no se borran nunca, y lo que algo vivo todavía usa se queda. Datos FICTICIOS con la marca PAPB.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { CLAVE, entrar, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const ADMIN = 'papb-admin';
const DE_PAPB = "(SELECT id FROM clinico.pacientes WHERE nombre = 'PAPB')", DE_HC = "(SELECT id FROM clinico.historias_clinicas WHERE numero_expediente LIKE 'PAPB-HC%')";
const LIMPIAR = `DELETE FROM inventario.articulos WHERE nombre LIKE 'PAPB%'; DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAPB%'; DELETE FROM finanzas.items WHERE nombre LIKE 'PAPB%';
DELETE FROM agenda.tareas WHERE titulo LIKE 'PAPB%'; DELETE FROM agenda.cita_pagos WHERE cita_id IN (SELECT id FROM agenda.citas WHERE nombre LIKE 'PAPB%'); DELETE FROM agenda.citas WHERE nombre LIKE 'PAPB%';
DELETE FROM pacs.sin_asignar WHERE sop_instance_uid LIKE 'PAPB%'; DELETE FROM pacs.archivos WHERE nombre_archivo = 'papb.png'; DELETE FROM pacs.estudios WHERE numero_estudio LIKE 'PAPB%'; DELETE FROM clinico.evaluacion_historial WHERE evaluacion_id IN (SELECT id FROM clinico.evaluaciones WHERE codigo LIKE 'PAPB%'); DELETE FROM clinico.evaluaciones WHERE codigo LIKE 'PAPB%';
DELETE FROM clinico.notas_evolucion WHERE codigo LIKE 'PAPB%'; DELETE FROM documentos.indicacion_medicamentos WHERE nombre_medicamento = 'PAPB';
DELETE FROM documentos.indicaciones WHERE paciente_id IN ${DE_PAPB}; DELETE FROM documentos.certificados WHERE paciente_id IN ${DE_PAPB}; DELETE FROM documentos.medico_legales WHERE paciente_id IN ${DE_PAPB};
DELETE FROM clinico.hc_adendas WHERE texto LIKE 'PAPB%' OR consulta_id IN (SELECT id FROM clinico.hc_consultas WHERE motivo_consulta LIKE 'PAPB%'); ${['hc_alergias', 'hc_vacunas', 'hc_antecedentes_personales', 'hc_antecedentes_familiares', 'hc_consultas'].map((t) => `DELETE FROM clinico.${t} WHERE historia_clinica_id IN ${DE_HC};`).join(' ')}
DELETE FROM clinico.historias_clinicas WHERE numero_expediente LIKE 'PAPB-HC%'; DELETE FROM clinico.pacientes WHERE nombre = 'PAPB';
DELETE FROM ocupacional.empresas WHERE nombre LIKE 'PAPB%'; DELETE FROM finanzas.ars WHERE nombre LIKE 'PAPB%'; DELETE FROM seguridad.usuarios WHERE usuario = 'papb-nunca-entro';`;
/** Inserta en la papelera (borrada hace `dias`) y devuelve { tipo, id }. */
const en = (tipo: string, tabla: string, cols: string, vals: string, dias = 0) => ({ tipo,
  id: Number(sql(`WITH z AS (INSERT INTO ${tabla} (${cols}, deleted_at) VALUES (${vals}, now() - interval '${dias} days') RETURNING id) SELECT id FROM z`)) });
const existe = (tabla: string, id: number) => sql(`SELECT count(*) FROM ${tabla} WHERE id = ${id}`) === '1';
const hace = (anios: number, dias = 0) => `now() - interval '${anios} years ${dias} days'`;

/** Con la contraseña confirmada, como la pide la pantalla. */
async function superior(request: APIRequestContext) {
  const s = await sesion(request), { pase } = await s.enviar('perfil/confirmar', { password: CLAVE });
  const pide = async (accion: string, data: unknown) => {
    const r = await request.post(`/api/papelera/${accion}`, { headers: { ...s.headers, 'X-Confirmacion': pase }, data });
    return { estado: r.status(), ...(await r.json()) };
  };
  return { s, pide };
}

test.beforeAll(() => {
  sql(LIMPIAR);
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en) SELECT '${ADMIN}', '${ADMIN}@ejemplo.test', 'Administrador de prueba', 'admin', password_hash, now()
    FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING;
    INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, p FROM seguridad.usuarios, unnest(ARRAY['puede_ver_papelera', 'puede_restaurar_citas', 'puede_eliminar_permanente', 'puede_vaciar_papelera']) p WHERE usuario = '${ADMIN}' ON CONFLICT DO NOTHING`);
});
test.afterAll(() => sql(LIMPIAR));

test('solo el superadministrador, con su contraseña y el nombre escrito', async ({ request }) => {
  const c = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Solo super'"), elementos = [c];
  const a = await sesion(request, ADMIN);
  expect((await a.leer(`papelera/detalle?tipo=contacto&id=${c.id}`)).puede_borrar).toBe(false);
  for (const [accion, data] of [['borrar', { elementos, confirma: 'PAPB Solo super' }], ['vaciar', { pestana: 'todo', confirma: 'BORRAR' }]] as const) {
    expect((await request.post(`/api/papelera/${accion}`, { headers: a.headers, data })).status()).toBe(403);
  }
  const { s, pide } = await superior(request);
  const sin = await request.post('/api/papelera/borrar', { headers: s.headers, data: { elementos, confirma: 'PAPB Solo super' } });
  expect((await sin.json()).codigo).toBe('confirmar_identidad');
  expect(await pide('borrar', { elementos, confirma: 'otro' })).toMatchObject({ estado: 400, codigo: 'confirma' });
  expect(existe('finanzas.contactos', c.id)).toBe(true);
  expect(await pide('borrar', { elementos, confirma: 'papb  solo super' })).toMatchObject({ estado: 200, borrados: [c] });
  expect(existe('finanzas.contactos', c.id)).toBe(false);
  expect(sql(`SELECT count(*) FROM sistema.auditoria WHERE accion = 'papelera_borrado_definitivo' AND referencia_id = ${c.id}`)).toBe('1');
  // Lo que está vivo no se borra desde aquí
  const vivo = Number(sql("WITH z AS (INSERT INTO finanzas.contactos (nombre) VALUES ('PAPB Vivo') RETURNING id) SELECT id FROM z"));
  expect((await pide('borrar', { elementos: [{ tipo: 'contacto', id: vivo }], confirma: 'PAPB Vivo' })).estado).toBe(404);
  expect(existe('finanzas.contactos', vivo)).toBe(true);
});

test('los 21 tipos se borran cuando nada los protege, con lo suyo y sus archivos', async ({ request }) => {
  const { pide } = await superior(request), viejo = hace(5, 2);
  const p = Number(sql("WITH z AS (INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPB', 'Vivo') RETURNING id) SELECT id FROM z"));
  const h = Number(sql(`WITH z AS (INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente, creado_en) VALUES (${p}, 'PAPB-HC', ${viejo}) RETURNING id) SELECT id FROM z`));
  const k = Number(sql(`WITH z AS (INSERT INTO clinico.hc_consultas (historia_clinica_id, motivo_consulta, estado) VALUES (${h}, 'PAPB viva', 'borrador') RETURNING id) SELECT id FROM z`));
  const TABLA: Record<string, string> = {
    cita: 'agenda.citas', estudio_pacs: 'pacs.estudios', evaluacion: 'clinico.evaluaciones', consulta: 'clinico.hc_consultas', historia: 'clinico.historias_clinicas', alergia: 'clinico.hc_alergias',
    vacuna: 'clinico.hc_vacunas', antecedente_personal: 'clinico.hc_antecedentes_personales', antecedente_familiar: 'clinico.hc_antecedentes_familiares', adenda: 'clinico.hc_adendas',
    indicacion: 'documentos.indicaciones', medico_legal: 'documentos.medico_legales', empresa: 'ocupacional.empresas', certificado: 'documentos.certificados', paciente: 'clinico.pacientes',
    nota: 'clinico.notas_evolucion', item: 'finanzas.items', articulo: 'inventario.articulos', ars: 'finanzas.ars', usuario: 'seguridad.usuarios', contacto: 'finanzas.contactos',
  };
  // Lo que lleva fechas viejas también se borró hace más de 5 años: el plazo cuenta desde lo último
  const pon = (tipo: string, cols: string, vals: string) => en(tipo, TABLA[tipo]!, cols, vals, vals.includes(viejo) ? 1830 : 0);
  const otro = Number(sql("WITH z AS (INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPB', 'Otro') RETURNING id) SELECT id FROM z"));
  const l = [
    pon('cita', 'nombre, estudio, fecha, estado', "'PAPB cita', 'PAPB cita', now(), 'pendiente'"),
    // Con imagen y 5 años cumplidos: se va también su archivo del disco
    pon('estudio_pacs', 'paciente_id, numero_estudio, estado, total_imagenes, fecha_solicitud, creado_en', `${p}, 'PAPB-E', 'pendiente', 1, ${viejo}, ${viejo}`),
    pon('evaluacion', 'paciente_id, codigo, estado, creado_en, actualizado_en', `${p}, 'PAPB-EV', 'finalizado', ${viejo}, ${viejo}`),
    pon('consulta', 'historia_clinica_id, motivo_consulta, estado', `${h}, 'PAPB consulta', 'borrador'`),
    pon('historia', 'paciente_id, numero_expediente, creado_en, actualizado_en', `${otro}, 'PAPB-HC2', ${viejo}, ${viejo}`),
    pon('alergia', 'historia_clinica_id, agente, creado_en', `${h}, 'PAPB polen', ${viejo}`), pon('vacuna', 'historia_clinica_id, nombre_vacuna, creado_en', `${h}, 'PAPB vacuna', ${viejo}`),
    pon('antecedente_personal', 'historia_clinica_id, actualizado_en', `${h}, ${viejo}`), pon('antecedente_familiar', 'historia_clinica_id, actualizado_en', `${h}, ${viejo}`),
    pon('adenda', 'consulta_id, texto, creado_en', `${k}, 'PAPB adenda', ${viejo}`),
    pon('indicacion', 'paciente_id, tipo, estado', `${p}, 'receta', 'borrador'`), pon('medico_legal', 'paciente_id, procedimiento, estado', `${p}, 'PAPB legal', 'pendiente'`),
    pon('empresa', 'nombre', "'PAPB Empresa'"), pon('certificado', 'paciente_id, tipo_certificado, estado', `${p}, 'PAPB cert', 'borrador'`),
    pon('paciente', 'nombre, apellido', "'PAPB', 'Duplicado'"), pon('nota', 'paciente_id, codigo, estado', `${p}, 'PAPB-NE', 'borrador'`),
    pon('item', 'codigo, nombre', "'PAPB-IT', 'PAPB ítem'"), pon('articulo', 'codigo, nombre', "'PAPB-AR', 'PAPB guantes'"), pon('ars', 'nombre', "'PAPB ARS'"),
    pon('usuario', 'usuario, nombre, rol', "'papb-nunca-entro', 'PAPB Cuenta', 'recepcion'"), pon('contacto', 'nombre', "'PAPB Contacto'"),
  ];
  expect(l.map((x) => x.tipo).sort()).toEqual(Object.keys(TABLA).sort());
  const id = (t: string) => l.find((x) => x.tipo === t)!.id;
  const ruta = `pacs/papb/${id('estudio_pacs')}.png`, disco = path.join(process.env.ARCHIVOS_DIR || path.resolve(__dirname, '../../apps/api/archivos-privados'), ruta);
  mkdirSync(path.dirname(disco), { recursive: true });
  writeFileSync(disco, 'imagen ficticia');
  sql(`INSERT INTO pacs.archivos (estudio_id, nombre_archivo, ruta_relativa) VALUES (${id('estudio_pacs')}, 'papb.png', '${ruta}');
    INSERT INTO documentos.indicacion_medicamentos (indicacion_id, nombre_medicamento) VALUES (${id('indicacion')}, 'PAPB');
    INSERT INTO documentos.indicacion_versiones (indicacion_id, version, contenido) VALUES (${id('indicacion')}, 1, '{}');
    INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) VALUES (${id('usuario')}, 'puede_ver_citas');
    INSERT INTO agenda.tareas (titulo, cita_id) VALUES ('PAPB tarea', ${id('cita')})`);
  const r = await pide('borrar', { elementos: l, confirma: 'BORRAR' });
  expect(r.fallidos).toEqual([]);
  expect(r.borrados).toHaveLength(21);
  for (const x of l) expect(existe(TABLA[x.tipo]!, x.id), x.tipo).toBe(false);
  expect(existsSync(disco)).toBe(false);
  expect(sql(`SELECT count(*) FROM pacs.archivos WHERE ruta_relativa = '${ruta}'`)).toBe('0');
  // La tarea sigue, sin su enlace; el paciente y la historia vivos no se tocan
  expect(sql("SELECT count(*) FROM agenda.tareas WHERE titulo = 'PAPB tarea' AND cita_id IS NULL")).toBe('1');
  expect([existe('clinico.pacientes', p), existe('clinico.historias_clinicas', h), existe('clinico.hc_consultas', k)]).toEqual([true, true, true]);
});

test('no se borra: antes de 5 años, la evaluación anulada, lo cobrado ni lo que algo todavía usa', async ({ request }) => {
  const { s, pide } = await superior(request);
  const ev = (codigo: string, estado: string, desde: string, dias = 0) => en('evaluacion', 'clinico.evaluaciones', 'codigo, estado, creado_en, actualizado_en', `'${codigo}', '${estado}', ${desde}, ${desde}`, dias);
  const casi = ev('PAPB-CASI', 'finalizado', `${hace(5)} + interval '2 days'`), anulada = ev('PAPB-ANULADA', 'anulado', hace(8), 2900);
  const cobrada = en('cita', 'agenda.citas', 'nombre, estudio, fecha, estado', "'PAPB cobrada', 'PAPB cobrada', now(), 'pendiente'");
  sql(`INSERT INTO agenda.cita_pagos (cita_id, monto) VALUES (${cobrada.id}, 100)`);
  const proveedor = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Proveedor'");
  sql(`INSERT INTO inventario.articulos (codigo, nombre, proveedor_id) VALUES ('PAPB-VIVO', 'PAPB vivo', ${proveedor.id})`);
  for (const [x, confirma, codigo, texto] of [[casi, 'Evaluación médica', 'protegido', /conserva 5 años.*Se podrá borrar desde el \d\d\/\d\d\/\d{4}/], [anulada, 'Evaluación médica', 'protegido', /anulada/],
    [cobrada, 'PAPB cobrada', 'protegido', /fiscal/], [proveedor, 'PAPB Proveedor', 'en_uso', /artículos/]] as const) {
    const r = await pide('borrar', { elementos: [x], confirma });
    expect([r.estado, r.codigo], JSON.stringify(r)).toEqual([409, codigo]);
    expect(r.error ?? r.message ?? r.msg).toMatch(texto);
  }
  expect((await s.leer(`papelera/detalle?tipo=evaluacion&id=${anulada.id}`)).puede_borrar).toBe(false);
  // En lote: se va lo que puede y se dice por qué se quedó lo demás
  const libre = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Libre'");
  const r = await pide('borrar', { elementos: [casi, anulada, cobrada, proveedor, libre], confirma: 'borrar' });
  expect(r.borrados).toEqual([libre]);
  expect(r.fallidos.map((f: { tipo: string }) => f.tipo).sort()).toEqual(['cita', 'contacto', 'evaluacion', 'evaluacion']);
  expect([existe('clinico.evaluaciones', casi.id), existe('clinico.evaluaciones', anulada.id), existe('agenda.citas', cobrada.id), existe('finanzas.contactos', proveedor.id)]).toEqual([true, true, true, true]);
});

test('sigue protegido lo que se firmó y se reabrió, las imágenes quitadas y lo viejo que se borró hace poco', async ({ request }) => {
  const { pide } = await superior(request);
  const p = Number(sql("WITH z AS (INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPB', 'Reabierto') RETURNING id) SELECT id FROM z"));
  const h = Number(sql(`WITH z AS (INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${p}, 'PAPB-HC3') RETURNING id) SELECT id FROM z`));
  const ev = en('evaluacion', 'clinico.evaluaciones', 'codigo, estado', "'PAPB-REAB', 'borrador'"), con = en('consulta', 'clinico.hc_consultas', 'historia_clinica_id, motivo_consulta, estado', `${h}, 'PAPB reabierta', 'borrador'`);
  const es = en('estudio_pacs', 'pacs.estudios', 'numero_estudio, estado, total_imagenes', "'PAPB-QUIT', 'pendiente', 0");
  const al = en('alergia', 'clinico.hc_alergias', 'historia_clinica_id, agente, creado_en', `${h}, 'PAPB penicilina', ${hace(6)}`, 40);
  sql(`INSERT INTO clinico.evaluacion_historial (evaluacion_id, seccion, tipo, nota) VALUES (${ev.id}, 'cierre', 'reapertura', 'PAPB');
    INSERT INTO clinico.hc_adendas (consulta_id, texto) VALUES (${con.id}, 'PAPB reabierta');
    INSERT INTO pacs.archivos (estudio_id, nombre_archivo, ruta_relativa, deleted_at) VALUES (${es.id}, 'papb.png', 'pacs/papb/quitada.png', now())`);
  const r = await pide('borrar', { elementos: [ev, con, es, al], confirma: 'BORRAR' });
  expect(r.borrados).toEqual([]);
  expect(r.fallidos.map((f: { motivo: string }) => /se conservan? 5 años.*Se podrá borrar desde/.test(f.motivo))).toEqual([true, true, true, true]);
});

test('en un lote, lo que otro restauró no cuenta como borrado; y vaciar no se atasca con lo que está en uso', async ({ request }) => {
  const { pide } = await superior(request);
  const libre = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Lote'"), vuelto = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Vuelto'");
  sql(`UPDATE finanzas.contactos SET deleted_at = NULL WHERE id = ${vuelto.id}`);
  const r = await pide('borrar', { elementos: [libre, vuelto], confirma: 'BORRAR' });
  expect(r.borrados).toEqual([libre]);
  expect(r.fallidos).toMatchObject([{ id: vuelto.id, motivo: expect.stringMatching(/restauró/) }]);
  // 201 más viejos que algo usa, y uno libre detrás: se va el libre
  sql(`WITH c AS (INSERT INTO finanzas.contactos (nombre, deleted_at) SELECT 'PAPB Uso ' || g, now() - interval '90 days' FROM generate_series(1, 201) g RETURNING id)
    INSERT INTO inventario.articulos (codigo, nombre, proveedor_id) SELECT 'PAPB-U' || id, 'PAPB uso ' || id, id FROM c`);
  const ultimo = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Detrás'", 40);
  const v = await pide('vaciar', { pestana: 'contactos', confirma: 'BORRAR' });
  expect(v.borrados).toContainEqual(ultimo);
  expect(v.fallidos.length).toBeGreaterThanOrEqual(201);
  sql("DELETE FROM inventario.articulos WHERE nombre LIKE 'PAPB uso%'; DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAPB Uso%'");
});

test('el paciente de prueba no se lleva la imagen de otra persona ni un pago, y las papeleras de antes ya no borran', async ({ request }) => {
  const { s, pide } = await superior(request);
  const p = Number(sql("WITH z AS (INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPB', 'Prueba') RETURNING id) SELECT id FROM z"));
  const e = Number(sql(`WITH z AS (INSERT INTO pacs.estudios (paciente_id, numero_estudio, estado) VALUES (${p}, 'PAPB-SA', 'pendiente') RETURNING id) SELECT id FROM z`));
  const ajena = Number(sql(`WITH z AS (INSERT INTO pacs.sin_asignar (motivo, sop_instance_uid, estudio_propuesto, ruta_relativa) VALUES ('paciente_distinto', 'PAPB.1', ${e}, 'pacs/papb/ajena.png') RETURNING id) SELECT id FROM z`));
  const cita = Number(sql(`WITH z AS (INSERT INTO agenda.citas (nombre, estudio, fecha, estado, paciente_id) VALUES ('PAPB pago', 'PAPB', now(), 'pendiente', ${p}) RETURNING id) SELECT id FROM z`));
  sql(`INSERT INTO agenda.cita_pagos (cita_id, monto) VALUES (${cita}, 50)`);
  expect(await pide('borrar_paciente_prueba', { id: p, nombre: 'PAPB Prueba' })).toMatchObject({ estado: 409, codigo: 'protegido' });
  sql(`DELETE FROM agenda.cita_pagos WHERE cita_id = ${cita}`);
  expect((await pide('borrar_paciente_prueba', { id: p, nombre: 'PAPB Prueba' })).estado).toBe(200);
  expect(sql(`SELECT coalesce(estudio_propuesto::text, 'suelta') FROM pacs.sin_asignar WHERE id = ${ajena}`)).toBe('suelta');
  sql(`DELETE FROM pacs.sin_asignar WHERE id = ${ajena}`);
  expect((await request.post('/api/items/purgar', { headers: s.headers, data: { ids: [1] } })).status()).toBe(404);
  expect((await request.post('/api/items/vaciar_papelera', { headers: s.headers, data: {} })).status()).toBe(404);
  expect((await (await request.post('/api/usuarios/papelera', { headers: s.headers, data: { accion: 'vaciar' } })).json()).success).toBe(false);
});

test('la pantalla: borrar uno desde ⋯ y vaciar los vencidos de una pestaña', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const uno = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Pantalla'"), vencido = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Vencido'", 40);
  const reciente = en('contacto', 'finanzas.contactos', 'nombre', "'PAPB Reciente'");
  await entrar(page);
  await page.goto('/papelera?tab=contactos&q=PAPB');
  const clave = async () => {
    const d = page.getByRole('dialog').filter({ has: page.locator('input[type=password]') });
    await d.locator('input[type=password]').fill(CLAVE);
    await d.locator('input[type=password]').press('Enter');
  };
  await page.getByRole('button', { name: 'Más acciones de PAPB Pantalla' }).click();
  await page.getByRole('menuitem', { name: 'Borrar para siempre' }).click();
  const aviso = page.getByRole('alertdialog');
  await aviso.getByRole('textbox').fill('otra cosa');
  await aviso.getByRole('button', { name: 'Borrar para siempre' }).click();
  await expect(aviso).toContainText('No coincide');
  await aviso.getByRole('textbox').fill('PAPB Pantalla');
  await aviso.getByRole('button', { name: 'Borrar para siempre' }).click();
  await clave();
  await expect(page.getByText('1 elemento borrado para siempre.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver PAPB Pantalla' })).toHaveCount(0);
  expect(existe('finanzas.contactos', uno.id)).toBe(false);
  // Con la búsqueda puesta no sale: vacía la pestaña entera
  await expect(page.getByRole('button', { name: /^Vaciar vencidos/ })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Buscar en la papelera' }).or(page.getByLabel('Buscar en la papelera')).first().fill('');
  await page.getByRole('button', { name: /^Vaciar vencidos/ }).click();
  await aviso.getByRole('textbox').fill('BORRAR');
  await aviso.getByRole('button', { name: 'Borrar para siempre' }).click();
  await expect(page.getByRole('button', { name: 'Ver PAPB Vencido' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ver PAPB Reciente' })).toBeVisible();
  expect([existe('finanzas.contactos', vencido.id), existe('finanzas.contactos', reciente.id)]).toEqual([false, true]);
  expect(errores).toEqual([]);
});
