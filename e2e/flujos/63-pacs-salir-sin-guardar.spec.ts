/**
 * Parte B · PACS M3 (26-dic-2026): el nuevo estudio pregunta antes de salir si hay datos escritos, y sin cambios sale
 * directo. Datos ficticios; no crea nada.
 */
import { expect, test } from '@playwright/test';
import { entrar } from './api';

test('pacs: salir del nuevo estudio con datos escritos pregunta antes', async ({ page }) => {
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await entrar(page);

  // Sin cambios, Cancelar vuelve a la lista sin preguntar
  await page.goto('/pacs/nuevo');
  await page.getByRole('link', { name: 'Cancelar' }).first().click();
  await expect(page).toHaveURL(/\/pacs$/);

  // Con la región escrita, pregunta; «Seguir editando» conserva lo escrito y «Descartar» sale
  await page.goto('/pacs/nuevo');
  await page.getByLabel('Región anatómica').fill('abdomen superior (prueba)');
  await page.getByRole('link', { name: 'Cancelar' }).first().click();
  await expect(page.getByText('¿Descartar los cambios?')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page).toHaveURL(/\/pacs\/nuevo/);
  await expect(page.getByLabel('Región anatómica')).toHaveValue('abdomen superior (prueba)');
  await page.getByRole('link', { name: 'Cancelar' }).first().click();
  await page.getByRole('button', { name: 'Descartar' }).click();
  await expect(page).toHaveURL(/\/pacs$/);
});
