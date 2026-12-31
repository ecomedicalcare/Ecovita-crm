/**
 * Flujo 74 · map-1 (Carlos, 30-dic-2026): el menú lateral se abre en el celular y la vista aplicaciones se elige por usuario.
 * Con «Menú lateral», la última pestaña de abajo es «Menú» y abre el menú; «Vista aplicaciones» cambia la forma de navegar
 * (pestaña «Apps» y, en la computadora, sin barra lateral) y «Volver a la barra lateral» la deshace. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar } from './api';

test('menú lateral en el celular y vista aplicaciones de ida y vuelta', async ({ page }) => {
  test.setTimeout(60_000);
  for (const n of ['Acepto los términos', 'Cerrar el aviso']) { const b = page.getByRole('button', { name: n }); await page.addLocatorHandler(b, () => b.click()); }
  await page.setViewportSize({ width: 390, height: 844 });
  await entrar(page);
  const abajo = page.getByRole('navigation', { name: 'Navegación inferior' });
  const menu = page.locator('#crmSidebar');
  try {
    // Menú lateral (lo de fábrica): «Menú» abre el cajón
    await abajo.getByRole('button', { name: 'Menú', exact: true }).click();
    await expect(menu).toHaveClass(/\bopen\b/);
    // map-final: el foco entra al cajón y el cajón nunca pasa de la pantalla (deja capa para cerrarlo)
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('#crmSidebar'))).toBe(true);
    expect((await menu.boundingBox())!.width).toBeLessThanOrEqual(390 - 48);
    // «Vista aplicaciones» desde el cajón: va a /apps y la pestaña pasa a ser «Apps»
    await menu.getByRole('link', { name: 'Vista aplicaciones' }).click();
    await expect(page).toHaveURL(/\/apps$/);
    await expect(abajo.getByRole('link', { name: 'Apps' })).toBeVisible();
    // /apps ofrece volver a la vista normal (Carlos, 30-dic-2026)
    await expect(page.getByText('¿Quieres volver al menú lateral?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Volver a la vista normal' })).toBeVisible();
    // Con la vista aplicaciones también se abre el menú, desde Apps
    await page.getByRole('button', { name: 'Abrir el menú lateral' }).click();
    await expect(menu).toHaveClass(/\bopen\b/);
    await page.keyboard.press('Escape');
    // En la computadora no hay barra lateral; el encabezado la devuelve
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Volver a la barra lateral' }).click();
    await expect(menu).toBeVisible();
    // «?» abre la lista de atajos (se carga al pedirla) y Esc la cierra
    await page.locator('main').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'Atajos de teclado' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Atajos de teclado' })).toBeHidden();
  } finally {
    // El usuario ficticio es compartido: queda con el menú lateral
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('crm:cambiar-preferencia', { detail: { k: 'navegacion', v: 'lateral' } })));
    await page.waitForTimeout(800);
  }
});
