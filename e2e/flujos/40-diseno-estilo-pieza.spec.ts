/**
 * pl-pacs1 · estilo por pieza. En Plantillas › Diseño de la hoja › PACS se toca la ficha del paciente en la vista
 * previa, se le pone fondo y franja, el aviso de contraste sale con un fondo oscuro, y lo guardado lleva el estilo
 * (y la hoja lo dibuja). Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const PREVIA = 'Vista previa: informe de PACS';

test('pl-pacs1: la ficha del paciente con fondo y franja propios, con aviso de contraste', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=hoja&doc=informe_pacs');
  await expect(page.locator(`iframe[title="${PREVIA}"]`)).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();

  // Se elige tocándola en la vista previa
  const hoja = page.frameLocator(`iframe[title="${PREVIA}"]`);
  // La vista previa se redibuja tras «Volver al diseño de siempre»: se toca de nuevo hasta que el panel cambie
  await expect(async () => {
    await hoja.locator('[data-pieza="paciente"]').first().click({ timeout: 3_000 });
    await expect(page.getByRole('combobox', { name: 'Pieza', exact: true })).toContainText('Datos del paciente', { timeout: 1_500 });
  }).toPass({ timeout: 30_000 });

  // Un fondo oscuro avisa el poco contraste; con el azul claro ya no
  const panel = page.getByRole('region', { name: 'Estilo de la pieza' });
  await panel.getByLabel('Fondo: color personalizado').fill('#1e3a8a');
  await expect(panel.getByText('Poco contraste')).toBeVisible();
  await panel.getByRole('button', { name: 'Fondo: Azul claro' }).click();
  await expect(panel.getByText('Poco contraste')).toHaveCount(0);
  await panel.getByRole('radiogroup', { name: 'Franja' }).getByRole('radio', { name: 'Izquierda' }).click();
  // Los números se escriben enteros: «115» no salta al mínimo en el «1»
  const tam = panel.getByLabel('Tamaño (% del de siempre)');
  await tam.pressSequentially('115');
  await tam.blur();
  await expect(tam).toHaveValue('115');

  // La vista previa lo dibuja en la pieza y solo en ella
  await expect(page.locator(`iframe[title="${PREVIA}"]`)).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  const ficha = hoja.locator('.doc-sis--paciente.doc-est');
  await expect(ficha).toHaveCSS('background-color', 'rgb(239, 246, 255)');
  await expect(ficha).toHaveCSS('border-left-style', 'solid');
  await expect(hoja.locator('.doc-est')).toHaveCount(1);
  await expect(ficha.locator('.ev-ficha')).toHaveCSS('background-image', 'none'); // la ficha deja ver el fondo elegido

  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByText(/Borrador · versión/)).toBeVisible();
  const filas = (await s.leer<{ rows: { idioma: string; contenido: { estilos?: Record<string, { fondo?: string; franja?: { lado: string } }> } }[] }>('documentos/listar?tipo=informe_pacs')).rows;
  const est = filas.find((f) => f.idioma === 'es')!.contenido.estilos!;
  expect(est.paciente).toMatchObject({ fondo: '#eff6ff', franja: { lado: 'izq' }, tamano: 115 });
  expect(Object.keys(est)).toEqual(['paciente']);
});
