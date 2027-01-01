/**
 * pap-3 (Carlos, 1-ene-2027): la pantalla /papelera (pestañas, filtros, panel Ver, lote) y sus dos decisiones: una cita vuelve
 * como sobrecupo con su permiso, y lo desactivado vuelve desactivado. Datos FICTICIOS con la marca PAPV; al terminar se quitan.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const inserta = (q: string) => Number(sql(`WITH z AS (${q} RETURNING id) SELECT id FROM z`));
const SIN = 'papv-sin-sobrecupo', CUENTA = 'papv-cuenta';
const LIMPIAR = `DELETE FROM agenda.historial_citas WHERE cita_id IN (SELECT id FROM agenda.citas WHERE nombre LIKE 'PAPV%');
DELETE FROM agenda.citas WHERE nombre LIKE 'PAPV%'; DELETE FROM finanzas.contactos WHERE nombre LIKE 'PAPV%';
DELETE FROM finanzas.items WHERE nombre LIKE 'PAPV%'; DELETE FROM clinico.pacientes WHERE nombre LIKE 'PAPV%';
DELETE FROM seguridad.usuarios WHERE usuario = '${CUENTA}';`;
/** Dos citas a la misma hora: la primera en la papelera, la segunda viva. */
const choqueDeHora = (marca: string, dia: string) => {
  const cita = (nombre: string, borrada: boolean) => inserta(`INSERT INTO agenda.citas (nombre, estudio, fecha, estado, deleted_at)
    VALUES ('${nombre}', '${nombre}', date_trunc('day', now()) + interval '${dia} days 15 hours', 'pendiente', ${borrada ? 'now()' : 'NULL'})`);
  const id = cita(`PAPV ${marca}`, true);
  cita(`PAPV ocupa ${marca}`, false);
  return id;
};
const viva = (tabla: string, id: number) => sql(`SELECT deleted_at IS NULL FROM ${tabla} WHERE id = ${id}`) === 't';

test.beforeAll(() => {
  sql(LIMPIAR);
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en) SELECT '${SIN}', '${SIN}@ejemplo.test', 'Sin sobrecupo', 'editor', password_hash, now()
    FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING;
    INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, p FROM seguridad.usuarios, unnest(ARRAY['puede_eliminar_citas', 'puede_restaurar_citas']) p WHERE usuario = '${SIN}' ON CONFLICT DO NOTHING;
    INSERT INTO sistema.eco_avisos (usuario_id, encendidos, bienvenida) SELECT id, false, now() FROM seguridad.usuarios WHERE usuario = '${SIN}' ON CONFLICT (usuario_id) DO NOTHING;
    INSERT INTO seguridad.aceptaciones_legales (usuario_id, documento, version, accion) SELECT (SELECT id FROM seguridad.usuarios WHERE usuario = '${SIN}'), a.documento, a.version, a.accion FROM seguridad.aceptaciones_legales a
      WHERE a.usuario_id = (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e') ON CONFLICT DO NOTHING`);
});
test.afterAll(() => sql(LIMPIAR));

test('una cita vuelve a una hora ocupada solo como sobrecupo y solo con su permiso', async ({ request }) => {
  const s = await sesion(request), m = await sesion(request, SIN);
  const id = choqueDeHora('hora', '40'), elementos = [{ tipo: 'cita', id }];
  const pide = async (x: typeof s, data: unknown) => { const r = await request.post('/api/papelera/restaurar', { headers: x.headers, data }); return [r.status(), (await r.json()).codigo]; };
  expect((await m.leer(`papelera/detalle?tipo=cita&id=${id}`)).sobrecupo).toBe(false);
  expect(await pide(m, { elementos })).toEqual([409, 'choque']);
  expect(await pide(m, { elementos, sobrecupo: true })).toEqual([403, 'sin_permiso']);
  expect((await s.leer(`papelera/detalle?tipo=cita&id=${id}`)).sobrecupo).toBe(true);
  expect(await pide(s, { elementos })).toEqual([409, 'hora_ocupada']);
  expect(viva('agenda.citas', id)).toBe(false);
  expect((await s.enviar('papelera/restaurar', { elementos, sobrecupo: true })).restaurados).toEqual(elementos);
  expect(viva('agenda.citas', id)).toBe(true);
  expect(Number(sql(`SELECT count(*) FROM sistema.auditoria x WHERE x::text LIKE '%Cita #${id} restaurada como sobrecupo%'`))).toBeGreaterThan(0);
});

