/**
 * Flujo 67 · eco-12: la esfera a gusto de la clínica, el saludo con horario y lo que cada persona cambia para sí misma.
 * Deja todo como estaba. Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { ASPECTO_DE_FABRICA, PERSONAL_DE_FABRICA } from '@ecovita/shared';
import { entrar, sesion } from './api';

const irA = async (page: import('@playwright/test').Page) => {
  await entrar(page);
  const b = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(b, () => b.click());
};

test.afterEach(async ({ request }) => {
  const s = await sesion(request);
  await s.enviar('eco/admin/aspecto', ASPECTO_DE_FABRICA);
  await s.enviar('eco/mio', PERSONAL_DE_FABRICA);
});

test('la esfera cambia de color, estilo y tamaño, con su muestra, y toda la página la viste', async ({ page }) => {
  test.setTimeout(60_000);
  await irA(page);
  await page.goto('/configuracion/inteligencia?s=asistente');
  await page.getByRole('tab', { name: 'Esfera y saludo' }).click();
  const colores = page.getByRole('radiogroup', { name: 'Color de la esfera' });
  await expect(colores.getByRole('radio', { name: 'El de su personalidad' })).toBeChecked();
  await colores.getByRole('radio', { name: 'Coral' }).click();
  await page.getByRole('radio', { name: 'Anillos' }).click();
  await page.getByRole('radio', { name: 'Grande' }).click();
  // La muestra ya cambió; la página, no
  await expect(page.locator('form [data-eco-estilo="anillos"][data-eco-color="coral"]')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-eco-color', 'ecognia');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Guardado. Los demás equipos lo ven en unos minutos.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-eco-color', 'coral');
  // Con la página vestida, la muestra sigue mandando en lo suyo: mediana y red otra vez, sin heredar nada
  await page.getByRole('radio', { name: /^Red/ }).click();
  await page.getByRole('radio', { name: 'Mediana' }).click();
  const muestra = page.locator('form [data-eco-estilo="red"][data-eco-tamano="mediana"]');
  await expect(muestra).toBeVisible();
  expect(await muestra.evaluate((n) => { const s = getComputedStyle(n); return [s.getPropertyValue('--eco-tam').trim(), s.getPropertyValue('--eco-gira').trim()]; })).toEqual(['1', 'none']);
  await page.goto('/pacientes');
  const boton = page.locator('.eco-flotante');
  await expect(boton).toBeVisible();
  expect((await boton.boundingBox())!.width).toBe(72);
});

test('el saludo no se guarda al revés ni sin días', async ({ page, request }) => {
  await irA(page);
  await page.goto('/configuracion/inteligencia?s=asistente');
  await page.getByRole('tab', { name: 'Esfera y saludo' }).click();
  await page.getByRole('combobox', { name: 'Desde' }).click();
  await page.getByRole('option', { name: '8:00 a. m.' }).click();
  await page.getByRole('combobox', { name: 'Hasta' }).click();
  await page.getByRole('option', { name: '7:00 a. m.' }).click();
  await expect(page.getByText('Termina antes de empezar.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Datos inválidos')).toBeHidden();
  const s = await sesion(request), r = await s.enviar('eco/admin/aspecto', { ...ASPECTO_DE_FABRICA, saludo: { ...ASPECTO_DE_FABRICA.saludo, dias: [] } }).catch((e: Error) => e);
  expect(JSON.stringify(r instanceof Error ? r.message : r)).toContain('Marca al menos un día');
});

test('cada quien silencia la voz y oculta su esfera, solo para sí, si la clínica lo permite', async ({ page, request }) => {
  test.setTimeout(60_000);
  await irA(page);
  await page.goto('/pacientes');
  await page.locator('.eco-flotante').click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await expect(eco.getByRole('button', { name: 'Leer en voz alta' })).toHaveAttribute('aria-pressed', 'true');
  await eco.getByRole('button', { name: 'Ajustar a Eco a tu manera' }).click();
  const mio = page.getByRole('dialog', { name: 'Eco a tu manera' });
  await mio.getByText('Silenciar la voz').click();
  await expect(mio.getByRole('checkbox', { name: 'Silenciar la voz' })).toBeChecked();
  await mio.getByRole('combobox', { name: 'En la computadora' }).click();
  await page.getByRole('option', { name: 'Oculta', exact: true }).click();
  await mio.getByRole('button', { name: 'Guardar' }).click();
  await expect(mio).toBeHidden();
  // Sin botón de voz y callada: nada queda sonando sin manera de pararlo
  await expect(eco.getByRole('button', { name: /en voz alta|Silenciar/ })).toBeHidden();
  expect(await page.evaluate(() => speechSynthesis.speaking || [...document.querySelectorAll('audio')].some((a) => !a.paused))).toBe(false);
  await eco.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(eco).toBeHidden();
  await expect(page.locator('.eco-flotante')).toBeHidden();

  // A la otra persona no le cambió nada; y si la clínica lo quita, vuelve lo de la clínica
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico');
  expect(await medico.leer('eco/identidad')).toMatchObject({ callada: false, sitio: { computadora: 'abajo' } });
  await s.enviar('eco/admin/aspecto', { ...ASPECTO_DE_FABRICA, personal: false });
  expect(await s.leer('eco/identidad')).toMatchObject({ callada: false, personal: false, sitio: { computadora: 'abajo' } });
  await page.reload();
  await expect(page.locator('.eco-flotante')).toBeVisible();
  await s.enviar('eco/admin/aspecto', ASPECTO_DE_FABRICA);
});
