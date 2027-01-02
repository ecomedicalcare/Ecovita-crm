/** Migración 194: 7 días de aviso; después, los administradores activan los dos pasos al entrar y los demás solo para abrir un
 *  módulo delicado. Datos ficticios. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, request as red, test, type APIRequestContext, type Page } from '@playwright/test';
import { CLAVE, entrar, sesion, totp, type Sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const USUARIO = 'e2e-admin';
const exigir = (s: Sesion, a: string) => s.enviar('configuracion/guardar_seccion', { tab: 'seguridad', ajustes: { seg_2fa_obligatorio: a } });
let jefe: Sesion, contexto: APIRequestContext;

const vence = (d: number, quien = USUARIO) => sql(`UPDATE seguridad.usuarios SET dosfa_plazo = now() + interval '${d} days' WHERE usuario = '${quien}'`);
const CONTADOR = 'e2e-contador';

test.beforeAll(async ({ baseURL }) => {
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
    SELECT '${USUARIO}', '${USUARIO}@ejemplo.test', 'Administración de Prueba', 'admin', password_hash, now() FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING`);
  sql(`UPDATE seguridad.usuarios SET activo = true, dosfa_activo = false, dosfa_secreto = NULL, dosfa_respaldo = NULL, dosfa_ultimo_paso = NULL WHERE usuario = '${USUARIO}'`);
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
    SELECT '${CONTADOR}', '${CONTADOR}@ejemplo.test', 'Contaduría de Prueba', 'contador', password_hash, now() FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING;
    UPDATE seguridad.usuarios SET activo = true, dosfa_activo = false, dosfa_secreto = NULL, dosfa_respaldo = NULL, dosfa_ultimo_paso = NULL WHERE usuario = '${CONTADOR}';
    INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, p FROM seguridad.usuarios, unnest(ARRAY['puede_ver_contabilidad', 'puede_ver_pacientes']) p WHERE usuario = '${CONTADOR}' ON CONFLICT DO NOTHING`);
  contexto = await red.newContext({ baseURL });
  jefe = await sesion(contexto); // su sesión es de antes de exigirlos: con ella se vuelven a apagar al final
  await exigir(jefe, 'administradores');
});
test.afterAll(async () => {
  await exigir(jefe, 'ninguno');
  await contexto.dispose();
  sql(`UPDATE seguridad.usuarios SET activo = false WHERE usuario IN ('${USUARIO}', '${CONTADOR}')`);
});

/** Recorre el asistente hasta los códigos de respaldo y devuelve el secreto. */
async function activar(page: Page, abierto = false) {
  if (!abierto) await page.getByRole('button', { name: 'Activar verificación en dos pasos' }).click();
  await page.getByText('No puedo escanear').click();
  const secreto = (await page.locator('details code').innerText()).replace(/\s/g, '');
  await page.getByRole('button', { name: 'Ya lo escaneé' }).click();
  await page.getByLabel('Código de 6 dígitos').fill(totp(secreto));
  await page.getByRole('button', { name: 'Confirmar y activar' }).click();
  await expect(page.getByRole('button', { name: 'Ya los guardé' })).toBeVisible();
  return secreto;
}

/** Las ventanas de la primera vez (términos, privacidad, Eco) no son de esta prueba. */
test.beforeEach(async ({ page }) => {
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
});

test('la migración sube el mínimo a los administradores y no baja lo que ya era más estricto', () => {
  const m = readFileSync('sql/pg/194-dos-pasos-administradores.sql', 'utf8');
  const con = (v: string) => sql(`BEGIN; UPDATE sistema.configuracion SET valor = '${v}' WHERE clave = 'seg_2fa_obligatorio'; ${m.slice(0, m.indexOf('ALTER TABLE'))} SELECT valor FROM sistema.configuracion WHERE clave = 'seg_2fa_obligatorio'; ROLLBACK;`);
  expect(['', 'ninguno', 'superadmin', 'administradores', 'todos'].map(con)).toEqual(['administradores', 'administradores', 'administradores', 'administradores', 'todos']);
});

test('durante los 7 días se entra igual, con el aviso de cuántos quedan', async ({ page, request }) => {
  vence(6.5);
  const admin = await sesion(request, USUARIO);
  expect((await request.get('/api/marco', { headers: admin.headers })).status()).toBe(200);
  await entrar(page, USUARIO);
  await expect(page.getByText('Te quedan 7 días para activar la verificación en dos pasos')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.getByText('Te quedan 7 días')).toHaveCount(0);
});

