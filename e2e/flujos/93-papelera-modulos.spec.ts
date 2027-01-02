/**
 * pap-5 (Carlos, 1-ene-2027): cada módulo usa la Papelera general. Se borra con la acción de siempre, el aviso trae «Deshacer»
 * y «Ver la papelera» del «⋯» abre su pestaña. Datos FICTICIOS con la marca PAPM; al terminar se quitan de la base.
 */
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const inserta = (q: string) => Number(sql(`WITH z AS (${q} RETURNING id) SELECT id FROM z`));
const vivo = (tabla: string, id: number) => sql(`SELECT deleted_at IS NULL FROM ${tabla} WHERE id = ${id}`) === 't';
const DE_HC = "(SELECT id FROM clinico.historias_clinicas WHERE numero_expediente LIKE 'PAPM%')";
const LIMPIAR = `DELETE FROM clinico.hc_alergias WHERE historia_clinica_id IN ${DE_HC}; DELETE FROM clinico.hc_vacunas WHERE historia_clinica_id IN ${DE_HC};
DELETE FROM clinico.hc_consultas WHERE historia_clinica_id IN ${DE_HC}; DELETE FROM clinico.historias_clinicas WHERE numero_expediente LIKE 'PAPM%';
DELETE FROM agenda.historial_citas WHERE cita_id IN (SELECT id FROM agenda.citas WHERE nombre LIKE 'PAPM%'); DELETE FROM agenda.citas WHERE nombre LIKE 'PAPM%';
DELETE FROM pacs.estudios WHERE numero_estudio LIKE 'PAPM%'; DELETE FROM clinico.evaluaciones WHERE codigo LIKE 'PAPM%'; DELETE FROM clinico.notas_evolucion WHERE codigo LIKE 'PAPM%';
DELETE FROM documentos.indicaciones WHERE numero_indicacion LIKE 'PAPM%';
DELETE FROM documentos.medico_legales WHERE procedimiento LIKE 'PAPM%'; DELETE FROM documentos.certificados WHERE tipo_certificado LIKE 'PAPM%';
DELETE FROM clinico.paciente_seguros WHERE ars_id IN (SELECT id FROM finanzas.ars WHERE nombre LIKE 'PAPM%'); DELETE FROM clinico.pacientes WHERE nombre LIKE 'PAPM%';
DELETE FROM ocupacional.empresas WHERE nombre LIKE 'PAPM%'; DELETE FROM finanzas.items WHERE codigo LIKE 'PAPM%'; DELETE FROM inventario.articulos WHERE codigo LIKE 'PAPM%';
DELETE FROM finanzas.ars WHERE nombre LIKE 'PAPM%'; DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAPM%'; DELETE FROM seguridad.sesiones x USING seguridad.usuarios u WHERE u.id = x.usuario_id AND u.usuario LIKE 'papm-%';
DELETE FROM seguridad.usuario_permisos x USING seguridad.usuarios u WHERE u.id = x.usuario_id AND u.usuario LIKE 'papm-%'; DELETE FROM seguridad.usuarios WHERE usuario LIKE 'papm-%' AND id NOT IN (SELECT usuario_id FROM sistema.auditoria WHERE usuario_id IS NOT NULL);`;
test.beforeAll(() => { sql(LIMPIAR); });
test.afterAll(() => { sql(LIMPIAR); });

