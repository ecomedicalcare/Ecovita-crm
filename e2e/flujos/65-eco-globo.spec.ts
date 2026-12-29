/**
 * Flujo 65 · eco-10: el globito de Eco y dónde vive su esfera. Se elige por equipo en Configuraciones, sale solo con los mensajes
 * de la clínica (a quien le tocan), al tocarlo Eco contesta y la X lo calla. En los demás flujos no sale porque
 * la semilla trae los avisos de Eco apagados; este los enciende y lo deja como estaba. Datos FICTICIOS.
 */
import { expect, test, type Page } from '@playwright/test';
import { GLOBO_DE_FABRICA } from '@ecovita/shared';
import { entrar, sesion } from './api';

const globito = (page: Page) => page.getByRole('complementary', { name: 'Mensaje de Eco' });
/** Una persona nueva en el equipo: acepta los términos si salen y cierra el aviso del día. */
const preparar = async (page: Page) => {
  await entrar(page);
  for (const n of ['Acepto los términos', 'Cerrar el aviso']) { const b = page.getByRole('button', { name: n }); await page.addLocatorHandler(b, () => b.click()); }
};

test('la clínica escribe un mensaje, sale en el globito, Eco contesta y la X lo calla', async ({ page, request }) => {
  test.setTimeout(75_000);
  const s = await sesion(request), sufijo = String(Date.now()).slice(-6), texto = `¿Ya sabes usar la lista ${sufijo}?`;
  await s.enviar('eco/ajustar', { encendidos: true });
  // El aviso del día sale cuando quiere y puede quedar detrás de la ventana, donde nadie lo cierra: aquí ya están vistos
  const { novedades } = await s.leer<{ novedades: { tipo: string; clave?: string; valor?: number }[] }>('eco/novedades');
  for (const n of novedades) await s.enviar('eco/visto', n.tipo === 'nuevo' ? { tipo: 'nuevo', clave: n.clave, valor: n.valor } : { tipo: n.tipo });
  try {
    await preparar(page);
    await page.goto('/configuracion/inteligencia?s=asistente');
    await page.getByRole('tab', { name: 'Globito' }).click();
    // Solo los mensajes de la clínica, para saber cuál toca
    await page.getByRole('radio', { name: 'Siempre' }).click();
    for (const n of ['Preguntas que sabe contestar y recorridos', 'Lo que a cada quien le queda por atender']) { await page.getByText(n, { exact: true }).click(); await expect(page.getByRole('checkbox', { name: n })).not.toBeChecked(); }
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Guardado. Los demás equipos lo ven en unos minutos.')).toBeVisible();

    await page.getByRole('button', { name: 'Nuevo mensaje' }).click();
    const modal = page.getByRole('dialog', { name: 'Nuevo mensaje' });
    await modal.getByRole('button', { name: 'Guardar' }).click();
    await expect(modal.getByText('Escribe el mensaje.')).toBeVisible();
    await modal.getByRole('textbox', { name: 'Mensaje' }).fill(texto);
    await modal.getByRole('combobox', { name: 'Al tocarlo' }).click();
    await page.getByRole('option', { name: 'Le hace una pregunta a Eco' }).click();
    await modal.getByRole('textbox', { name: 'Pregunta' }).fill('¿Cómo uso la lista de espera?');
    await modal.getByRole('checkbox', { name: 'Administración' }).click();
    await modal.getByRole('button', { name: 'Guardar' }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByText(texto).first()).toBeVisible();

    // Sale solo, y al tocarlo Eco ya está contestando
    await page.goto('/pacientes');
    await expect(globito(page)).toContainText(texto, { timeout: 20_000 });
    await globito(page).getByRole('button', { name: texto }).click();
    const eco = page.getByRole('dialog', { name: 'Eco' });
    await expect(eco.getByText('Lista de espera').first()).toBeVisible();
    await expect(globito(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(eco).toBeHidden();

    // La X lo calla y el foco queda en la esfera
    await expect(globito(page)).toBeVisible({ timeout: 20_000 });
    await globito(page).getByRole('button', { name: 'Cerrar el mensaje por 15 minutos' }).click();
    await expect(globito(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Preguntarle a Eco' })).toBeFocused();
    await page.reload();
    await page.waitForTimeout(9000);
    await expect(globito(page)).toBeHidden();
  } finally {
    await s.enviar('eco/ajustar', { encendidos: false });
    await s.enviar('eco/admin/globo', GLOBO_DE_FABRICA);
    for (const m of (await s.leer('eco/admin/globo')).mensajes) if (m.texto === texto) await s.enviar('eco/admin/globo_quitar', { id: m.id });
  }
});

test('la esfera vive donde se eligió en cada equipo, y nadie más puede cambiarlo', async ({ page, request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico');
  try {
    await s.enviar('eco/admin/globo', { ...GLOBO_DE_FABRICA, sitio: { computadora: 'cabecera', tablet: 'ambos', celular: 'oculto' } });
    expect((await medico.leer('eco/identidad')).sitio.celular).toBe('oculto');
    await medico.enviar('eco/admin/globo', GLOBO_DE_FABRICA, 403);
    await preparar(page);
    const esferas = () => page.locator('.eco-boton:visible').count(), abajo = page.locator('.eco-flotante');
    for (const [ancho, cuantas, flota] of [[1366, 1, false], [900, 2, true], [390, 0, false]] as const) {
      await page.setViewportSize({ width: ancho, height: 800 });
      await expect.poll(esferas, { message: `a ${ancho} px` }).toBe(cuantas);
      if (flota) await expect(abajo).toBeVisible(); else await expect(abajo).toBeHidden();
    }
    // Un celular acostado sigue siendo celular, aunque pase de 768 px
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(esferas, { message: 'celular acostado' }).toBe(0);
    await page.setViewportSize({ width: 390, height: 800 });
    await s.enviar('eco/admin/globo', GLOBO_DE_FABRICA);
    await page.reload();
    // De fábrica: abajo a la derecha, encima de la barra del celular
    await expect(abajo).toBeVisible();
    const o = (await abajo.boundingBox())!, barra = (await page.getByRole('navigation', { name: 'Navegación inferior' }).boundingBox())!;
    expect(o.y + o.height).toBeLessThanOrEqual(barra.y);
    expect(o.x).toBeGreaterThan(300);
  } finally { await s.enviar('eco/admin/globo', GLOBO_DE_FABRICA); }
});


test('el globito nunca se sale de la pantalla y se va aunque el mouse haya estado encima', async ({ page, request }) => {
  test.setTimeout(75_000);
  const s = await sesion(request);
  const dicho = { id: 'x1', de: 'clinica', texto: '¿Sabes cuántos pacientes nuevos hay este mes y cuántos volvieron? Pregúntamelo cuando quieras.', modulo: null, accion: { tipo: 'nada' } };
  await page.route('**/api/eco/globo', (r) => r.fulfill({ json: { modo: 'emergente', cada: 60, dichos: [dicho] } }));
  try {
    await s.enviar('eco/admin/globo', { ...GLOBO_DE_FABRICA, sitio: { computadora: 'abajo', tablet: 'abajo', celular: 'cabecera' } });
    await preparar(page);
    for (const [width, height] of [[360, 740], [667, 375], [1366, 800]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/pacientes');
      await expect(globito(page)).toBeVisible({ timeout: 20_000 });
      // eco-16: sus ondas salen alrededor de la esfera junto a la que habla
      const o = page.locator('[data-eco-ondas]');
      await expect(o).toHaveCount(1);
      await expect.poll(async () => {
        const w = (await o.boundingBox())!, e = await page.locator('.eco-orbe').evaluateAll((l) => l.map((n) => n.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.x + r.width / 2, r.y + r.height / 2] as const));
        return Math.min(...e.map(([x, y]) => Math.hypot(w.x + w.width / 2 - x, w.y + w.height / 2 - y)));
      }, { message: `ondas a ${width}` }).toBeLessThan(8);
      const c = (await globito(page).boundingBox())!;
      expect(c.x, `a ${width}`).toBeGreaterThanOrEqual(0);
      expect(c.y, `a ${width}`).toBeGreaterThanOrEqual(0);
      expect(c.x + c.width, `a ${width}`).toBeLessThanOrEqual(width);
    }
    // Con el mouse encima se queda; al cambiar de pantalla no se queda pegado
    await globito(page).hover();
    await page.waitForTimeout(9500);
    await expect(globito(page)).toBeVisible();
    await page.evaluate(() => { history.pushState(null, '', '/agenda'); dispatchEvent(new PopStateEvent('popstate')); });
    await expect(globito(page)).toBeHidden();
    await page.mouse.move(400, 300);
    await expect(globito(page)).toBeVisible({ timeout: 20_000 });
    await expect(globito(page)).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('[data-eco-ondas]')).toHaveCount(0);
  } finally { await s.enviar('eco/admin/globo', GLOBO_DE_FABRICA); }
});
