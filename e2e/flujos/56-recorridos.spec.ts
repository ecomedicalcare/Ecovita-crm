/**
 * Flujo 56 · eco-3: elegir un módulo y Eco lo enseña en su propia pantalla. Comprueba que cada recorrido encuentra lo que
 * señala (si un módulo cambia de nombre un botón, aquí se ve), que respeta los permisos y que no toca nada (solo anota por dónde va, eco-11). Datos FICTICIOS.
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

test('en pantalla grande: el panel con el desglose, tocar una parte y pasar a otro módulo', async ({ page }) => {
  const escrituras: string[] = [];
  await preparar(page);
  const eco = await elegir(page);
  page.on('request', (r) => { if (r.method() !== 'GET' && !/\/auth\/|\/eco\/recorrido$/.test(r.url())) escrituras.push(r.url()); });
  await eco.getByRole('searchbox', { name: 'Buscar un recorrido' }).fill('agen');
  await eco.locator('[data-recorrido="agenda"]').click();
  const panel = page.locator('[data-eco-recorrido="agenda"] [data-eco-panel]'), partes = panel.getByRole('list', { name: 'Partes de Agenda' });
  await expect(partes.getByRole('listitem')).toHaveCount(8);
  await expect(page).toHaveURL(/\/agenda/);
  await panel.getByRole('button', { name: 'Empezar', exact: true }).click();
  await expect(panel.locator('[aria-current="step"]')).toContainText('Nueva cita');
  await page.keyboard.press('ArrowRight');
  await expect(panel.locator('[aria-current="step"]')).toContainText('Las vistas');
  await page.keyboard.press('ArrowRight');
  // Tocar cualquier parte la ilumina, y la pantalla se corrió: la luz nunca queda debajo del panel
  await partes.getByRole('button', { name: /Filtros/ }).click();
  await expect(panel.getByText('Paso 4 de 8', { exact: true })).toBeVisible();
  const luz = (await page.locator('.eco-foco').boundingBox())!, orilla = (await panel.boundingBox())!.x;
  expect(luz.x + luz.width).toBeLessThanOrEqual(orilla);
  for (let i = 4; i <= 8; i++) await panel.getByRole('button', { name: /^(Siguiente|Listo)$/ }).click();
  await expect(panel.getByText('Listo. ¿Te sirvió?')).toBeVisible();
  // Otro módulo, sin salir del panel
  await panel.getByRole('button', { name: 'Todos los recorridos' }).click();
  await expect(panel.getByRole('button', { name: /^Agenda.*Ya lo viste/ })).toBeVisible();
  await panel.getByRole('button', { name: 'Tareas', exact: true }).click();
  await expect(page).toHaveURL(/\/tareas/);
  await expect(page.getByRole('list', { name: 'Partes de Tareas' })).toBeVisible();
  expect(escrituras).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-eco-recorrido]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Preguntarle a Eco' })).toBeFocused();
});

test('girar la tablet, la lista abierta y las cifras: nada queda fuera ni cortado', async ({ page }) => {
  test.setTimeout(90_000);
  await preparar(page);
  await page.setViewportSize({ width: 1180, height: 820 });
  await (await elegir(page)).locator('[data-recorrido="contabilidad"]').click();
  const capa = page.locator('[data-eco-recorrido="contabilidad"]'), luz = capa.locator('.eco-foco');
  await capa.getByRole('list', { name: 'Partes de Contabilidad' }).getByRole('button', { name: /Últimos asientos/ }).click();
  const seVe = (alto: number) => expect.poll(async () => { const c = await luz.boundingBox(); return !!c && c.height > 20 && c.y >= 0 && c.y + c.height <= alto; }).toBe(true);
  await seVe(820);
  // De panel a tarjeta con la lista abierta: vuelve al paso, con luz, botones a la vista y flechas
  await capa.getByRole('button', { name: 'Todos los recorridos' }).click();
  await expect(capa.locator('[data-eco-foco]')).toBeFocused();
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(capa.getByRole('button', { name: 'Listo' })).toBeInViewport({ ratio: 1 });
  await seVe(1180);
  await page.keyboard.press('ArrowLeft');
  await expect(capa.getByText('Paso 4 de 5')).toBeVisible();
  // Celular acostado: la cabecera se va con la página y la luz no se corta
  await page.setViewportSize({ width: 844, height: 390 });
  await seVe(390);
  await page.setViewportSize({ width: 1280, height: 768 });
  await expect(capa.locator('[data-eco-panel]')).toBeVisible();
  // Escape en la lista vuelve al módulo, no cierra
  await capa.getByRole('button', { name: 'Todos los recorridos' }).click();
  await capa.getByRole('searchbox').fill('zzz');
  await page.keyboard.press('Escape');
  await expect(capa.getByText('Paso 4 de 5', { exact: true })).toBeVisible();
  await capa.getByRole('button', { name: 'Todos los recorridos' }).click();
  await capa.locator('[data-recorrido="facturacion"]').click();
  await expect(page.locator('[data-eco-recorrido="facturacion"] ol')).toBeVisible();
  await expect.poll(() => page.locator('.ck-pulsod__big').evaluateAll((l) => l.length > 0 && l.every((e) => e.scrollWidth <= e.clientWidth))).toBe(true);
});

test('las preguntas del módulo, al pie del desglose, se contestan al abrir a Eco', async ({ page }) => {
  await preparar(page);
  await (await elegir(page)).locator('[data-recorrido="agenda"]').click();
  await page.getByRole('list', { name: 'Preguntas de Agenda' }).getByRole('button', { name: 'Crear una cita' }).click();
  await expect(page.getByRole('dialog', { name: 'Eco' }).getByText('Pulsa Nueva cita', { exact: false })).toBeVisible();
});

test('en el celular: la tarjeta con las partes, paso a paso', async ({ page }) => {
  await preparar(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.dispatchEvent(new Event('eco:asistente')));
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await eco.locator('[data-recorrido="agenda"]').click();
  const paso = page.locator('[data-eco-recorrido="agenda"]');
  await expect(paso.locator('[data-eco-panel]')).toHaveCount(0);
  await paso.getByRole('button', { name: '7. Recordatorios' }).click();
  await expect(paso.getByText('Paso 7 de 8')).toBeVisible();
  await expect(paso.getByRole('heading', { name: 'Recordatorios' })).toBeFocused();
  await paso.getByRole('button', { name: 'Atrás' }).click();
  await expect(paso.getByRole('heading', { name: 'Lista de espera' })).toBeVisible();
  // Terminado es verlas todas: desde la primera
  for (let i = 6; i > 1; i--) await paso.getByRole('button', { name: 'Atrás' }).click();
  for (let i = 1; i <= 8; i++) await paso.getByRole('button', { name: /^(Siguiente|Listo)$/ }).click();
  await expect(paso.getByRole('heading', { name: 'Listo. ¿Te sirvió?' })).toBeVisible();
  await paso.getByRole('button', { name: 'Otro recorrido' }).click();
  await expect(eco.getByRole('button', { name: /^Agenda.*Ya lo viste/ })).toBeVisible();
});

// Los 56 en grupos independientes, para poder correrlos a la vez
const GRUPOS = 6;
for (let g = 1; g <= GRUPOS; g++) {
  test(`cada recorrido abre su pantalla y encuentra qué enseñar (grupo ${g} de ${GRUPOS})`, async ({ page }) => {
    test.setTimeout(150_000);
    await preparar(page);
    const mal: string[] = [];
    for (const clave of CLAVES_RECORRIDO.filter((_, i) => i % GRUPOS === g - 1)) {
      const eco = await elegir(page), boton = eco.locator(`[data-recorrido="${clave}"]`);
      if (!(await boton.count())) { mal.push(`${clave}: no sale en la lista`); await page.keyboard.press('Escape'); continue; }
      await boton.click();
      const paso = page.locator(`[data-eco-recorrido="${clave}"]`);
      await expect(paso.getByRole('button', { name: /^(Empezar|Terminar)$/ }), clave).toBeVisible({ timeout: 15_000 });
      if (await paso.getByRole('button', { name: 'Empezar', exact: true }).count()) {
        await paso.getByRole('button', { name: 'Empezar', exact: true }).click();
        if (!/Paso 1 de ([2-9]|\d\d)/.test(await paso.innerText())) mal.push(`${clave}: ${await paso.innerText()}`);
      } else mal.push(`${clave}: no encontró nada`);
      await page.keyboard.press('Escape');
      await expect(paso).toHaveCount(0);
      // El punto de venta no lleva el botón de Eco: el recorrido se da ahí y se sigue desde otra pantalla
      if (clave === 'pos') { await expect(page).toHaveURL(/\/pos$/); await page.goto('/agenda'); }
    }
    expect(mal).toEqual([]);
  });
}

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
  await expect(paso.getByText('Paso 1 de 7', { exact: true })).toBeVisible();
  await paso.getByRole('list', { name: 'Partes de Inventario' }).getByRole('button', { name: /Buscar/ }).click();
  // La cabecera también tiene un «Buscar…»: la luz va en el del módulo
  await expect.poll(async () => (await paso.locator('.eco-foco').boundingBox())!.y).toBeGreaterThan(60);
  // Apagar la voz (viene encendida, eco-15) no mueve de paso, y la rueda no se lleva la pantalla
  await paso.getByRole('button', { name: 'Leer en voz alta' }).click();
  await expect(paso.locator('[aria-current="step"]')).toContainText('Buscar');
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

test('desde Canales, el recorrido de Comunicación vuelve a la bandeja y encuentra sus partes', async ({ page }) => {
  await preparar(page);
  await page.goto('/comunicacion?s=canales');
  const eco = await elegir(page);
  await eco.getByRole('searchbox', { name: 'Buscar un recorrido' }).fill('comunic');
  await eco.locator('[data-recorrido="conversaciones"]').click();
  await expect(page.getByRole('list', { name: 'Partes de Comunicación' }).getByRole('listitem')).toHaveCount(3);
  await expect(page).toHaveURL(/\/comunicacion$/);
});
