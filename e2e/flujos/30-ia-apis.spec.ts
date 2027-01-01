/**
 * ia-inf-1 · Configuraciones › Inteligencia › IA y APIs: se elige ChatGPT, se guarda su clave (ficticia) y el modelo; la
 * clave nunca vuelve a la pantalla y el asistente del informe ya dice que usa ChatGPT. Al final se deja Claude.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

test('ia-inf-1: IA y APIs guarda el proveedor y la clave sin mostrarla', async ({ page, request }) => {
  test.setTimeout(90_000);
  const s = await sesion(request);
  await entrar(page);
  await page.goto('/configuracion/inteligencia?s=ia');
  await expect(page.getByRole('heading', { name: 'Proveedor del asistente' })).toBeVisible();
  await expect(page.getByText('Asistente del informe (PACS)')).toBeVisible();

  await page.getByRole('radiogroup', { name: 'Proveedor de IA' }).getByRole('radio', { name: 'ChatGPT' }).click();
  const tarjeta = page.locator('section', { has: page.getByRole('heading', { name: 'ChatGPT · OpenAI' }) });
  await tarjeta.getByLabel('Clave de la API').fill('sk-ficticia-e2e-123');
  await tarjeta.getByLabel('Modelo').fill('gpt-6-luna');
  await page.getByRole('button', { name: 'Guardar ajustes de IA y API' }).click();
  await expect(page.getByRole('region', { name: 'Cambios sin guardar' })).toBeHidden();

  await page.reload();
  const t2 = page.locator('section', { has: page.getByRole('heading', { name: 'ChatGPT · OpenAI' }) });
  await expect(t2.getByText('En uso · Clave guardada')).toBeVisible();
  await expect(t2.getByLabel('Clave de la API')).toHaveValue('');
  await expect(t2.getByLabel('Modelo')).toHaveValue('gpt-6-luna');
  const est = await s.leer<{ proveedor: string; modelo: string; configurada: boolean }>('pacs/ia_estado');
  expect(est).toMatchObject({ proveedor: 'openai', modelo: 'gpt-6-luna', configurada: true });
  const sec = await s.leer<{ ajustes: Record<string, string> }>('configuracion/seccion?tab=ia');
  expect(JSON.stringify(sec)).not.toContain('sk-ficticia');

  // Vuelve a Claude para no cambiar el resto de las pruebas
  await page.getByRole('radiogroup', { name: 'Proveedor de IA' }).getByRole('radio', { name: 'Claude' }).click();
  await page.getByRole('button', { name: 'Guardar ajustes de IA y API' }).click();
  await expect(page.getByRole('region', { name: 'Cambios sin guardar' })).toBeHidden();
  expect((await s.leer<{ proveedor: string }>('pacs/ia_estado')).proveedor).toBe('claude');
});
