/**
 * pon-5 · El enlace propio de la tablet de ponche: se crea en Nómina › Ponche, abre el kiosco de su sede sin iniciar
 * sesión, se marca con PIN y foto, y al quitarlo la tablet deja de servir. También que el sitio deje leer la ubicación
 * (sin ella no se poncha desde el teléfono). Personas FICTICIAS; la llave nunca queda en la barra de direcciones.
 */
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { entrar } from './api';

const env = { ...process.env, PGPASSWORD: process.env.PGPASSWORD ?? 'eco' };
const psql = (sql: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', sql], { env, encoding: 'utf8' }).trim();
// Las marcas no se borran: cada corrida usa una persona nueva
const N = Date.now().toString().slice(-9), PIN = '482915', NOMBRE = `Tableta Ficticia ${N}`;
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test.use({ actionTimeout: 15_000 });

test.beforeAll(() => {
  psql('UPDATE nomina.tabletas_ponche SET deleted_at = now() WHERE deleted_at IS NULL');
  psql(`INSERT INTO nomina.empleados (codigo, documento, ingreso, nombres, apellidos, pin_hash)
    VALUES ('E2E-${N}', '00${N}', date '2026-01-05', 'Tableta', 'Ficticia ${N}', '${bcrypt.hashSync(PIN, 10)}')`);
});

test('el sitio deja leer la ubicación para ponchar desde el teléfono', async ({ request }) => {
  const r = await request.get('/api/health');
  expect(r.headers()['permissions-policy']).toContain('geolocation=(self)');
});

test('crear el enlace, marcar en la tablet sin sesión y quitarlo', async ({ page, browser }) => {
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);
  await page.goto('/nomina?pestana=ponche');
  await page.getByRole('button', { name: 'Enlace para la tableta' }).click();
  await page.getByRole('button', { name: 'Crear enlace' }).click();
  const url = await page.getByLabel('Enlace', { exact: true }).inputValue();
  expect(url).toContain('/tableta-ponche#k=');

  const tableta = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, locale: 'es-DO' });
  const t = await tableta.newPage();
  await t.goto(url);
  await t.getByRole('button', { name: NOMBRE }).click();
  expect(t.url()).not.toContain('k=');
  for (const n of PIN) await t.getByRole('button', { name: n, exact: true }).click();
  await expect(t.getByRole('heading', { name: `Hola, ${NOMBRE}` })).toBeVisible();
  await t.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: FOTO });
  await t.getByRole('button', { name: 'Marcar entrada' }).click();
  await expect(t.getByText(`${NOMBRE}: entrada marcada`)).toBeVisible();
  expect(psql(`SELECT m.origen, m.usuario_id IS NULL, m.sucursal_id IS NOT NULL, m.foto IS NOT NULL FROM nomina.marcas m JOIN nomina.empleados e ON e.id = m.empleado_id
    WHERE e.codigo = 'E2E-${N}' ORDER BY m.id DESC LIMIT 1`)).toBe('kiosco|t|t|t');
  // La llave quedó guardada: vuelve a abrir sin el enlace
  await t.goto('/tableta-ponche');
  await expect(t.getByRole('button', { name: NOMBRE })).toBeVisible();

  await page.getByRole('button', { name: 'Quitar enlace' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Quitar enlace' }).click();
  await expect(page.getByText('todavía no tiene enlace')).toBeVisible();
  await t.reload();
  await expect(t.getByText('Este enlace ya no sirve')).toBeVisible();
  await expect(t.getByRole('button', { name: NOMBRE })).toHaveCount(0);
  // El enlace nuevo entra aunque se pegue en la misma pestaña
  await page.getByRole('button', { name: 'Crear enlace' }).click();
  const nuevo = await page.getByRole('textbox', { name: 'Enlace' }).inputValue();
  await t.goto(nuevo);
  await expect(t.getByRole('button', { name: NOMBRE })).toBeVisible();
  expect(t.url()).not.toContain('k=');

  // PIN errados a la vez: nunca se comparan más de cinco y la persona queda bloqueada
  const llave = new URL(nuevo).hash.slice(3), id = Number(psql(`SELECT id FROM nomina.empleados WHERE codigo = 'E2E-${N}'`));
  const r = await Promise.all(Array.from({ length: 12 }, () => t.request.post('/api/ponche-tableta/estado', { headers: { 'x-tableta-llave': llave }, data: { empleado_id: id, pin: '000000' } })));
  const n = (c: number) => r.filter((x) => x.status() === c).length;
  expect([n(403), n(429)]).toEqual([5, 7]);
  await tableta.close();
});