interface Base { p: number; h: number }
/** Tipo · tabla · cómo se crea · con qué se borra (ruta y datos) · si la respuesta trae los `ids` para deshacer. */
const CASOS: [string, string, (b: Base) => string, string, (id: number) => unknown, boolean?][] = [
  ['cita', 'agenda.citas', ({ p }) => `(paciente_id, nombre, estudio, fecha, estado) VALUES (${p}, 'PAPM cita', 'PAPM', now() - interval '3 days', 'pendiente')`, 'agenda/eliminar', (id) => ({ id, motivo: 'PAPM' })],
  ['estudio_pacs', 'pacs.estudios', ({ p }) => `(paciente_id, numero_estudio, tipo_estudio, estado) VALUES (${p}, 'PAPM-PACS', 'Sonografía', 'pendiente')`, 'pacs/eliminar', (id) => ({ ids: [id] }), true],
  ['evaluacion', 'clinico.evaluaciones', ({ p }) => `(paciente_id, codigo, estado) VALUES (${p}, 'PAPM-EV', 'borrador')`, 'evaluaciones/eliminar_masivo', (id) => ({ ids: [id] }), true],
  ['consulta', 'clinico.hc_consultas', ({ h }) => `(historia_clinica_id, motivo_consulta, estado) VALUES (${h}, 'PAPM borrador', 'borrador')`, 'historia/consulta_eliminar', (id) => ({ id })],
  ['alergia', 'clinico.hc_alergias', ({ h }) => `(historia_clinica_id, agente) VALUES (${h}, 'PAPM penicilina')`, 'historia/alergia_eliminar', (id) => ({ id })],
  ['vacuna', 'clinico.hc_vacunas', ({ h }) => `(historia_clinica_id, nombre_vacuna) VALUES (${h}, 'PAPM tétanos')`, 'historia/vacuna_eliminar', (id) => ({ id })],
  ['indicacion', 'documentos.indicaciones', ({ p }) => `(paciente_id, numero_indicacion, tipo, estado) VALUES (${p}, 'PAPM-IND', 'receta', 'activa')`, 'docmed/papelera', (id) => ({ ids: [id] }), true],
  ['medico_legal', 'documentos.medico_legales', ({ p }) => `(paciente_id, procedimiento, estado) VALUES (${p}, 'PAPM consentimiento', 'pendiente')`, 'medico-legales/papelera', (id) => ({ ids: [id], motivo: 'PAPM repetido' }), true],
  ['certificado', 'documentos.certificados', ({ p }) => `(paciente_id, tipo_certificado, estado) VALUES (${p}, 'PAPM certificado', 'borrador')`, 'certificados/papelera', (id) => ({ ids: [id] }), true],
  ['nota', 'clinico.notas_evolucion', ({ p }) => `(paciente_id, codigo, estado) VALUES (${p}, 'PAPM-NE', 'borrador')`, 'notas/eliminar', (id) => ({ ids: [id], motivo: 'PAPM' }), true],
  ['empresa', 'ocupacional.empresas', () => `(nombre, rnc) VALUES ('PAPM Empresa', 'PAPM-77001')`, 'empresas/eliminar', (id) => ({ ids: [id] }), true],
  ['item', 'finanzas.items', () => `(codigo, nombre, estatus, activo) VALUES ('PAPM-IT', 'PAPM ítem', 'activo', true)`, 'items/eliminar', (id) => ({ ids: [id] }), true],
  ['articulo', 'inventario.articulos', () => `(codigo, nombre) VALUES ('PAPM-AR', 'PAPM guantes')`, 'inventario/eliminar', (id) => ({ ids: [id] }), true],
  ['contacto', 'finanzas.contactos', () => `(nombre) VALUES ('PAPM Contacto')`, 'contactos/accion', (id) => ({ id, accion: 'eliminar' })],
  ['ars', 'finanzas.ars', () => `(nombre) VALUES ('PAPM ARS')`, 'seguros/eliminar', (id) => ({ id, motivo: 'PAPM' }), true],
  ['usuario', 'seguridad.usuarios', () => `(usuario, email, nombre, rol, activo) VALUES ('papm-cuenta', 'papm-cuenta@ejemplo.test', 'PAPM Cuenta', 'recepcion', true)`, 'usuarios/ID/papelera', () => ({ motivo: 'PAPM' })],
  ['paciente', 'clinico.pacientes', () => `(nombre, apellido) VALUES ('PAPM Ficha', 'Vuelve')`, 'pacientes/papelera', (id) => ({ ids: [id], motivo: 'PAPM' }), true],
];

test('lo que borra cada módulo sale en la Papelera general y vuelve con «Deshacer»', async ({ request }) => {
  const s = await sesion(request);
  const p = inserta("INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPM Base', 'Prueba')");
  const h = inserta(`INSERT INTO clinico.historias_clinicas (paciente_id, numero_expediente) VALUES (${p}, 'PAPM-HC')`);
  for (const [tipo, tabla, valores, ruta, datos, conIds] of CASOS) {
    const id = inserta(`INSERT INTO ${tabla} ${valores({ p, h })}`);
    const r = await s.enviar(ruta.replace('ID', String(id)), datos(id));
    expect(vivo(tabla, id), `${tipo}: se borró`).toBe(false);
    if (conIds) expect(r.ids, `${tipo}: la respuesta dice qué borró`).toEqual([id]);
    expect((await s.leer(`papelera/detalle?tipo=${tipo}&id=${id}`)).puede_restaurar, tipo).toBe(true);
    await s.enviar('papelera/restaurar', { elementos: [{ tipo, id }] });
    expect(vivo(tabla, id), `${tipo}: volvió`).toBe(true);
  }
  expect(sql("SELECT count(*) > 0 FROM sistema.auditoria WHERE descripcion LIKE '%PAPM ARS%' AND accion = 'eliminar_ars'")).toBe('t');
});

