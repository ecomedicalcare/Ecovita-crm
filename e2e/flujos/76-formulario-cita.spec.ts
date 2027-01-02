/**
 * Formulario de la cita (Carlos, 30-dic-2026): la cédula y el teléfono llevan sus guiones al escribir, el sexo
 * se sugiere por el nombre y la nacionalidad lo sigue. El zafacón va en 93-papelera-modulos.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

test('nueva cita: guiones solos, sexo por el nombre y nacionalidad según el sexo', async ({ page }) => {
  await entrar(page);
  await page.goto('/agenda');
  await page.getByRole('button', { name: 'Nueva cita', exact: true }).click();
  const modal = page.getByRole('dialog').filter({ has: page.getByRole('textbox', { name: /^Nombre/ }) }).first();
  await modal.getByRole('textbox', { name: /^Nombre/ }).fill('María José');
  await modal.getByRole('textbox', { name: /^Apellido/ }).click();
  await expect(modal.getByText('Según el nombre: revísalo')).toBeVisible();
  await expect(modal.getByRole('combobox', { name: 'Sexo' })).toContainText('Femenino');
  await modal.getByRole('textbox', { name: /^Teléfono/ }).pressSequentially('8095550000');
  await expect(modal.getByRole('textbox', { name: /^Teléfono/ })).toHaveValue('809-555-0000');
  const doc = modal.getByLabel('Cédula o pasaporte');
  await doc.pressSequentially('00112345678');
  await expect(doc).toHaveValue('001-1234567-8');
  await doc.blur();
  await expect(modal.getByLabel('Nacionalidad')).toHaveValue('Dominicana');
  // Otro sexo: la nacionalidad cambia con él y la sugerencia deja de marcarse
  await modal.getByRole('combobox', { name: 'Sexo' }).click();
  await page.getByRole('option', { name: 'Masculino' }).click();
  await expect(modal.getByLabel('Nacionalidad')).toHaveValue('Dominicano');
  await expect(modal.getByText('Según el nombre: revísalo')).toHaveCount(0);
  await modal.screenshot({ path: 'test-results/e2e/formulario-cita.png' });
  // Un pasaporte de solo números no se queda con los guiones
  await doc.fill('');
  await doc.pressSequentially('123456789');
  await doc.blur();
  await expect(doc).toHaveValue('123456789');
});
