/**
 * acc-1 (docs/plan-acceso.md): llaves de acceso (passkeys) con un autenticador virtual de Chromium. Agrega una llave
 * desde Mi perfil › Seguridad (pide la contraseña), entra con ella desde el login sin escribir nada y la quita al
 * final, así el usuario de prueba queda como estaba.
 */
import { expect, test, type Page } from '@playwright/test';
import { CLAVE, entrar } from './api';

async function autenticadorVirtual(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
}

test('llave de acceso: agregar en Mi perfil, entrar con ella y quitarla', async ({ page, context }) => {
  await autenticadorVirtual(page);
  await entrar(page);
  // Base recién creada: la aceptación de los términos puede aparecer encima en cualquier momento
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto('/perfil?tab=seguridad');
  const tarjeta = page.locator('[data-llaves]');
  await expect(tarjeta).toBeVisible();
  const antes = await tarjeta.locator('li').count();

  await tarjeta.getByRole('button', { name: 'Agregar llave de acceso' }).click();
  await page.getByLabel('Tu contraseña actual').fill(CLAVE);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Llave de acceso agregada.')).toBeVisible({ timeout: 15_000 });
  await expect(tarjeta.locator('li')).toHaveCount(antes + 1);

  // Fuera de la sesión: se entra con la llave, sin usuario ni contraseña
  await context.clearCookies();
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/login');
  await page.locator('[data-llave]').click();
  await page.locator('button[data-empresa]').click({ timeout: 20_000 }); // al entrar se elige la empresa
  await expect(page).not.toHaveURL(/\/(login|empresa)/, { timeout: 20_000 });

  await page.goto('/perfil?tab=seguridad');
  await expect(tarjeta.locator('li')).toHaveCount(antes + 1);
  await expect(tarjeta.getByText(/usada/)).toBeVisible();
  await tarjeta.getByRole('button', { name: /^Quitar / }).last().click();
  await page.getByRole('button', { name: 'Quitar', exact: true }).click();
  await expect(tarjeta.locator('li')).toHaveCount(antes);
});
