/**
 * doc-5a · Plantillas › Correos (docs/propuesta-doc5.md): se edita el correo de la cotización, se guarda el borrador, se
 * publica y la API lo devuelve como el correo en uso; la vista previa cambia a celular (375 px) y «Restaurar» vuelve al
 * texto de hoy. Los enlaces de las pantallas viejas abren el correo justo. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

test('Correos: editar, guardar, publicar, vista en celular y restaurar', async ({ page, request }) => {
  const s = await sesion(request);
  await s.enviar('correos/descartar', { clave: 'cotizacion' }); // sin borrador de una corrida anterior
  const antes = (await s.leer('correos/listar')).correos.find((c: { clave: string }) => c.clave === 'cotizacion').publicada?.version ?? 0;

  await entrar(page);
  await page.goto('/plantillas?pestana=correos&correo=cotizacion');
  await expect(page.getByRole('heading', { name: 'Cotización' })).toBeVisible();
  const asunto = page.getByRole('textbox', { name: 'Asunto del correo' });
  await asunto.click();
  await page.keyboard.press('End');
  const marca = ` · prueba ${Date.now() % 100000}`;
  await page.keyboard.type(marca);
  await expect(page.getByText(`Asunto: `).locator('..')).toContainText(marca.trim());
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await expect(page.getByText('Borrador guardado.')).toBeVisible();

  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText(/Correo publicado/)).toBeVisible();
  const pub = (await s.leer('correos/listar')).correos.find((c: { clave: string }) => c.clave === 'cotizacion');
  expect(pub.publicada.version).toBeGreaterThan(antes);
  expect(pub.borrador).toBeNull();
  expect(JSON.stringify(pub.publicada.contenido.asunto)).toContain(marca.trim());

  // Vista en celular: el correo cabe en 375 px
  await page.getByRole('radio', { name: 'Celular' }).click();
  const ancho = await page.getByTitle('Vista previa del correo').evaluate((el) => el.getBoundingClientRect().width);
  expect(ancho).toBeLessThanOrEqual(376);
  expect(ancho).toBeGreaterThanOrEqual(374);

  // Restaurar trae el texto de hoy (sin la marca) y deja cambios sin guardar
  await page.getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(page.getByText(/Cambios sin guardar/)).toBeVisible();
  await expect(asunto).not.toContainText(marca.trim());

  // Con cambios sin guardar, cambiar de correo pide confirmación (BTN-001)
  await page.getByRole('radio', { name: 'Factura' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Tienes cambios sin guardar');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('heading', { name: 'Cotización' })).toBeVisible();

  // El enlace de Plantillas › Certificados abre su correo
  await page.goto('/plantillas?pestana=certificados');
  await page.getByRole('link', { name: 'Editar en Plantillas › Correos' }).first().click();
  await expect(page.getByRole('heading', { name: 'Certificado médico' })).toBeVisible();
});
