/** Migración 193: los administradores activan los dos pasos al entrar y no siguen sin guardar sus códigos. Datos ficticios. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, request as red, test, type APIRequestContext } from '@playwright/test';
import { CLAVE, sesion, totp, type Sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const USUARIO = 'e2e-admin';
const exigir = (s: Sesion, a: string) => s.enviar('configuracion/guardar_seccion', { tab: 'seguridad', ajustes: { seg_2fa_obligatorio: a } });
let jefe: Sesion, contexto: APIRequestContext;

test.beforeAll(async ({ baseURL }) => {
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
    SELECT '${USUARIO}', '${USUARIO}@ejemplo.test', 'Administración de Prueba', 'admin', password_hash, now() FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING`);
  sql(`UPDATE seguridad.usuarios SET activo = true, dosfa_activo = false, dosfa_secreto = NULL, dosfa_respaldo = NULL, dosfa_ultimo_paso = NULL WHERE usuario = '${USUARIO}'`);
  contexto = await red.newContext({ baseURL });
  jefe = await sesion(contexto); // su sesión es de antes de exigirlos: con ella se vuelven a apagar al final
  await exigir(jefe, 'administradores');
});
test.afterAll(async () => {
  await exigir(jefe, 'ninguno');
  await contexto.dispose();
  sql(`UPDATE seguridad.usuarios SET activo = false WHERE usuario = '${USUARIO}'`);
});

test('la migración sube el mínimo a los administradores y no baja lo que ya era más estricto', () => {
  const m = readFileSync('sql/pg/193-dos-pasos-administradores.sql', 'utf8');
  const con = (v: string) => sql(`BEGIN; UPDATE sistema.configuracion SET valor = '${v}' WHERE clave = 'seg_2fa_obligatorio'; ${m} SELECT valor FROM sistema.configuracion WHERE clave = 'seg_2fa_obligatorio'; ROLLBACK;`);
  expect(['', 'ninguno', 'superadmin', 'administradores', 'todos'].map(con)).toEqual(['administradores', 'administradores', 'administradores', 'administradores', 'todos']);
});

test('sin los dos pasos la API no responde a un administrador, y a quien no lo es sí', async ({ request }) => {
  const admin = await sesion(request, USUARIO), medico = await sesion(request, 'e2e-medico');
  const r = await request.get('/api/tareas/listar', { headers: admin.headers });
  expect(r.status()).toBe(403);
  expect((await r.json()).codigo ?? '').toContain('paso_pendiente');
  expect((await request.get('/api/perfil', { headers: medico.headers })).status()).toBe(200);
});

test('al entrar los activa, guarda sus códigos, sigue, y la próxima vez se le pide el código', async ({ page, request }) => {
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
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
  await page.getByRole('button', { name: 'Activar verificación en dos pasos' }).click();
  await page.getByText('No puedo escanear').click();
  const secreto = (await page.locator('details code').innerText()).replace(/\s/g, '');
  await page.getByRole('button', { name: 'Ya lo escaneé' }).click();
  await page.getByLabel('Código de 6 dígitos').fill(totp(secreto));
  await page.getByRole('button', { name: 'Confirmar y activar' }).click();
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
