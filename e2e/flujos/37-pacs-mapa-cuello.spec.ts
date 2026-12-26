/**
 * map-3 · el mapa del cuello: se elige la región al agregar el mapeo, la carótida interna se gradúa por la SRU 2003, el
 * grosor íntima-media y el flujo vertebral proponen con su criterio, y todo pasa al informe y a la hoja impresa con el
 * dibujo del cuello. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';
import { asegurarItemMapeo } from './mapeo';

const PAC = 1;

test('map-3: mapa del cuello con SRU, GIM y robo de la subclavia, al informe y a la hoja', async ({ page, request }) => {
  const s = await sesion(request);
  await asegurarItemMapeo(s, 'cuello');
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Doppler carotídeo y vertebral (prueba)' });
  await entrar(page);

  // Sin el servicio en la orden se elige la región; en el cuello empieza en «Solo arterial»
  await page.goto(`/pacs/${e.id}/mapa`);
  await page.getByRole('radiogroup', { name: 'Región del mapa' }).getByRole('radio', { name: 'Cuello' }).click();
  await expect(page.getByRole('radiogroup', { name: 'Sistemas del mapa' }).getByRole('radio', { name: 'Solo arterial' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Agregar mapeo' }).click();
  await page.getByRole('button', { name: 'Agregar mapeo' }).last().click();
  await expect(page.getByRole('heading', { name: 'Carotídeo' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Cuello, vista frontal/ })).toBeVisible();

  // Carótida interna derecha: estenosis con VPS, VDF y VPS de la común → SRU 70 % o más
  await page.locator('[data-seg="cu-aci"]').click();
  await page.getByRole('group', { name: 'Estado del vaso' }).getByRole('button', { name: 'Estenosis' }).click();
  await page.getByLabel('VPS (cm/s)').fill('260');
  await page.getByLabel('VDF (cm/s)').fill('110');
  await page.getByLabel('VPS carótida común (cm/s)').fill('60');
  await expect(page.getByText('El sistema propone: Estenosis del 70 % o más')).toBeVisible();

  // Grosor íntima-media derecho
  await page.getByRole('button', { name: /Grosor íntima-media/ }).click();
  await page.getByLabel(/GIM \(mm\)/).fill('1.1');
  await expect(page.getByText('Grosor íntima-media aumentado (1.1 mm)')).toBeVisible();

  // Vertebral izquierda con flujo retrógrado → robo de la subclavia
  await page.getByRole('radio', { name: 'Izquierdo' }).click();
  await page.getByRole('button', { name: /Vertebral y subclavia/ }).click();
  await page.locator('[data-seg="cu-ver"]').click();
  await page.getByRole('group', { name: 'Estado del vaso' }).getByRole('button', { name: 'Flujo alterado' }).click();
  await page.getByRole('combobox', { name: 'Sentido del flujo' }).click();
  await page.getByRole('option', { name: 'Retrógrado' }).click();
  await expect(page.getByText('El sistema propone: Robo de la subclavia completo')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible({ timeout: 10000 });

  // Pasar al informe
  await page.getByRole('button', { name: 'Pasar al informe' }).click();
  await page.getByRole('button', { name: 'Seguir en el mapa' }).click();
  const inf = (await s.leer<{ informe: { hallazgos: string; conclusion: string } }>(`pacs/informe?id=${e.id}`)).informe;
  expect(inf.hallazgos).toContain('<strong>Lado derecho</strong>');
  expect(inf.hallazgos).toContain('VPS de la carótida común');
  // Carlos (23-dic-2026, #523): «Pasar al informe» ya no escribe la conclusión del mapa en la impresión diagnóstica; sale junto al dibujo.
  expect(inf.conclusion).not.toContain('Carótida interna: estenosis del 70 % o más');
  expect(inf.conclusion).not.toContain('Grosor íntima-media aumentado (1.1 mm)');
  expect(inf.conclusion).not.toContain('Vertebral: robo de la subclavia completo');

  // La hoja impresa trae el dibujo del cuello y la tabla
  await page.goto(`/pacs/${e.id}`);
  const [w] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Ver PDF', exact: true }).first().click()]);
  const pieza = w.locator('table.px-mapa');
  await expect(pieza).toBeVisible({ timeout: 20000 });
  await expect(pieza.locator('svg[role="img"]')).toHaveAttribute('aria-label', /Cuello/);
  await expect(pieza).toContainText('Carótida interna');
  await expect(pieza).toContainText('Flujo retrógrado · Robo de la subclavia completo');
  await expect(pieza).toContainText('Carótida común · GIM');
  await expect(pieza).toContainText('SRU (2003)');
});
