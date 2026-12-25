/**
 * doc-4a · Diseño de la hoja del informe de PACS y de la evaluación médica. En Plantillas › Diseño de la hoja se elige el
 * documento, la vista previa se reparte en hojas con el diseño de siempre, se publica y se enciende «Usar el diseño
 * nuevo». Lo que se firme después guarda su diseño (y sale con él); con el interruptor apagado, sale con la hoja de
 * siempre. Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { FIRMA_PACIENTE, entrar, sesion } from './api';

const MED = 9001, PAC = 1;

async function publicar(page: Page, doc: 'informe_pacs' | 'evaluacion', previa: string, aviso: string) {
  await page.goto(`/plantillas?pestana=hoja&doc=${doc}`);
  const marco = page.locator(`iframe[title="${previa}"]`);
  await expect(marco).toHaveAttribute('data-listo', '1', { timeout: 30_000 });
  const hoja = page.frameLocator(`iframe[title="${previa}"]`);
  await expect(hoja.locator('.hoja').first()).toBeVisible();
  await expect(hoja.locator('.hoja .pg').first()).toContainText('Página 1 de');
  await page.getByRole('button', { name: 'Diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Volver al diseño de siempre' }).click();
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText(/Publicada · versión/)).toBeVisible();
  await page.getByText('Usar el diseño nuevo', { exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Usar el diseño nuevo' }).click();
  await expect(page.getByText(aviso)).toBeVisible();
}

test('doc-4a: el diseño del informe de PACS y de la evaluación se publica y lo firmado después sale con él', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  await s.enviar('plantillas/diseno', { tipo: 'informe_pacs', activo: false });
  await s.enviar('plantillas/diseno', { tipo: 'evaluacion', activo: false });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);

  // El selector de documento muestra los tres tipos
  await page.goto('/plantillas?pestana=hoja');
  for (const t of ['Recetas', 'PACS', 'Evaluación']) await expect(page.getByRole('radio', { name: t })).toBeVisible();

  await publicar(page, 'informe_pacs', 'Vista previa: informe de PACS', 'Los informes de PACS que se firmen saldrán con el diseño nuevo.');
  await publicar(page, 'evaluacion', 'Vista previa: evaluación médica', 'Las evaluaciones que se firmen saldrán con el diseño nuevo.');

  // PACS: se firma un informe con el interruptor encendido y otro con él apagado
  const firmarInforme = async () => {
    const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Ecografía abdominal (prueba)' });
    await s.enviar('pacs/guardar_informe', { estudio_id: e.id, medico_firmante_id: MED, finalizar: true,
      hallazgos: '<p>Hallazgos de prueba.</p>', conclusion: '<p>Conclusión de prueba.</p>' });
    return (await s.leer<{ diseno: unknown }>(`pacs/pdf_ctx?id=${e.id}`)).diseno;
  };
  expect(JSON.stringify(await firmarInforme())).toContain('"pieza":"indicacion"');

  // Evaluación: lo mismo
  const firmarEval = async () => {
    const r = await s.enviar<{ id: number }>('evaluaciones/guardar', { paciente_id: PAC, estado: 'finalizado', medico_firma_id: MED, vigencia_dias: 365,
      valores: { impresion_clinica: 'Paciente sano (prueba).', firma_paciente_img: FIRMA_PACIENTE }, extra: {}, motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', aptitud: '' });
    return (await s.leer<{ diseno: unknown }>(`evaluaciones/pdf_ctx?id=${r.id}`)).diseno;
  };
  expect(JSON.stringify(await firmarEval())).toContain('"pieza":"firmas"');

  await s.enviar('plantillas/diseno', { tipo: 'informe_pacs', activo: false });
  await s.enviar('plantillas/diseno', { tipo: 'evaluacion', activo: false });
  expect(await firmarInforme()).toBeNull();
  expect(await firmarEval()).toBeNull();
});
