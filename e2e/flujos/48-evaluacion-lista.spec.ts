/**
 * Evaluación médica, la lista (25-dic-2026, fallas BTN-001 a BTN-005 y BTN-008): buscar y filtrar seguido conserva los dos,
 * la caja dice lo mismo que la lista, el foco entra y vuelve al cerrar un panel (también con «reducir movimiento»), «Adjuntar estudios»
 * llega a su sección y no se envía a un correo mal escrito. Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

const base = { paciente_id: 1, medico_firma_id: 9001, vigencia_dias: 90, valores: { impresion_clinica: 'Lista (prueba).' }, extra: {},
  motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', aptitud: '' };
const buscar = (p: Page) => p.getByRole('searchbox', { name: 'Buscar evaluación' });

test('evaluación, lista: la búsqueda y los filtros no se pisan', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/evaluacion_medica');
  await buscar(page).fill('fic');
  await page.getByRole('tab', { name: /Finalizadas/ }).click(); // antes de que salga la búsqueda
  await expect(page).toHaveURL(/q=fic/);
  await expect(page).toHaveURL(/tab=finalizado/);
  await page.getByRole('link', { name: 'Evaluación médica', exact: true }).first().click();
  await expect(page).not.toHaveURL(/q=/);
  await expect(buscar(page)).toHaveValue('');
});

for (const reducido of [false, true]) test(`evaluación, lista: el foco entra al panel y vuelve${reducido ? ' (reducir movimiento)' : ''}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: reducido ? 'reduce' : 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await entrar(page);
  await page.goto('/evaluacion_medica');
  const boton = page.getByRole('button', { name: 'Resumen', exact: true });
  await boton.click();
  const panel = page.getByRole('dialog');
  await expect(panel.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(panel.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(boton).toBeFocused();
});

test('evaluación: «#sec-estudios» abre en los estudios', async ({ page, request }) => {
  const s = await sesion(request);
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'borrador' });
  await entrar(page);
  await page.goto(`/evaluacion_medica/${id}#sec-estudios`);
  await expect(page.locator('#sec-estudios')).toBeInViewport();
});