test('una ARS que ya usa un paciente se desactiva, no se borra; el motivo del médico-legal se guarda', async ({ request }) => {
  const s = await sesion(request);
  const p = inserta("INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPM Asegurado', 'Prueba')");
  const ars = inserta("INSERT INTO finanzas.ars (nombre) VALUES ('PAPM En uso')");
  sql(`INSERT INTO clinico.paciente_seguros (paciente_id, ars_id, numero_afiliado) VALUES (${p}, ${ars}, 'PAPM-1')`);
  expect((await s.enviar('seguros/eliminar', { id: ars }, 409)).error).toContain('desactívala');
  expect(vivo('finanzas.ars', ars)).toBe(true);
  // Tampoco si la usa una cita que está en la papelera: al volver quedaría con una ARS borrada
  const otra = inserta("INSERT INTO finanzas.ars (nombre) VALUES ('PAPM De una cita')");
  inserta(`INSERT INTO agenda.citas (nombre, estudio, fecha, estado, ars_id, deleted_at) VALUES ('PAPM borrada', 'PAPM', now(), 'pendiente', ${otra}, now())`);
  expect((await s.enviar('seguros/eliminar', { id: otra }, 409)).error).toContain('citas');
  const d = inserta(`INSERT INTO documentos.medico_legales (paciente_id, procedimiento, estado) VALUES (${p}, 'PAPM motivo', 'pendiente')`);
  await s.enviar('medico-legales/papelera', { ids: [d], motivo: 'PAPM repetido' });
  expect(sql(`SELECT motivo_borrado FROM documentos.medico_legales WHERE id = ${d}`)).toBe('PAPM repetido');
});

test('el plazo de las citas es uno solo: Configuración, la Papelera y «Deshacer el cambio» dicen lo mismo', async ({ request }) => {
  const s = await sesion(request);
  const plazo = () => Number(sql("SELECT coalesce((SELECT dias FROM sistema.papelera_plazos WHERE pestana = 'agenda'), 30)"));
  const enHorarios = async () => (await s.leer('configuracion/horarios')).params.papelera_citas_dias;
  const antes = plazo();
  try {
    await s.enviar('configuracion/guardar_horarios', { params: { papelera_citas_dias: 45 } });
    expect([plazo(), await enHorarios()]).toEqual([45, 45]);
    const cambio = Number(sql("SELECT max(id) FROM sistema.auditoria WHERE modulo = 'configuracion' AND despues::text LIKE '%papelera_citas_dias%'"));
    await s.enviar('configuracion/deshacer', { id: cambio });
    expect([plazo(), await enHorarios()]).toEqual([antes, antes]);
    // Cambiado en la Papelera, volver a 30 en Configuración se guarda aunque allí ya dijera 30
    sql("UPDATE sistema.papelera_plazos SET dias = 60 WHERE pestana = 'agenda'");
    await s.enviar('configuracion/guardar_horarios', { params: { papelera_citas_dias: 30 } });
    expect(plazo()).toBe(30);
  } finally {
    await s.enviar('configuracion/guardar_horarios', { params: { papelera_citas_dias: antes } });
  }
});