test('la cuenta y el ítem desactivados vuelven desactivados; los activos, activos', async ({ request }) => {
  const s = await sesion(request);
  const item = (estatus: string) => inserta(`INSERT INTO finanzas.items (codigo, nombre, estatus, activo) VALUES ('PAPV-${estatus}', 'PAPV ${estatus}', '${estatus}', ${estatus === 'activo'})`);
  const estado = (id: number) => sql(`SELECT estatus || ' ' || activo FROM finanzas.items WHERE id = ${id}`);
  const ids = [item('activo'), item('inactivo')];
  await s.enviar('items/eliminar', { ids, motivo: 'PAPV prueba' });
  expect(ids.map(estado)).toEqual(['eliminado false', 'eliminado false']);
  await s.enviar('papelera/restaurar', { elementos: ids.map((id) => ({ tipo: 'item', id })) });
  expect(ids.map(estado)).toEqual(['activo true', 'inactivo false']);
  const u = inserta(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, activo) VALUES ('${CUENTA}', '${CUENTA}@ejemplo.test', 'PAPV Cuenta', 'recepcion', false)`);
  for (const activo of ['false', 'true']) {
    sql(`UPDATE seguridad.usuarios SET activo = ${activo} WHERE id = ${u}`);
    await s.enviar(`usuarios/${u}/papelera`, { motivo: 'PAPV prueba' });
    // Dos clics a la vez: la segunda restauración no puede encenderla
    const dos = await Promise.all([1, 2].map(() => request.post('/api/papelera/restaurar', { headers: s.headers, data: { elementos: [{ tipo: 'usuario', id: u }] } })));
    expect(dos.some((r) => r.status() === 200)).toBe(true);
    expect(sql(`SELECT activo::text FROM seguridad.usuarios WHERE id = ${u} AND deleted_at IS NULL`)).toBe(activo);
  }
});

test('la pantalla: del menú a la pestaña, buscar, ver, restaurar uno y restaurar varios', async ({ page }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const contactos = ['Uno', 'Dos', 'Tres'].map((n) => inserta(`INSERT INTO finanzas.contactos (nombre, deleted_at, deleted_by, motivo_borrado) VALUES ('PAPV ${n}', now(), (SELECT id FROM seguridad.usuarios WHERE usuario = 'e2e'), 'PAPV repetido')`));
  const cita = choqueDeHora('pantalla', '41');
  await entrar(page);
  await page.goto('/papelera');
  await expect(page.getByRole('heading', { level: 1, name: 'Papelera' })).toBeVisible();
  await page.getByRole('tab', { name: /^Contactos/ }).click();
  await expect(page).toHaveURL(/tab=contactos/);
  await page.getByRole('searchbox', { name: 'Buscar en la papelera' }).fill('PAPV');
  await expect(page).toHaveURL(/q=PAPV/);
  const tabla = page.getByRole('table', { name: 'Papelera' });
  await expect(tabla.getByRole('button', { name: /^Ver PAPV/ })).toHaveCount(3);
  // Ver y restaurar desde el panel
  await tabla.getByRole('button', { name: 'Ver PAPV Uno' }).click();
  const panel = page.getByRole('dialog', { name: /PAPV Uno/ });
  await expect(panel.getByText('PAPV repetido')).toBeVisible();
  await expect(panel.getByText('Lo borraste tú hace menos de 24 horas.')).toBeVisible();
  await panel.getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(tabla.getByRole('button', { name: /^Ver PAPV/ })).toHaveCount(2);
  expect(viva('finanzas.contactos', contactos[0]!)).toBe(true);
  // «Todo»: un lote con dos contactos y una cita que choca por la hora
  await page.getByRole('tab', { name: /^Todo/ }).click();
  await expect(tabla.getByRole('button', { name: /^Ver PAPV/ })).toHaveCount(3);
  await page.getByRole('checkbox', { name: 'Elegir toda la página' }).check();
  await expect(page.getByRole('group', { name: 'Elementos elegidos' })).toContainText('3 elegidos');
  await page.getByRole('group', { name: 'Elementos elegidos' }).getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click();
  const fallo = page.getByRole('dialog', { name: /Un elemento no volvió/ });
  await expect(fallo).toContainText('Su hora ya la tiene otra cita');
  await fallo.getByRole('button', { name: 'Restaurar la cita como sobrecupo' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar como sobrecupo' }).click();
  await expect(page.getByText('Nada con ese filtro')).toBeVisible();
  expect(viva('agenda.citas', cita)).toBe(true);
  await page.getByRole('button', { name: 'Quitar filtros' }).click();
  await expect(page).not.toHaveURL(/q=/);
  expect(errores).toEqual([]);
});

test('quien solo borra citas ve su pestaña y «Todo», y nada más', async ({ page }) => {
  choqueDeHora('limitada', '42');
  inserta("INSERT INTO finanzas.contactos (nombre, deleted_at) VALUES ('PAPV Ajeno', now())");
  await entrar(page, SIN);
  await page.goto('/papelera?tab=contactos&q=PAPV');
  await expect(page.getByRole('tab')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Ver PAPV limitada' })).toBeVisible();
  await expect(page.getByText('PAPV Ajeno')).toHaveCount(0);
  await page.getByRole('button', { name: 'Restaurar PAPV limitada' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click();
  // El choque abre el panel, sin ofrecer el sobrecupo
  const panel = page.getByRole('dialog', { name: /PAPV limitada/ });
  await expect(panel).toContainText('No se puede restaurar todavía');
  await expect(panel.getByRole('button', { name: 'Restaurar', exact: true })).toBeDisabled();
});
