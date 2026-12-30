/**
 * Formulario de la cita y zafacón (Carlos, 30-dic-2026): la cédula y el teléfono llevan sus guiones al escribir, el sexo
 * se sugiere por el nombre y la nacionalidad lo sigue; el zafacón dice hasta cuándo se puede sacar cada cita borrada.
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

test('zafacón: dice el plazo y hasta qué día se puede sacar la cita', async ({ page, request }) => {
  const s = await sesion(request);
  const cita = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Paciente', apellido: 'Zafacón Prueba',
    telefono: '809-557-0101', fecha: hoy(), hora: '11:00', estudios: [{ estudio: 'Consulta general', costo: 1000 }], forzar: true });
  expect(cita.ok).toBe(true);
  await s.enviar('agenda/eliminar', { id: cita.id, motivo: 'Prueba del zafacón' });
  const z = await s.leer('agenda/papelera_hoy');
  expect(z.dias).toBe(30);
  expect(z.rows.find((r: { id: number }) => r.id === cita.id)?.hasta).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await entrar(page);
  await page.goto('/agenda');
  await page.getByRole('button', { name: /^Zafacón:/ }).click();
  const lista = page.getByRole('dialog', { name: 'Citas en el zafacón' });
  await expect(lista.getByText('Se pueden sacar durante 30 días; después quedan archivadas.')).toBeVisible();
  await expect(lista.getByRole('listitem').filter({ hasText: 'Zafacón Prueba' }).getByText(/Se puede sacar hasta el/)).toBeVisible();
  await lista.getByRole('listitem').filter({ hasText: 'Zafacón Prueba' }).getByRole('button', { name: 'Sacar' }).click();
  await expect(page.getByText('Cita restaurada.')).toBeVisible();
});
