/**
 * map-5 · el mapa del abdomen: la renal se gradúa por VPS y cociente renal/aorta, la porta propone hipertensión portal
 * y el paso «Diámetros» propone el aneurisma de la aorta (SVS 2018); todo pasa al informe y a la hoja impresa con el
 * dibujo del abdomen. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';
import { asegurarItemMapeo } from './mapeo';

const PAC = 1;

test('map-5: mapa del abdomen con renal, porta y diámetros, al informe y a la hoja', async ({ page, request }) => {
  const s = await sesion(request);
  await asegurarItemMapeo(s, 'abdomen');
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Doppler abdominal (prueba)' });
  await entrar(page);

  await page.goto(`/pacs/${e.id}/mapa`);
  await page.getByRole('radiogroup', { name: 'Región del mapa' }).getByRole('radio', { name: 'Abdomen' }).click();
  await page.getByRole('button', { name: 'Agregar mapeo' }).click();
  await page.getByRole('button', { name: 'Agregar mapeo' }).last().click();
  await expect(page.getByRole('img', { name: /Abdomen, vista frontal/ })).toBeVisible();
  const etapas = page.getByRole('navigation', { name: 'Etapas del recorrido' });

  // Renal derecha: VPS 260 y aorta 60 → cociente 4,3 → 60 % o más
  await etapas.getByRole('button', { name: /Arterias renales/ }).click();
  await page.locator('[data-seg="ab-are"]').click();
  await page.getByRole('group', { name: 'Estado del vaso' }).getByRole('button', { name: 'Estenosis' }).click();
  await page.getByLabel('VPS (cm/s)').fill('260');
  await page.getByLabel('VPS de la aorta (cm/s)').fill('60');
  await expect(page.getByText('El sistema propone: Estenosis de la arteria renal del 60 % o más')).toBeVisible();

  // Diámetros: aorta media de 3,4 cm → aneurisma
  await etapas.getByRole('button', { name: /Diámetros/ }).click();
  await page.getByRole('group', { name: /^Aorta · media/ }).getByLabel('Anteroposterior (cm)').fill('3.4');
  await expect(page.getByRole('group', { name: /^Aorta · media/ }).getByText('Aneurisma de la aorta abdominal')).toBeVisible();

  // Porta con flujo hepatófugo y dilatada → hipertensión portal
  await etapas.getByRole('button', { name: /Portal y hepáticas/ }).click();
  await page.locator('[data-seg="ab-vp"]').click();
  await page.getByRole('group', { name: 'Estado del vaso' }).getByRole('button', { name: 'Flujo alterado' }).click();
  await page.getByRole('combobox', { name: 'Sentido del flujo' }).click();
  await page.getByRole('option', { name: 'Hepatófugo' }).click();
  await page.getByLabel('Diámetro (mm)').fill('15');
  await expect(page.getByText(/El sistema propone: Sugiere hipertensión portal/)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'Pasar al informe' }).click();
  await page.getByRole('button', { name: 'Seguir en el mapa' }).click();
  const inf = (await s.leer<{ informe: { hallazgos: string; conclusion: string } }>(`pacs/informe?id=${e.id}`)).informe;
  expect(inf.hallazgos).toContain('<em>Diámetros (mayor medido):</em>');
  expect(inf.hallazgos).toContain('flujo hepatófugo');
  // Carlos (23-dic-2026, #523): «Pasar al informe» ya no escribe la conclusión del mapa en la impresión diagnóstica; sale junto al dibujo.
  expect(inf.conclusion).not.toContain('Renal: estenosis de la arteria renal del 60 % o más');
  expect(inf.conclusion).not.toContain('Aorta · media: aneurisma de la aorta abdominal (3.4 cm)');
  expect(inf.conclusion).not.toContain('Porta: sugiere hipertensión portal');

  await page.goto(`/pacs/${e.id}`);
  const [w] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Ver PDF', exact: true }).first().click()]);
  const pieza = w.locator('table.px-mapa');
  await expect(pieza).toBeVisible({ timeout: 20000 });
  await expect(pieza.locator('svg[role="img"]')).toHaveAttribute('aria-label', /Abdomen/);
  await expect(pieza).toContainText('Ø 3.4 cm · aneurisma de la aorta abdominal');
  await expect(pieza).toContainText('Flujo hepatófugo');
  await expect(pieza).toContainText('SVS 2018');
});
