/**
 * pl-pacs2 · hoja de imágenes de PACS. En Plantillas › Diseño de la hoja › Imágenes la vista previa muestra un collage
 * de ejemplo solo (sin membrete ni ficha, que se agregan si se quieren); se agrega la ficha, se fijan los valores de
 * inicio del collage y se publica. Con «Usar
 * el diseño nuevo» encendido, el estudio trae esos valores para sus collages nuevos y el PDF trae el diseño. Datos ficticios.
 */
import { deflateSync, crc32 } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

/** Una imagen PNG de prueba (la misma de la e2e 25). */
function png(w: number, h: number, ruido = false): Buffer {
  const fila = 1 + w * 3, crudo = Buffer.alloc(fila * h);
  if (ruido) randomBytes(crudo.length).copy(crudo);
  for (let y = 0; y < h; y++) crudo[y * fila] = 0;
  const trozo = (t: string, d: Buffer) => { const td = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([n, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', deflateSync(crudo, { level: ruido ? 0 : 9 })), trozo('IEND', Buffer.alloc(0))]);
}

const PREVIA = 'Vista previa: hoja de imágenes', PAC = 1;

test('pl-pacs2: la hoja de imágenes con su diseño y los collages nuevos con sus valores de inicio', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  await s.enviar('plantillas/diseno', { tipo: 'imagenes_pacs', activo: false });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=hoja');
  await page.getByRole('radio', { name: 'Imágenes' }).click();
  const marco = page.locator(`iframe[title="${PREVIA}"]`);
  await expect(marco).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  const hoja = page.frameLocator(`iframe[title="${PREVIA}"]`);
  await expect(hoja.locator('img.px-col')).toBeVisible();
  // De siempre: solo el collage, sin membrete ni ficha (Carlos: la imagen ya trae sus datos)
  await expect(hoja.locator('.hoja').first()).not.toContainText('Datos del paciente');
  await expect(hoja.locator('.hoja').first()).not.toContainText('Clínica de Prueba E2E');
  // La ficha se agrega si se quiere
  await page.getByRole('button', { name: 'Insertar bloque' }).click();
  await page.getByRole('menuitem', { name: 'Datos del paciente (sistema)' }).click();
  await expect(hoja.locator('.hoja').first()).toContainText('Datos del paciente');
  await expect(hoja.locator('.hoja')).toHaveCount(1);

  // El collage con fondo propio (estilo de la pieza)
  await expect(async () => { // la vista previa puede estar redibujándose: se toca de nuevo hasta que el panel cambie
    await hoja.locator('.doc-sis--imagenes, [data-pieza="imagenes"]').first().click({ timeout: 3_000 });
    await expect(page.getByRole('combobox', { name: 'Pieza', exact: true })).toContainText('Imágenes del estudio', { timeout: 1_500 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole('region', { name: 'Estilo de la pieza' }).getByRole('button', { name: 'Fondo: Gris claro' }).click();
  await expect(hoja.locator('.doc-sis--imagenes.doc-est')).toHaveCSS('background-color', 'rgb(241, 245, 249)');

  // Collages nuevos: separación, borde y rótulos
  const ini = page.getByRole('region', { name: 'Collages nuevos' });
  await ini.getByLabel('Separación entre imágenes').fill('20');
  await ini.getByLabel('Borde de cada imagen').fill('4');
  await ini.getByLabel('Lado del estudio').check();
  await ini.getByLabel('Número').check();

  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText(/Publicada · versión/)).toBeVisible();
  await page.getByText('Usar el diseño nuevo', { exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Usar el diseño nuevo' }).click();
  await expect(page.getByText('Las hojas de imágenes y los collages nuevos saldrán con el diseño nuevo.')).toBeVisible();

  // El estudio trae los valores de inicio y el PDF el diseño
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía (prueba de collage)' });
  const est = await s.leer<{ collage_inicio: { espaciado: number; borde: number; rotulos: Record<string, boolean> } | null }>(`pacs/estudio?id=${e.id}`);
  expect(est.collage_inicio).toMatchObject({ espaciado: 20, borde: 4, rotulos: { numero: true, lado: true, fecha: false } });
  const ctx = await s.leer<{ diseno_imagenes: { estilos?: Record<string, { fondo?: string }> } | null }>(`pacs/pdf_ctx?id=${e.id}`);
  expect(ctx.diseno_imagenes?.estilos?.imagenes?.fondo).toBe('#f1f5f9');

  // El editor del collage arranca con esos valores (estudio con lado y dos imágenes)
  const e2 = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía de rodilla (prueba)', lado: 'derecho' });
  for (const n of [1, 2]) expect((await request.post('/api/pacs/subir', { headers: s.headers, multipart: { estudio_id: String(e2.id), imagen: { name: `img${n}.png`, mimeType: 'image/png', buffer: png(640, 480, true) } } })).ok()).toBe(true);
  await page.goto(`/pacs/${e2.id}`);
  await page.getByRole('button', { name: 'Crear collage' }).click();
  await expect(page.getByText('Numerar las imágenes', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Numerar las imágenes', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Rótulo con el lado del estudio', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Rótulo con la fecha', { exact: true })).not.toBeChecked();
  if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/collage.png` });

  // Apagado, todo vuelve a lo de siempre
  await s.enviar('plantillas/diseno', { tipo: 'imagenes_pacs', activo: false });
  expect((await s.leer<{ collage_inicio: unknown }>(`pacs/estudio?id=${e.id}`)).collage_inicio).toBeNull();
});
