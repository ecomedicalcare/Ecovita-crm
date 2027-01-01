/**
 * id-4 (docs/plan-identidad-ecognia.md §6): inventario de las funciones de las pantallas de acceso. Se fija ANTES de
 * cambiar su estilo, para comprobar después que nada se perdió. No crea datos ni bloquea al usuario de prueba.
 */
import { expect, test } from '@playwright/test';
import { CLAVE, USUARIO } from './api';

test.describe('acceso · inventario de funciones', () => {
  test('login: campos con autocompletar, ver contraseña, recordar, Google, legales y tema', async ({ page }) => {
    await page.goto('/login', { waitUntil: 'networkidle' });
    const usuario = page.locator('#auUser'), clave = page.locator('#auPass');
    await expect(usuario).toHaveAttribute('autocomplete', 'username');
    await expect(clave).toHaveAttribute('autocomplete', 'current-password');
    await clave.fill('algo');
    await page.getByRole('button', { name: 'Mostrar contraseña' }).first().click();
    await expect(clave).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ocultar contraseña' }).first().click();
    await expect(clave).toHaveAttribute('type', 'password');
    await expect(page.locator('#auRecordar')).toBeVisible();
    await expect(page.locator('a[data-google]')).toHaveAttribute('href', '/api/auth/google'); // con claves (ficticias en e2e)
    for (const h of ['terminos', 'privacidad', 'cookies']) await expect(page.locator(`a[href="/privacidad#${h}"]`)).toBeVisible();
    const antes = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.locator('#auTheme').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).not.toBe(antes);
  });

  test('login: la tecla Enter envía y el error se anuncia', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#auUser').fill(USUARIO);
    await page.locator('#auPass').fill(`${CLAVE}-mala`);
    await page.locator('#auPass').press('Enter');
    await expect(page.locator('#auAlert')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('solicitar acceso: formulario con medidor de fuerza y campo trampa oculto', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('radio', { name: /Solicitar acceso/ }).click();
    const form = page.locator('#auRegistro');
    await expect(form).toBeVisible();
    for (const id of ['#auRegNombre', '#auRegEmail', '#auRegUser', '#auRegPass', '#auRegPass2']) await expect(page.locator(id)).toBeVisible();
    await expect(page.locator('#auRegPass')).toHaveAttribute('autocomplete', 'new-password');
    await expect(form.locator('input[name="sitio_web"]')).not.toBeInViewport();
    const medidor = page.locator('#auRegMedidor');
    const vacio = await medidor.getAttribute('data-n');
    await page.locator('#auRegPass').fill('Una-Clave-Larga-2026!');
    await expect.poll(() => medidor.getAttribute('data-n')).not.toBe(vacio);
    await page.getByRole('radio', { name: /Iniciar sesión/ }).click();
    await expect(page.locator('#auLogin')).toBeVisible();
  });

  test('recuperar contraseña: se llega desde el login y pide usuario o correo', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: /Olvidaste tu contraseña/ }).click();
    await expect(page).toHaveURL(/\/recuperar-contrasena/);
    await expect(page.locator('#auRecUser')).toHaveAttribute('autocomplete', 'username');
  });

  for (const ruta of ['/restablecer-contrasena', '/verificar-correo', '/verificar-2fa']) {
    test(`${ruta}: abre sin romperse aunque falte el enlace o la sesión`, async ({ page }) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      await page.goto(ruta);
      await expect(page.locator('#auShell, #auLogin').first()).toBeVisible();
      expect(errores).toEqual([]);
    });
  }

  // 1-ene-2027: el foco automático llegaba 0,3 s tarde y se llevaba a «Usuario» a quien ya escribía la contraseña
  test('/login: el foco automático no interrumpe a quien ya está escribiendo', async ({ page }) => {
    // Un equipo lento: lo que iba a los 300 ms llega a los 1,5 s, cuando la persona ya está en la contraseña
    await page.addInitScript(() => { const st = window.setTimeout; window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => st(f, ms === 300 ? 1500 : ms, ...a)) as typeof window.setTimeout; });
    await page.goto('/login');
    await page.locator('#auPass').focus();
    await page.waitForTimeout(2000);
    await expect(page.locator('#auPass')).toBeFocused();
    await page.reload();
    await expect(page.locator('#auUser')).toBeFocused();
  });

  test('empresa: tras entrar se elige la empresa por su inicial y se llega al CRM', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#auUser').fill(USUARIO);
    await page.locator('#auPass').fill(CLAVE);
    await page.locator('#auPass').press('Enter');
    const tarjeta = page.locator('button[data-empresa]').first();
    await expect(tarjeta).toBeVisible({ timeout: 20_000 });
    await expect(tarjeta.locator('[data-inicial]')).toHaveText(/^\S$/);
    await tarjeta.click();
    await expect(page).not.toHaveURL(/\/(empresa|login)/, { timeout: 20_000 });
  });
});