test('quien borró lo suyo lo deshace sin permiso de papelera, y la búsqueda encuentra por SKU y por correo', async ({ request }) => {
  const s = await sesion(request);
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en) SELECT 'papm-limitado', 'papm-limitado@ejemplo.test', 'PAPM Limitado', 'editor', password_hash, now() FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING;
    INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, x FROM seguridad.usuarios, unnest(ARRAY['puede_ver_indicaciones', 'puede_eliminar_indicaciones']) x WHERE usuario = 'papm-limitado' ON CONFLICT DO NOTHING`);
  const l = await sesion(request, 'papm-limitado');
  const p = inserta("INSERT INTO clinico.pacientes (nombre, apellido) VALUES ('PAPM Receta', 'Prueba')");
  const receta = (n: string) => inserta(`INSERT INTO documentos.indicaciones (paciente_id, numero_indicacion, tipo, estado) VALUES (${p}, '${n}', 'receta', 'activa')`);
  const suya = receta('PAPM-R1'), ajena = receta('PAPM-R2');
  const restaura = (id: number) => request.post('/api/papelera/restaurar', { headers: l.headers, data: { elementos: [{ tipo: 'indicacion', id }] } });
  await l.enviar('docmed/papelera', { ids: [suya] });
  await s.enviar('docmed/papelera', { ids: [ajena] });
  expect((await restaura(suya)).status()).toBe(200);
  expect((await restaura(ajena)).status()).toBe(403);
  // Con «Restaurar recetas» ya ve su pestaña y restaura lo de otros
  sql("INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, 'puede_restaurar_indicaciones' FROM seguridad.usuarios WHERE usuario = 'papm-limitado'");
  const l2 = await sesion(request, 'papm-limitado');
  expect((await l2.leer('papelera/resumen')).pestanas.map((x: { clave: string }) => x.clave)).toEqual(['documentos']);

  const item = inserta("INSERT INTO finanzas.items (codigo, nombre, sku, deleted_at) VALUES ('PAPM-SK', 'PAPM con sku', 'SKU-PAPM-9', now())");
  expect((await s.leer('papelera/lista?pestana=items&q=SKU-PAPM-9')).filas.map((x: { id: number }) => x.id)).toEqual([item]);
  const cuenta = inserta("INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, deleted_at) VALUES ('papm-borrada', 'papm-correo@ejemplo.test', 'PAPM Borrada', 'recepcion', now())");
  sql(`INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) VALUES (${cuenta}, 'puede_ver_citas')`);
  expect((await s.leer('papelera/lista?pestana=usuarios&q=papm-correo')).filas.map((x: { id: number }) => x.id)).toEqual([cuenta]);
  expect((await s.leer(`papelera/detalle?tipo=usuario&id=${cuenta}`)).datos).toEqual(expect.arrayContaining([
    { etiqueta: 'Correo', valor: 'papm-correo@ejemplo.test' }, { etiqueta: 'Permisos que recupera', valor: '1: Ver la agenda' }]));
});

const MODULOS: [string, string][] = [['/agenda', 'agenda'], ['/pacs', 'pacs'], ['/evaluacion_medica', 'evaluacion'], ['/consultorio', 'consultorio'], ['/historia-clinica', 'historia'],
  ['/recetas', 'documentos'], ['/ordenes', 'documentos'], ['/medico-legales', 'medico_legales'], ['/empresas', 'empresas'], ['/certificados', 'certificados'],
  ['/pacientes', 'pacientes'], ['/notas-evolucion', 'notas'], ['/item', 'items'], ['/inventario', 'inventario'], ['/ars', 'seguros'], ['/gestionar-usuarios', 'usuarios'], ['/contactos', 'contactos']];
const masOpciones = (page: Page) => page.locator('#main, main').getByRole('button', { name: /^Más (opciones|acciones|herramientas)/ }).filter({ visible: true }).first();

test('«Ver la papelera» abre la pestaña de cada módulo, en la computadora y en el celular', async ({ page }) => {
  test.setTimeout(180_000);
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await entrar(page);
  for (const [i, [ruta, tab]] of MODULOS.entries()) {
    await page.setViewportSize(i % 2 ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await page.goto(ruta);
    await masOpciones(page).click();
    await page.getByRole('menuitem', { name: 'Ver la papelera' }).click();
    await expect(page, ruta).toHaveURL(new RegExp(`/papelera\\?tab=${tab}$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Papelera' })).toBeVisible();
  }
  // El zafacón de la Agenda ya no abre su propia lista
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/agenda');
  await page.getByRole('button', { name: 'Ver las citas en la papelera' }).click();
  await expect(page).toHaveURL(/\/papelera\?tab=agenda$/);
  expect(errores).toEqual([]);
});

test('en la pantalla: «Deshacer» devuelve el contacto, y una cita con la hora tomada pregunta por el sobrecupo', async ({ page }) => {
  const contacto = inserta("INSERT INTO finanzas.contactos (nombre) VALUES ('PAPM Pantalla')");
  await entrar(page);
  await page.goto('/contactos?q=PAPM');
  await page.getByRole('listitem').or(page.getByRole('row')).filter({ hasText: 'PAPM Pantalla' }).getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Enviar a la papelera' }).click();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(() => vivo('finanzas.contactos', contacto)).toBe(true);

  const cuando = "date_trunc('day', now()) + interval '400 days 10 hours'";
  const cita = inserta(`INSERT INTO agenda.citas (nombre, estudio, fecha, estado) VALUES ('PAPM hora 1', 'PAPM', ${cuando}, 'pendiente')`);
  await page.goto(`/agenda?cita=${cita}`);
  await page.getByRole('button', { name: /Cambiar estado/ }).click();
  await page.getByRole('menuitem', { name: 'Mandar a la papelera' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mandar a la papelera' }).click();
  await expect(page.getByRole('button', { name: 'Deshacer' })).toBeVisible();
  inserta(`INSERT INTO agenda.citas (nombre, estudio, fecha, estado) VALUES ('PAPM hora 2', 'PAPM', ${cuando}, 'pendiente')`);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  const aviso = page.getByRole('alertdialog');
  await expect(aviso).toContainText('¿Devolverla como sobrecupo?');
  expect(vivo('agenda.citas', cita)).toBe(false);
  await aviso.getByRole('button', { name: 'Devolver como sobrecupo' }).click();
  await expect.poll(() => vivo('agenda.citas', cita)).toBe(true);
});
