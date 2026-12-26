/**
 * map-4 · el mapa de miembros superiores con el mapeo para fístula: el paso «Fístula» de cada lado mide cefálica,
 * basílica, radial y braquial; el sistema dice qué punto cumple por KDOQI 2019 y propone el acceso, que pasa al informe
 * y a la hoja impresa con el dibujo de los brazos. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';
import { asegurarItemMapeo } from './mapeo';

const PAC = 1;

test('map-4: mapeo para fístula del brazo, al informe y a la hoja', async ({ page, request }) => {
  const s = await sesion(request);
  await asegurarItemMapeo(s, 'ms');
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Mapeo para fístula (prueba)' });
  await entrar(page);

  await page.goto(`/pacs/${e.id}/mapa`);
  await page.getByRole('radiogroup', { name: 'Región del mapa' }).getByRole('radio', { name: 'Miembros superiores' }).click();
  await page.getByRole('radiogroup', { name: 'Mapeo para fístula' }).getByRole('radio', { name: 'Sí' }).click();
  await page.getByRole('button', { name: 'Agregar mapeo' }).click();
  await page.getByRole('button', { name: 'Agregar mapeo' }).last().click();
  await expect(page.getByRole('img', { name: /Ambos brazos/ })).toBeVisible();

  // Lado izquierdo (no dominante): radial y cefálica de la muñeca cumplen → radiocefálica
  await page.getByRole('radio', { name: 'Izquierdo' }).click();
  await page.getByRole('button', { name: /Fístula/ }).click();
  await page.getByRole('radiogroup', { name: 'Brazo dominante' }).getByRole('radio', { name: 'Derecho' }).click();
  const punto = (t: string) => page.getByRole('group', { name: new RegExp(`^${t}`) });
  await punto('Cefálica · muñeca').getByLabel('Diámetro (mm)').fill('2.8');
  await punto('Cefálica · muñeca').getByLabel('Profundidad (mm)').fill('3');
  await punto('Radial · muñeca').getByLabel('Diámetro (mm)').fill('2.4');
  await expect(punto('Cefálica · muñeca').getByText('Cumple')).toBeVisible();
  await page.getByRole('radiogroup', { name: 'Hiperemia reactiva de la radial' }).getByRole('radio', { name: 'Presente' }).click();
  await expect(page.getByText('El sistema propone: Fístula radiocefálica (muñeca)')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'Pasar al informe' }).click();
  await page.getByRole('button', { name: 'Seguir en el mapa' }).click();
  const inf = (await s.leer<{ informe: { hallazgos: string; conclusion: string } }>(`pacs/informe?id=${e.id}`)).informe;
  expect(inf.hallazgos).toContain('Fístula (brazo no dominante)');
  expect(inf.hallazgos).toContain('Acceso propuesto en el brazo izquierdo:</strong> Fístula radiocefálica (muñeca).');
  // Carlos (23-dic-2026, #523): «Pasar al informe» ya no escribe la conclusión del mapa en la impresión diagnóstica; sale junto al dibujo.
  expect(inf.conclusion).not.toContain('Mapeo para fístula: fístula radiocefálica (muñeca)');

  await page.goto(`/pacs/${e.id}`);
  const [w] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Ver PDF', exact: true }).first().click()]);
  const pieza = w.locator('table.px-mapa');
  await expect(pieza).toBeVisible({ timeout: 20000 });
  await expect(pieza.locator('svg[role="img"]')).toHaveAttribute('aria-label', /Miembros superiores/);
  await expect(pieza).toContainText('Mapeo para fístula');
  await expect(pieza).toContainText('2.8 / — / 3 · Cumple');
  await expect(pieza).toContainText('KDOQI 2019');
});