test('vencido, a los demás solo se les pide para un módulo delicado; en un equipo de confianza, el código', async ({ page, request }) => {
  vence(-1, CONTADOR);
  const c = await sesion(request, CONTADOR);
  const r = await request.get('/api/contabilidad/resumen', { headers: c.headers });
  expect([r.status(), (await r.json()).codigo]).toEqual([403, 'activar_dos_pasos']);
  expect((await request.get('/api/perfil', { headers: c.headers })).status()).toBe(200);

  const pedidas: string[] = [];
  page.on('request', (x) => { if (x.url().includes('/api/contabilidad/')) pedidas.push(x.url()); });
  await entrar(page, CONTADOR);
  await page.goto('/contabilidad');
  await expect(page.getByRole('heading', { name: 'Contabilidad pide la verificación en dos pasos' })).toBeVisible({ timeout: 20_000 });
  expect(pedidas).toEqual([]); // la puerta va antes que los datos
  await page.goto('/pacientes');
  await expect(page.locator('[data-puerta]')).toHaveCount(0);

  await page.goto('/contabilidad');
  await page.getByRole('button', { name: 'Activar ahora' }).click();
  const secreto = await activar(page, true);
  await page.getByRole('button', { name: 'Ya los guardé' }).click();
  await expect(page).toHaveURL(/\/contabilidad/, { timeout: 20_000 });
  await expect(page.locator('[data-puerta]')).toHaveCount(0);

  // Entró por un equipo de confianza: la sesión existe, pero sin segundo paso
  sql(`DELETE FROM seguridad.sesion_dos_pasos WHERE usuario_id = (SELECT id FROM seguridad.usuarios WHERE usuario = '${CONTADOR}'); UPDATE seguridad.usuarios SET dosfa_ultimo_paso = NULL WHERE usuario = '${CONTADOR}'`);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Confirma que eres tú para abrir Contabilidad' })).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('Código de tu app o uno de respaldo').fill('000000');
  await page.getByRole('button', { name: 'Abrir Contabilidad' }).click();
  await expect(page.getByText(/Código incorrecto/).first()).toBeVisible();
  await page.getByLabel('Código de tu app o uno de respaldo').fill(totp(secreto));
  await page.getByRole('button', { name: 'Abrir Contabilidad' }).click();
  await expect(page.locator('[data-puerta]')).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(() => pedidas.length).toBeGreaterThan(0);
});

test('vencido el plazo, la API no responde a un administrador, y a quien no lo es sí', async ({ request }) => {
  vence(-1);
  const admin = await sesion(request, USUARIO), medico = await sesion(request, 'e2e-medico');
  const r = await request.get('/api/tareas/listar', { headers: admin.headers });
  expect(r.status()).toBe(403);
  expect((await r.json()).codigo ?? '').toContain('paso_pendiente');
  expect((await request.get('/api/perfil', { headers: medico.headers })).status()).toBe(200);
});

test('al entrar los activa, guarda sus códigos, sigue, y la próxima vez se le pide el código', async ({ page, request }) => {
  const conClave = async () => {
    await page.goto('/login');
    await page.locator('#auUser').fill(USUARIO);
    await page.locator('#auPass').fill(CLAVE);
    await page.locator('#auPass').press('Enter');
  };
  await conClave();
  await expect(page.getByText('Configura la verificación en dos pasos para continuar.')).toBeVisible({ timeout: 20_000 });
  await page.goto('/pacientes'); // no hay cómo saltárselo
  await expect(page).toHaveURL(/\/perfil\?configurar_2fa=1/);
  await activar(page);
  // Los códigos de respaldo se enseñan una sola vez: la pantalla no se va hasta «Ya los guardé»
  const respaldo = page.locator('code').filter({ hasText: /^[0-9A-F]{4}-[0-9A-F]{4}$/ });
  await expect(respaldo).toHaveCount(10);
  await page.waitForTimeout(1500);
  await expect(respaldo).toHaveCount(10);
  const uno = await respaldo.first().innerText();
  await page.getByRole('button', { name: 'Ya los guardé' }).click();
  await page.locator('button[data-empresa]').click({ timeout: 20_000 });
  await expect(page).not.toHaveURL(/\/(empresa|perfil)/, { timeout: 20_000 });

  await page.context().clearCookies();
  await conClave();
  await expect(page).toHaveURL(/\/verificar-2fa/, { timeout: 20_000 });
  // Sin el teléfono, un código de respaldo también deja entrar, una sola vez
  const conRespaldo = async () => {
    const { pendiente } = await (await request.post('/api/auth/login', { data: { usuario: USUARIO, password: CLAVE } })).json();
    return (await (await request.post('/api/auth/2fa', { data: { pendiente, codigo: uno, confiar: false } })).json()).ok;
  };
  expect(await conRespaldo()).toBe(true);
  expect(await conRespaldo()).toBe(false);
});
