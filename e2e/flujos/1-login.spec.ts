/** Flujo 1 · Login: la contraseña mala no entra y dice por qué; la buena entra a Ecognia. */
import { expect, test } from '@playwright/test';
import { CLAVE, USUARIO, entrar } from './api';

test('la contraseña incorrecta no entra y avisa', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#auUser').fill(USUARIO);
  await page.locator('#auPass').fill(`${CLAVE}-mala`);
  await page.locator('#auPass').press('Enter');
  await expect(page.getByText(/incorrect/i).first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('entra con usuario y contraseña y la sesión sigue al recargar', async ({ page }) => {
  await entrar(page);
  await page.reload();
  await expect(page).not.toHaveURL(/\/login/);
});

test('la API no responde sin sesión', async ({ request }) => {
  expect((await request.get('/api/ventas/caja')).status()).toBe(401);
});
