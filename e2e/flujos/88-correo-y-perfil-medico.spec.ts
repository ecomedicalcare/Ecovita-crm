/** N4-12 y N2-06: el correo nuevo vale al abrir su enlace, y el perfil de médico propio espera a que otra persona lo active. Datos ficticios. */
import { execFileSync } from 'node:child_process';
import { createHash, createHmac, hkdfSync } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { CLAVE, sesion } from './api';

const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const USUARIO = 'e2e-cuenta', VIEJO = 'e2e-cuenta@ejemplo.test', NUEVO = 'e2e-cuenta-nuevo@ejemplo.test';
let uid = 0;
test.beforeAll(() => {
  sql(`INSERT INTO seguridad.usuarios (usuario, email, nombre, rol, password_hash, password_cambiado_en)
    SELECT '${USUARIO}', '${VIEJO}', 'Cuenta de Prueba', 'editor', password_hash, now() FROM seguridad.usuarios WHERE usuario = 'e2e' ON CONFLICT DO NOTHING`);
  uid = Number(sql(`SELECT id FROM seguridad.usuarios WHERE usuario = '${USUARIO}'`));
});
test.afterAll(() => {
  sql(`UPDATE clinico.medicos SET deleted_at = now(), activo = false WHERE usuario_id = ${uid} AND deleted_at IS NULL`);
  sql(`UPDATE seguridad.usuarios SET activo = false, email = '${VIEJO}' WHERE id = ${uid}`);
});

/** El enlace que llevaría el correo (las pruebas no tienen servidor de correo), firmado con la clave ficticia de playwright.config. */
function enlace() {
  const hash = sql(`SELECT password_hash FROM seguridad.usuarios WHERE id = ${uid}`);
  const b = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url'), ya = Math.floor(Date.now() / 1000);
  const cuerpo = `${b({ alg: 'HS256' })}.${b({ nuevo: NUEVO, h: createHash('sha256').update(`${VIEJO}\n${hash}`).digest('base64url'), sub: String(uid), aud: 'ecognia-cambio-correo', iat: ya, exp: ya + 600 })}`;
  const clave = Buffer.from(hkdfSync('sha256', 'e2e-acceso-ficticio-solo-para-pruebas-0123456789', 'ecognia', 'cambio-correo', 32));
  return `/verificar-correo?t=${cuerpo}.${createHmac('sha256', clave).update(cuerpo).digest('base64url')}`;
}
const correo = () => sql(`SELECT email FROM seguridad.usuarios WHERE id = ${uid}`);

test('el correo nuevo no vale hasta abrir su enlace, y el enlace sirve una vez', async ({ page, request }) => {
  const s = await sesion(request, USUARIO);
  const r = await (await request.put('/api/perfil', { headers: s.headers, data: { nombre: 'Cuenta de Prueba', email: NUEVO, telefono: '8095550100', passwordActual: CLAVE } })).json();
  expect(r.error).toContain('tu correo no cambió'); // sin servidor de correo no sale el enlace
  expect(correo()).toBe(VIEJO);
  const url = enlace();
  await page.goto(url);
  await expect(page.getByText(NUEVO)).toBeVisible();
  expect(correo()).toBe(VIEJO);
  await page.getByRole('button', { name: 'Confirmar mi correo' }).click();
  await expect(page.getByText('Correo confirmado. Desde ahora')).toBeVisible();
  expect(correo()).toBe(NUEVO);
  await page.goto(url);
  await expect(page.getByText('Enlace no válido')).toBeVisible();
});

test('el perfil de médico propio nace inactivo y lo activa otra persona', async ({ request }) => {
  const yo = await sesion(request, USUARIO), admin = await sesion(request);
  const r = await yo.enviar('medicos', { nombre: 'Cuenta', apellido: 'Ficticia', sexo: 'F' });
  expect(r.success, JSON.stringify(r)).toBe(true);
  const activo = () => sql(`SELECT activo FROM clinico.medicos WHERE id = ${r.id}`);
  const permiso = () => sql(`SELECT count(*) FROM seguridad.usuario_permisos WHERE usuario_id = ${uid} AND permiso = 'puede_ver_mis_honorarios'`);
  expect([activo(), permiso()]).toEqual(['f', '0']);
  expect((await request.post(`/api/medicos/${r.id}/activo`, { headers: yo.headers, data: {} })).status()).toBe(403);
  expect((await admin.enviar(`medicos/${r.id}/activo`)).activo).toBe(true);
  expect([activo(), permiso()]).toEqual(['t', '1']);
});
