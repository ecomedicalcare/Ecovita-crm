/**
 * Flujo 70 · eco-14: cuando Eco habla en voz alta, de su esfera salen puntas y ecos que siguen lo que suena; al callarla, se apagan.
 */
import { expect, test, type Page } from '@playwright/test';
import { VOZ_DE_FABRICA } from '@ecovita/shared';
import { entrar, sesion } from './api';

/** Cuánto hay pintado en un aro alrededor de la esfera, donde solo llega lo que sale de ella al hablar. */
const alrededor = (page: Page) => page.evaluate(() => {
  // Desde eco-15 la esfera va suelta en su propio lienzo, posada en la cabecera del panel
  const c = document.querySelector<HTMLCanvasElement>('[data-eco-viajera]')!, d = c.width / innerWidth, b = document.querySelector('[data-eco-ancla]')!.getBoundingClientRect(), { data } = c.getContext('2d')!.getImageData(Math.round((b.x + b.width / 2 - 40) * d), Math.round((b.y + b.height / 2 - 40) * d), 80 * d, 80 * d);
  let suma = 0;
  for (let a = 0; a < 360; a++) for (const r of [20, 21]) suma += data[(Math.round((40 + Math.sin((a * Math.PI) / 180) * r) * d) * 80 * d + Math.round((40 + Math.cos((a * Math.PI) / 180) * r) * d)) * 4 + 3]!;
  return suma / 720;
});
const mayor = async (page: Page, veces: number) => { let m = 0; for (let i = 0; i < veces; i++) { m = Math.max(m, await alrededor(page)); await page.waitForTimeout(60); } return m; };

test('la esfera suelta sus puntas mientras suena la voz y se apagan al callar', async ({ page, request }) => {
  const s = await sesion(request);
  await s.enviar('eco/admin/voz', { ...VOZ_DE_FABRICA, clave: '', quitar_clave: true });
  await entrar(page);
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
  await page.getByRole('button', { name: `Preguntarle a ${VOZ_DE_FABRICA.nombre || 'Eco'}` }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await eco.getByRole('searchbox', { name: 'Buscar un recorrido' }).fill('agen');
  await eco.locator('[data-recorrido="agenda"]').click();
  const panel = page.locator('[data-eco-recorrido="agenda"] [data-eco-panel]');
  await expect(panel.getByRole('button', { name: 'Empezar', exact: true })).toBeVisible();
  const voz = panel.getByRole('button', { name: 'Leer en voz alta' });
  if ((await voz.getAttribute('aria-pressed')) === 'true') await voz.click();
  await page.waitForTimeout(1200);
  const callada = await mayor(page, 8);
  const audio = page.waitForResponse((r) => r.url().includes('/dichos/') && r.ok());
  await voz.click();
  await audio;
  const suena = await mayor(page, 30);
  expect(suena).toBeGreaterThan(callada + 12);
  await voz.click();
  await page.waitForTimeout(1200);
  expect(await mayor(page, 8)).toBeLessThan(callada + 6);
});
