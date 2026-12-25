/**
 * Flujo 56 · eco-3: elegir un módulo y Eco lo enseña en su propia pantalla. Comprueba que cada recorrido encuentra lo que
 * señala (si un módulo cambia de nombre un botón, aquí se ve), que respeta los permisos y que no toca nada. Datos FICTICIOS.
 */
import { expect, test, type Page } from '@playwright/test';
import { CLAVES_RECORRIDO } from '@ecovita/shared';
import { entrar, sesion } from './api';

const preparar = async (page: Page, usuario?: string) => {
  await entrar(page, usuario);
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
};
const elegir = async (page: Page) => {
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await expect(eco.getByRole('heading', { name: '¿Qué módulo quieres recorrer?' })).toBeVisible();
  return eco;
};

test('recorre la Agenda entera, se maneja con el teclado y la deja marcada', async ({ page }) => {
  const escrituras: string[] = [];
  await preparar(page);
  let eco = await elegir(page);
  page.on('request', (r) => { if (r.method() !== 'GET' && !/\/auth\//.test(r.url())) escrituras.push(r.url()); });
  await eco.getByRole('button', { name: 'Agenda', exact: true }).click();
  const paso = page.locator('[data-eco-recorrido="agenda"]');
  await paso.getByRole('button', { name: 'Empezar' }).click();
  await expect(page).toHaveURL(/\/agenda/);
  await expect(paso.getByText('Paso 1 de 8')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(paso.getByRole('heading', { name: 'Las vistas' })).toBeFocused();
  await paso.getByRole('button', { name: 'Atrás' }).click();
  await expect(paso.getByRole('heading', { name: 'Nueva cita' })).toBeVisible();
  for (let i = 0; i < 8; i++) await paso.getByRole('button', { name: /^(Siguiente|Listo)$/ }).click();
  await expect(paso.getByRole('heading', { name: 'Eso es todo' })).toBeVisible();
  await paso.getByRole('button', { name: 'Otro recorrido' }).click();
  eco = page.getByRole('dialog', { name: 'Eco' });
  await expect(eco.getByRole('button', { name: /^Agenda.*Ya lo viste/ })).toBeVisible();
  expect(escrituras).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Preguntarle a Eco' })).toBeFocused();
});

test('cada recorrido abre su pantalla y encuentra qué enseñar', async ({ page }) => {
  test.setTimeout(240_000);
  await preparar(page);
  const mal: string[] = [];
  for (const clave of CLAVES_RECORRIDO) {
    const eco = await elegir(page), boton = eco.locator(`[data-recorrido="${clave}"]`);
    if (!(await boton.count())) { mal.push(`${clave}: no sale en la lista`); await page.keyboard.press('Escape'); continue; }
    await boton.click();
    const paso = page.locator(`[data-eco-recorrido="${clave}"]`);
    await expect(paso.getByRole('button', { name: /Empezar|Terminar/ }), clave).toBeVisible({ timeout: 15_000 });
    if (await paso.getByRole('button', { name: 'Empezar' }).count()) {
      await paso.getByRole('button', { name: 'Empezar' }).click();
      if (!/Paso 1 de ([2-9]|\d\d)/.test(await paso.innerText())) mal.push(`${clave}: ${await paso.innerText()}`);
    } else mal.push(`${clave}: no encontró nada`);
    await page.keyboard.press('Escape');
    await expect(paso).toHaveCount(0);
  }
  expect(mal).toEqual([]);
});

test('sin permiso no sale el recorrido, ni en la lista ni en la respuesta', async ({ page, request }) => {
  const s = await sesion(request, 'e2e-medico'), admin = await sesion(request);
  expect(await admin.enviar('eco/preguntar', { texto: 'recorrido de facturacion' })).toMatchObject({ acciones: [{ tipo: 'recorrido', clave: 'facturacion' }] });
  expect(await s.enviar('eco/preguntar', { texto: 'recorrido de facturacion' })).toMatchObject({ resultado: 'sin_permiso', acciones: [] });
  await preparar(page, 'e2e-medico');
  const eco = await elegir(page);
  await expect(eco.locator('[data-recorrido="consultorio"]')).toBeVisible();
  await expect(eco.locator('[data-recorrido="facturacion"]')).toHaveCount(0);
});

test('señala lo del módulo, espera a que cargue y se cierra si la persona se va', async ({ page }) => {
  await preparar(page);
  // Con internet lento no se queda con lo primero que aparece
  await page.route('**/api/inventario/**', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue().catch(() => undefined); });
  let eco = await elegir(page);
  await eco.locator('[data-recorrido="inventario"]').click();
  const paso = page.locator('[data-eco-recorrido]'), sigue = paso.getByRole('button', { name: /^(Empezar|Siguiente)$/ });
  await sigue.click({ timeout: 15_000 });
  await expect(paso.getByText('Paso 1 de 7')).toBeVisible();
  while (!(await paso.getByRole('heading', { name: 'Buscar' }).count())) await sigue.click();
  // La cabecera también tiene un «Buscar…»: la luz va en el del módulo
  await expect.poll(async () => (await paso.locator('.eco-foco').boundingBox())!.y).toBeGreaterThan(60);
  // Encender la voz no mueve de paso, y la rueda no se lleva la pantalla
  await paso.getByRole('button', { name: 'Leer en voz alta' }).click();
  await expect(paso.getByRole('heading', { name: 'Buscar' })).toBeVisible();
  const y = await page.evaluate(() => scrollY);
  await page.mouse.move(300, 500);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.goBack();
  await expect(paso).toHaveCount(0);
  // Con algo sin guardar, «Seguir editando» devuelve el formulario
  await page.goto('/ventas/nueva');
  await page.getByRole('textbox').first().waitFor();
  await page.locator('main textarea').last().fill('algo sin guardar');
  eco = await elegir(page);
  await eco.locator('[data-recorrido="agenda"]').click();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(paso).toHaveCount(0, { timeout: 5000 });
  await expect(page).toHaveURL(/\/ventas\/nueva/);
});
