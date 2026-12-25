/**
 * ia-inf-4 · «Medir con el banco de casos» en Configuraciones › Inteligencia › IA y APIs: «Medir ahora» arranca la
 * medición, la pantalla muestra el avance y al terminar cuántos casos aprobó y por qué fallaron los demás; las
 * anteriores quedan abajo para comparar. El proveedor se simula (no hay claves en pruebas). Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import type { MedicionIaPacs } from '@ecovita/shared';
import { entrar } from './api';

const base = { proveedor: 'claude', modelo: 'claude-opus-5-6', total: 30, tokens: 0, creado: '2026-12-22 09:10', terminado: null };
const vieja: MedicionIaPacs = { ...base, id: 1, modelo: 'claude-opus-5-5', estado: 'lista', hechos: 30, aprobados: 26, creado: '2026-12-21 18:00', terminado: '2026-12-21 18:04', resultados: [] };

test('ia-inf-4: medir con el banco muestra avance, aprobados y fallas', async ({ page }) => {
  let paso = 0;
  await page.route('**/api/pacs/ia_medir', (r) => { paso = 1; return r.fulfill({ json: { ok: true, id: 2, msg: 'Midiendo 30 casos con claude-opus-5-6…' } }); });
  await page.route('**/api/pacs/ia_mediciones', (r) => {
    if (paso === 0) return r.fulfill({ json: [vieja] });
    if (paso++ < 3) return r.fulfill({ json: [{ ...base, id: 2, estado: 'corriendo', hechos: 12, aprobados: 11, resultados: [] }, vieja] });
    return r.fulfill({ json: [{ ...base, id: 2, estado: 'lista', hechos: 30, aprobados: 28, terminado: '2026-12-22 09:14', resultados: [
      { id: 'tir-p', tipo: 'Ecografía de tiroides', clase: 'patologica', ok: false, fallas: [{ regla: 'medida', detalle: 'Medida que no se dio: «45 mm»' }] },
      { id: 'car-p', tipo: 'Doppler carotídeo', clase: 'patologica', ok: false, fallas: [], error: 'Claude está saturado en este momento.' }] }, vieja] });
  });
  await entrar(page);
  await page.goto('/configuracion/inteligencia?s=ia');
  const tarjeta = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Medir con el banco de casos' }) }).first();
  await expect(tarjeta.getByRole('region', { name: 'Última medición' })).toContainText('26 de 30');
  await tarjeta.getByRole('button', { name: 'Medir ahora' }).click();
  await expect(tarjeta).toContainText('Midiendo 12 de 30');
  await expect(tarjeta.getByRole('button', { name: 'Midiendo…' })).toBeDisabled();
  const ult = tarjeta.getByRole('region', { name: 'Última medición' });
  await expect(ult).toContainText('28 de 30', { timeout: 15_000 });
  await expect(ult).toContainText('93 % aprobado');
  const fallos = ult.getByRole('list', { name: 'Casos que fallaron' });
  await expect(fallos.getByRole('listitem')).toHaveCount(2);
  await expect(fallos).toContainText('Medida que no se dio: «45 mm»');
  await expect(fallos).toContainText('Error del proveedor: Claude está saturado');
  await expect(tarjeta.getByRole('list', { name: 'Mediciones anteriores' })).toContainText('26 de 30');
  await expect(tarjeta.getByRole('button', { name: 'Medir ahora' })).toBeEnabled();
});
