/**
 * pacs-d4 · Guía del puente (Carlos 23-dic-2026): se llega desde Configuración › PACS, cambia entre Windows y Mac (cada
 * una con sus comandos), un paso marcado «Listo» se recuerda al volver, el código se saca desde la propia guía y el
 * instalador se descarga (zip con instalar.ps1 e instalar.sh, sin .env). Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar } from './api';

test('pacs-d4: guía paso a paso del puente para Windows y Mac', async ({ page, request }) => {
  test.setTimeout(90_000);
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);
  await page.goto('/configuracion/servicios?s=pacs');
  await page.getByRole('link', { name: 'Guía paso a paso' }).click();
  await expect(page).toHaveURL(/\/pacs\/guia-puente/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Guía del puente');

  // Windows: comandos de PowerShell; Mac: los de Terminal
  await page.getByRole('radio', { name: 'Windows' }).click();
  await expect(page.getByText('powershell -ExecutionPolicy Bypass -File .\\instalar.ps1')).toBeVisible();
  await page.getByRole('radio', { name: 'Mac' }).click();
  await expect(page.getByText('bash instalar.sh')).toBeVisible();
  await expect(page.getByText(/Ajustes del Sistema › Batería/)).toBeVisible();

  // Un paso marcado se recuerda al volver a entrar
  const paso1 = page.getByRole('article', { name: /Antes de empezar/ });
  await paso1.getByRole('checkbox', { name: 'Listo' }).click();
  await expect(page.getByText(/1 de 9/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('article', { name: /Antes de empezar/ }).getByRole('checkbox', { name: 'Listo' })).toBeChecked();

  // El código se saca sin salir de la guía
  await page.getByRole('button', { name: 'Sacar el código ahora' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  // El instalador se descarga y no lleva .env
  const zip = await request.get('/descargas/puente-pacs.zip');
  expect(zip.ok()).toBe(true);
  const cuerpo = (await zip.body()).toString('latin1');
  expect(cuerpo).toContain('puente-pacs/instalar.ps1');
  expect(cuerpo).toContain('puente-pacs/instalar.sh');
  expect(cuerpo).not.toContain('puente-pacs/.env');
  if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/guia-puente.png`, fullPage: true });
});
