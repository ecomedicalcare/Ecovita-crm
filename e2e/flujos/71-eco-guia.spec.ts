/**
 * Flujo 71 · eco-15: Eco saluda en vez de recitar el estado, la voz viene encendida y se recuerda si se apaga, la esfera sale de su
 * centro y guía el recorrido, y un «No» le llega de verdad al superadministrador en su campanita. Datos FICTICIOS.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar } from './api';

const preparar = async (page: Page, usuario?: string) => {
  await entrar(page, usuario);
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
};
const abrir = async (page: Page) => {
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  return page.getByRole('dialog', { name: 'Eco' });
};

test('saluda y pregunta; al tocar la esfera pregunta en qué ayuda, sin cifras, y la voz apagada se recuerda', async ({ page }) => {
  await preparar(page);
  const eco = await abrir(page), voz = eco.getByRole('button', { name: 'Leer en voz alta' }), frase = eco.locator('[data-eco-frase]');
  await expect(frase).toContainText('?');
  await expect(frase).not.toContainText(/citas|pesos|facturas/);
  await expect(voz).toHaveAttribute('aria-pressed', 'true');
  await voz.click();
  await expect(voz).toHaveAttribute('aria-pressed', 'false');
  const saludo = (await frase.textContent())!;
  const vistas = new Set([saludo]), hueco = eco.getByRole('button', { name: '¿En qué me ayudas?' });
  for (let i = 0; i < 3; i++) {
    await hueco.click();
    await expect.poll(async () => vistas.has((await frase.textContent())!)).toBe(false);
    const dice = (await frase.textContent())!;
    expect(dice).not.toMatch(/\d|peso|cita|factura/);
    vistas.add(dice);
  }
  await page.reload();
  await expect((await abrir(page)).getByRole('button', { name: 'Leer en voz alta' })).toHaveAttribute('aria-pressed', 'false');
});

test('al abrir, la esfera sale de su botón y cruza al centro; al cerrar regresa a él', async ({ page }) => {
  await preparar(page);
  const boton = page.locator('.eco-flotante');
  await expect(boton).toBeVisible();
  const b = (await boton.boundingBox())!, casa = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  // El telón se abre y se cierra desde el botón: ahí empieza y termina la esfera
  const telon = () => page.locator('.eco-noche').evaluate((n) => ({ x: parseFloat(n.style.getPropertyValue('--eco-x')), y: parseFloat(n.style.getPropertyValue('--eco-y')) }));
  const cerca = (o: { x: number; y: number }) => Math.hypot(o.x - casa.x, o.y - casa.y);
  await boton.click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  expect(cerca(await telon())).toBeLessThan(12);
  // La luz del lienzo: primero junto al botón, después en el centro
  const luz = (px: number, py: number) => page.locator('.eco-noche canvas').first().evaluate((n, [x, y]) => {
    const c = n as HTMLCanvasElement, k = c.width / c.getBoundingClientRect().width;
    return c.getContext('2d')!.getImageData(Math.round(x! * k), Math.round(y! * k), 1, 1).data[3]!;
  }, [px, py]);
  const h = (await eco.getByRole('button', { name: '¿En qué me ayudas?' }).boundingBox())!;
  await expect.poll(() => luz(h.x + h.width / 2, h.y + h.height / 2)).toBeGreaterThan(60);
  await expect.poll(() => luz(casa.x, casa.y)).toBeLessThan(20);
  await eco.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(eco).toBeHidden();
  await expect(boton).toBeFocused();
  // Se puede volver a abrir enseguida
  await boton.click();
  await expect(eco.locator('[data-eco-frase]')).toContainText('?');
});

test('la esfera guía el recorrido y un «No» avisa al superadministrador', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const otra = await browser.newContext({ locale: 'es-DO', timezoneId: 'America/Santo_Domingo' }), p = await otra.newPage();
  await preparar(p, 'e2e-medico');
  const eco = await abrir(p);
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await eco.locator('[data-recorrido="consultorio"]').click();
  // Una sola esfera, en su lienzo; la de su botón queda vacía mientras anda fuera
  await expect(p.locator('[data-eco-viajera]')).toHaveCount(1);
  await expect(p.locator('.eco-boton .eco-orbe').first()).toHaveCSS('opacity', '0');
  const panel = p.locator('[data-eco-recorrido="consultorio"]'), pregunta = panel.getByRole('group', { name: '¿Te sirvió este recorrido?' });
  await panel.getByRole('button', { name: 'Empezar', exact: true }).click();
  for (let i = 0; i < 20 && !(await pregunta.count()); i++) await panel.getByRole('button', { name: /^(Siguiente|Listo)$/ }).click();
  await expect(panel.getByText('Listo. ¿Te sirvió?')).toBeVisible();
  await pregunta.getByRole('button', { name: 'No', exact: true }).click();
  await expect(panel.getByText('administrador', { exact: false })).toBeVisible();
  await expect(pregunta).toHaveCount(0);
  await panel.getByRole('button', { name: 'Salir del recorrido' }).click();
  await expect(p.locator('[data-eco-viajera]')).toHaveCount(0);
  await expect(p.locator('.eco-boton .eco-orbe').first()).toHaveCSS('opacity', '1');
  await otra.close();

  await preparar(page);
  await page.getByRole('button', { name: 'Ver notificaciones' }).click();
  const aviso = page.getByText('no le sirvió el recorrido «Consultorio»', { exact: false }).first();
  await expect(aviso).toBeVisible();
  await aviso.click();
  await expect(page.getByRole('heading', { name: 'Quién los terminó' })).toBeVisible();
  // Visto ahí, se apaga
  await page.reload();
  await page.getByRole('button', { name: 'Ver notificaciones' }).click();
  await expect(page.getByText('no le sirvió el recorrido «Consultorio»', { exact: false })).toHaveCount(0);
});

test('con movimiento reducido no vuela: una sola esfera, quieta en la tarjeta, sin copias al cambiar de paso', async ({ browser }) => {
  const c = await browser.newContext({ locale: 'es-DO', timezoneId: 'America/Santo_Domingo', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } }), page = await c.newPage();
  await preparar(page);
  // Por su botón: si está a la vista, la página ya lo escucha
  await page.locator('.eco-flotante').click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await eco.locator('[data-recorrido="agenda"]').click();
  const paso = page.locator('[data-eco-recorrido="agenda"]');
  await paso.getByRole('button', { name: 'Empezar', exact: true }).click();
  await page.waitForTimeout(2800);
  for (let i = 0; i < 4; i++) { await paso.getByRole('button', { name: 'Siguiente' }).click(); await page.waitForTimeout(500); }
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(500);
  // Lo pintado cae todo junto al hueco de la tarjeta
  const { dentro, fuera } = await page.evaluate(() => {
    const v = document.querySelector<HTMLCanvasElement>('[data-eco-viajera]')!, d = v.width / innerWidth, b = document.querySelector('[data-eco-ancla]')!.getBoundingClientRect(), { data } = v.getContext('2d')!.getImageData(0, 0, v.width, v.height), r = { dentro: 0, fuera: 0 };
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 40) { const p = (i - 3) / 4, x = (p % v.width) / d - b.x - b.width / 2, y = Math.floor(p / v.width) / d - b.y - b.height / 2; r[Math.hypot(x, y) < 60 ? 'dentro' : 'fuera']++; }
    return r;
  });
  expect(dentro).toBeGreaterThan(50);
  expect(fuera).toBe(0);
  await c.close();
});
