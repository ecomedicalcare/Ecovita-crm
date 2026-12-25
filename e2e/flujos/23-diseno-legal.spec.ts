/**
 * doc-4b · Diseño de la hoja de los documentos médico-legales. En Plantillas › Diseño de la hoja se elige «Legales», la
 * vista previa se reparte en hojas (la lista larga se parte por punto), se publica el diseño de siempre y se enciende
 * «Usar el diseño nuevo». Lo firmado después guarda su diseño y su vista imprimible sale hoja por hoja; con el
 * interruptor apagado sale la hoja de siempre. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const PAC = 1, PREVIA = 'Vista previa: documento médico-legal';
const FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TEXTO = `<p>Texto ficticio de prueba.</p><ol>${Array.from({ length: 30 }, (_, i) => `<li>Punto ficticio ${i + 1} con un texto algo largo para ocupar más de una línea en la hoja de prueba.</li>`).join('')}</ol>`;

test('doc-4b: el diseño de los médico-legales se publica y lo firmado después sale hoja por hoja', async ({ page, request, context }) => {
  test.setTimeout(150_000);
  const s = await sesion(request);
  await s.enviar('plantillas/diseno', { tipo: 'medicolegal', activo: false });
  const tpl = await s.enviar<{ id: number }>('medico-legales/guardar_plantilla', { nombre: `Prueba diseño ${Date.now()}`, slug: `prueba-diseno-${Date.now()}`, contenido_html: TEXTO, puntos: [] });
  const firmar = async () => {
    const r = await s.enviar<{ doc_id: number }>('medico-legales/firmar', { patient_id: PAC, template_id: tpl.id, firma_paciente: FIRMA,
      nombre_paciente_firmado: 'Paciente Ficticio', procedimiento: '', modo_firma: 'pad', lectura_seg: 20, puntos_confirmados: [] });
    return { id: r.doc_id, diseno: (await s.leer<{ diseno: unknown }>(`medico-legales/pdf?id=${r.doc_id}`)).diseno };
  };
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);

  await page.goto('/plantillas?pestana=hoja');
  await page.getByRole('radio', { name: 'Legales' }).click();
  const marco = page.locator(`iframe[title="${PREVIA}"]`);
  await expect(marco).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  await expect(page.frameLocator(`iframe[title="${PREVIA}"]`).locator('.hoja .pg').first()).toContainText('Página 1 de');
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText(/Publicada · versión/)).toBeVisible();
  await page.getByText('Usar el diseño nuevo', { exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Usar el diseño nuevo' }).click();
  await expect(page.getByText('Los documentos médico-legales que se firmen saldrán con el diseño nuevo.')).toBeVisible();

  const nuevo = await firmar();
  expect(JSON.stringify(nuevo.diseno)).toContain('"pieza":"otorga"');
  await page.goto(`/medico-legales?doc=${nuevo.id}`);
  const [hojas] = await Promise.all([context.waitForEvent('page'), page.locator('button.dlg-act.is-prim', { hasText: 'PDF' }).first().click()]);
  await expect(hojas.locator('.hoja .pg').first()).toContainText('Página 1 de', { timeout: 20_000 });
  expect(await hojas.locator('.hoja').count()).toBeGreaterThan(1);
  // La lista se partió por punto y sigue numerada en la hoja siguiente
  expect(await hojas.locator('.hoja ol[start]').count()).toBeGreaterThan(0);
  await hojas.close();

  await s.enviar('plantillas/diseno', { tipo: 'medicolegal', activo: false });
  expect((await firmar()).diseno).toBeNull();
});
