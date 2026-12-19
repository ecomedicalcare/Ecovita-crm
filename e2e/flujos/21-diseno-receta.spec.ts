/**
 * doc-3 · Diseño de la hoja de recetas y órdenes (motor de bloques). En Plantillas › Diseño de la hoja la vista previa
 * se dibuja con el diseño de siempre; se guarda, se publica y se enciende «Usar el diseño nuevo». Una receta emitida
 * después guarda su diseño (y sale con él); con el interruptor apagado, sale con la hoja de siempre. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const MED = 9001;

test('doc-3: el diseño de la hoja se guarda, se publica y las recetas nuevas salen con él', async ({ page, request }) => {
  const s = await sesion(request);
  await s.enviar('plantillas/diseno', { activo: false });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/plantillas?pestana=hoja');
  const previa = page.locator('iframe[title="Vista previa de la receta"]');
  await expect(previa).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  const marco = page.frameLocator('iframe[title="Vista previa de la receta"]');
  await expect(marco.locator('.doc-sis--medico')).toHaveCount(1);
  await expect(marco.locator('.doc-sis--items')).toContainText('Amoxicilina');
  await expect(marco.locator('.doc-sis--qr svg')).toHaveCount(1);
  // BTN-1: «Pasar al…» sale solo cuando se elige un bloque (antes, el primero quedaba elegido al abrir)
  await expect(page.getByRole('button', { name: /^Pasar al/ })).toHaveCount(0);
  await page.locator('.ProseMirror:visible').getByText('Lo indicado', { exact: false }).click();
  await expect(page.getByRole('button', { name: 'Pasar al pie (cada hoja)' })).toBeVisible();

  // Diseño de siempre → Guardar borrador → Publicar → Usar el diseño nuevo
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText(/Publicada · versión/)).toBeVisible();
  await page.getByText('Usar el diseño nuevo', { exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Usar el diseño nuevo' }).click();
  await expect(page.getByText('Las recetas y órdenes nuevas saldrán con el diseño nuevo.')).toBeVisible();

  const pac = 1; // paciente ficticio de la semilla (el mismo de 16-motor-documentos)
  const emitir = async () => (await s.enviar<{ docs: { id: number }[] }>('docmed/emitir', {
    paciente_id: pac, medico_id: MED, fecha_emision: hoy(),
    medicamentos: [{ nombre_medicamento: 'Paracetamol', dosis: '1 tableta', frecuencia: 'cada 8 horas', duracion: '3 días' }],
  })).docs[0]!.id;
  const nueva = await s.leer<{ diseno: unknown }>(`docmed/pdf?id=${await emitir()}&contar=0`);
  expect(JSON.stringify(nueva.diseno)).toContain('"pieza":"items"');

  await s.enviar('plantillas/diseno', { activo: false });
  const vieja = await s.leer<{ diseno: unknown }>(`docmed/pdf?id=${await emitir()}&contar=0`);
  expect(vieja.diseno).toBeNull();
});
