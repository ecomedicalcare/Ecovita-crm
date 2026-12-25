import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';
import { asegurarItemMapeo } from './mapeo';

const PAC = 1;

// map-2a: el mapa de miembros inferiores en pantalla, del inicio a «Pasar al informe»
test('map-2a: se marca el mapa de miembros inferiores y pasa al informe', async ({ page, request }) => {
  const s = await sesion(request);
  await asegurarItemMapeo(s);
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: 'Doppler venoso y arterial de miembros inferiores (prueba)' });
  await s.enviar('pacs/guardar_informe', { estudio_id: e.id, finalizar: false, hallazgos: '<p>Texto previo del médico.</p>', conclusion: '' });
  await entrar(page);

  // La ficha del estudio ofrece «Agregar mapeo» (es un Doppler sin el servicio en la orden)
  await page.goto(`/pacs/${e.id}`);
  await page.getByRole('link', { name: 'Agregar mapeo' }).click();
  await expect(page).toHaveURL(new RegExp(`/pacs/${e.id}/mapa$`));
  await page.getByRole('button', { name: 'Agregar mapeo' }).click();
  await page.getByRole('button', { name: 'Agregar mapeo' }).last().click();
  await expect(page.getByText(/Pendiente de cobro|Mapeo por facturar/).first()).toBeVisible();

  // Venoso profundo derecho: todo normal de un toque
  await expect(page.getByRole('heading', { name: 'Venoso profundo' })).toBeVisible();
  await page.getByRole('button', { name: 'Resto de la etapa normal' }).click();
  await expect(page.getByRole('button', { name: /1 Venoso profundo/ })).toContainText('8 de 8');

  // Venoso superficial: reflujo de la unión safenofemoral; el sistema propone «patológico»
  await page.getByRole('button', { name: /2 Venoso superficial/ }).click();
  await page.locator('[data-seg="mi-usf"]').click();
  await page.getByRole('group', { name: 'Estado del vaso' }).getByRole('button', { name: 'Reflujo' }).click();
  await page.getByLabel('Tiempo de reflujo (s)').fill('1.8');
  await expect(page.getByText('El sistema propone: Reflujo patológico (1,8 s)')).toBeVisible();

  // Con D/I cambia de lado; el autoguardado deja todo en la API
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('i');
  await expect(page.getByRole('radio', { name: 'Izquierdo' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible({ timeout: 10000 });
  const m = await s.leer<{ mapa: { datos: { hallazgos: { seg: string; reflujo_s: number }[]; normales: string[] } } }>(`pacs/mapa?id=${e.id}`);
  expect(m.mapa.datos.hallazgos).toEqual([expect.objectContaining({ seg: 'mi-usf', reflujo_s: 1.8 })]);
  expect(m.mapa.datos.normales).toContain('mi-vfc|D');

  // Pasar al informe: agrega el bloque sin tocar lo que ya había
  await page.getByRole('button', { name: 'Pasar al informe' }).click();
  await expect(page.getByText('Mapa pasado al informe')).toBeVisible();
  await page.getByRole('button', { name: 'Seguir en el mapa' }).click();
  const inf = await s.leer<{ informe: { hallazgos: string; conclusion: string } }>(`pacs/informe?id=${e.id}`);
  expect(inf.informe.hallazgos.startsWith('<p>Texto previo del médico.</p><h3>Mapa vascular</h3>')).toBe(true);
  expect(inf.informe.hallazgos).toContain('Unión safenofemoral');
  expect(inf.informe.hallazgos).toContain('data-campo');
  // Carlos (23-dic-2026, #523): «Pasar al informe» ya no escribe la conclusión del mapa en la impresión diagnóstica; sale junto al dibujo.
  expect(inf.informe.conclusion).not.toContain('reflujo patológico (1,8 s)');
});
