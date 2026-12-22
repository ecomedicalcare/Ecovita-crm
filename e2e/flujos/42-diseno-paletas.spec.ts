/**
 * pl-pacs3 · paletas y «Restablecer». En Plantillas › Diseño de la hoja › PACS se guarda el estilo de la ficha como
 * paleta (de todo el centro), se aplica a otra pieza, se copia el estilo de una pieza a otra, se quitan todos los estilos
 * y se borra la paleta. Nada se publica. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const PREVIA = 'Vista previa: informe de PACS', NOMBRE = 'Ficha azul (prueba e2e)', AZUL = 'rgb(239, 246, 255)';
type Paleta = { id: number; nombre: string };

test('pl-pacs3: guardar, aplicar y borrar una paleta; copiar estilo y quitar todos', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  for (const p of (await s.leer<{ rows: Paleta[] }>('documentos/paletas')).rows.filter((x) => x.nombre === NOMBRE)) await s.enviar('documentos/paleta_borrar', { id: p.id });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=hoja&doc=informe_pacs');
  const marco = page.locator(`iframe[title="${PREVIA}"]`), hoja = page.frameLocator(`iframe[title="${PREVIA}"]`);
  await expect(marco).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  await expect(async () => {
    await hoja.locator('[data-pieza="paciente"]').first().click({ timeout: 3_000 });
    await expect(page.getByRole('combobox', { name: 'Pieza', exact: true })).toContainText('Datos del paciente', { timeout: 1_500 });
  }).toPass({ timeout: 30_000 });

  // Guardar el estilo de la ficha como paleta
  const panel = page.getByRole('region', { name: 'Estilo de la pieza' });
  await expect(panel.getByRole('button', { name: 'Guardar como paleta' })).toBeDisabled();
  await panel.getByRole('button', { name: 'Fondo: Azul claro' }).click();
  await panel.getByRole('button', { name: 'Guardar como paleta' }).click();
  const dlg = page.getByRole('alertdialog');
  await dlg.getByLabel('Nombre de la paleta').fill(NOMBRE);
  await dlg.getByRole('button', { name: 'Guardar paleta' }).click();
  await expect(page.getByText(`Paleta «${NOMBRE}» guardada.`)).toBeVisible();
  expect((await s.leer<{ rows: Paleta[] }>('documentos/paletas')).rows.map((p) => p.nombre)).toContain(NOMBRE);

  // Aplicarla al membrete
  await page.getByRole('combobox', { name: 'Pieza', exact: true }).click();
  await page.getByRole('option', { name: 'Membrete con estado' }).click();
  await expect(panel.getByRole('combobox', { name: 'Paleta guardada' })).toContainText(NOMBRE);
  await panel.getByRole('button', { name: 'Aplicar a esta pieza' }).click();
  await expect(marco).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await expect(hoja.locator('.doc-sis--membrete.doc-est')).toHaveCSS('background-color', AZUL);

  // Copiar el estilo de la ficha al título
  await page.getByRole('combobox', { name: 'Pieza', exact: true }).click();
  await page.getByRole('option', { name: 'Título del documento' }).click();
  await panel.getByRole('combobox', { name: 'Copiar el estilo de otra pieza' }).click();
  await page.getByRole('option', { name: 'Datos del paciente' }).click();
  await panel.getByRole('button', { name: 'Copiar estilo' }).click();
  await expect(hoja.locator('.doc-sis--titulo.doc-est')).toHaveCSS('background-color', AZUL);

  // Quitar todos los estilos (pide confirmación)
  await panel.getByRole('button', { name: 'Quitar todos los estilos' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Las 3 piezas con estilo vuelven a verse como siempre');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Quitar todos los estilos' }).click();
  await expect(marco).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await expect(hoja.locator('.doc-est')).toHaveCount(0);

  // Borrar la paleta
  await panel.getByRole('button', { name: 'Borrar paleta' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar paleta' }).click();
  await expect(page.getByText(`Paleta «${NOMBRE}» borrada.`)).toBeVisible();
  expect((await s.leer<{ rows: Paleta[] }>('documentos/paletas')).rows.map((p) => p.nombre)).not.toContain(NOMBRE);
});
