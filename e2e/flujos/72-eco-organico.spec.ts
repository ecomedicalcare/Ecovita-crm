/**
 * Flujo 72 · eco-17 (Carlos, 28-dic-2026): Eco contesta desde la esfera escribiendo lo que dice y pasa al chat solo si hay pasos u
 * opciones; enseña todo lo que se le puede preguntar; tocar un espacio vacío lo cierra, y su icono es la misma esfera. Datos FICTICIOS.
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
const escribir = async (page: Page, t: string) => { await page.getByRole('textbox', { name: 'Escribe tu pregunta' }).fill(t); await page.keyboard.press('Enter'); };

test('contesta en la esfera, escribiendo; con pasos pasa al chat', async ({ page }) => {
  await preparar(page);
  const eco = await abrir(page), dicho = eco.locator('[data-eco-dicho]');
  await eco.getByRole('button', { name: 'Leer en voz alta' }).click();
  await escribir(page, 'ocultar los montos');
  await expect(dicho).toContainText('ocultar los montos');
  await expect(dicho).toContainText('Modo privado');
  await expect(eco.getByRole('radio', { name: 'Esfera' })).toBeChecked();
  // Se va escribiendo: al principio hay palabras sin salir, y al final no queda ninguna
  const faltan = () => dicho.locator('.opacity-0').count();
  expect(await faltan()).toBeGreaterThan(0);
  await expect.poll(faltan).toBe(0);
  await expect(dicho.getByRole('button', { name: 'Abrir el Dashboard' })).toBeVisible();
  // Tocar la esfera vuelve a empezar
  await eco.getByRole('button', { name: '¿En qué me ayudas?' }).click();
  await expect(dicho).toHaveCount(0);
  // El caso de Carlos: tiene pasos, así que sale el chat y dice dónde se hace
  await escribir(page, 'como se hace un reporte medico');
  await expect(eco.getByRole('radio', { name: 'Chat' })).toBeChecked();
  const turno = eco.locator('[data-turno]').last();
  await expect(turno.getByRole('heading', { name: 'Hacer un informe médico' })).toBeVisible();
  await expect(turno.getByRole('listitem').first()).toContainText('En PACS pulsa Nuevo estudio');
  await turno.getByRole('button', { name: 'Nuevo estudio', exact: true }).click();
  await expect(page).toHaveURL(/\/pacs\/nuevo$/);
});

test('la lista de todo lo que se puede preguntar: se busca y se toca', async ({ page }) => {
  await preparar(page);
  const eco = await abrir(page);
  await eco.getByRole('button', { name: 'Todas las preguntas' }).click();
  await expect(eco.getByRole('heading', { name: 'Todo lo que me puedes preguntar' })).toBeFocused();
  expect(await eco.locator('[data-pregunta]').count()).toBeGreaterThan(150);
  await eco.getByRole('searchbox', { name: 'Buscar una pregunta' }).fill('reporte medico');
  await eco.locator('[data-pregunta="pacs.informe"]').click();
  await expect(eco.locator('[data-turno]').last()).toContainText('Hacer un informe médico');
});

test('quien no es administrador solo ve las suyas', async ({ page }) => {
  await preparar(page, 'e2e-medico');
  const eco = await abrir(page);
  await eco.getByRole('button', { name: 'Todas las preguntas' }).click();
  await expect(eco.locator('[data-pregunta]').first()).toBeVisible();
  await expect(eco.locator('[data-pregunta="basedatos.respaldo"]')).toHaveCount(0);
});

test('tocar un espacio vacío cierra a Eco; tocar un dato o con algo escrito, no', async ({ page }) => {
  await preparar(page);
  let eco = await abrir(page);
  await expect(eco.locator('[data-clave]').first()).toBeVisible();
  await page.waitForTimeout(800);
  const vacio = async () => { const c = (await eco.getByText('Lo que escribes o dices no sale de Ecognia.').boundingBox())!; await page.mouse.click(8, c.y - 200); };
  await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).fill('algo');
  await vacio();
  await expect(eco).toBeVisible();
  await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).fill('');
  await eco.getByText('Lo que escribes o dices no sale de Ecognia.').click();
  await expect(eco).toBeVisible();
  await vacio();
  await expect(eco).toBeHidden();
  // Entre la pregunta y la respuesta tampoco hay un vacío
  eco = await abrir(page);
  await escribir(page, 'como leo el panel');
  const dicho = eco.locator('[data-eco-dicho]');
  await expect(dicho).toContainText('Arriba eliges el período');
  await page.waitForTimeout(800);
  const c = (await dicho.locator('p').last().boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y - 3);
  await expect(eco).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(eco).toBeHidden();
  // En el chat, el texto de una respuesta no es un vacío; lo que la rodea, sí
  eco = await abrir(page);
  await escribir(page, 'como creo una cita');
  await eco.locator('[data-turno] li').first().click();
  await expect(eco).toBeVisible();
  await page.waitForTimeout(800);
  await vacio();
  await expect(eco).toBeHidden();
});

for (const [equipo, width, height] of [['computadora', 1280, 768], ['celular', 390, 844]] as const)
  test(`tocar fuera del recorrido lo cierra, sin tocar lo de atrás (${equipo})`, async ({ page }) => {
    await preparar(page);
    await page.setViewportSize({ width, height });
    await page.goto('/agenda');
    await expect(page.locator('.eco-flotante')).toBeVisible();
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('eco:asistente', { detail: { recorrido: 'agenda' } })));
    const capa = page.locator('[data-eco-recorrido="agenda"]');
    await capa.getByRole('button', { name: 'Empezar', exact: true }).click();
    await expect(capa.getByText('Paso 1 de 8', { exact: true })).toBeVisible();
    await page.waitForTimeout(600);
    // Dentro no se cierra
    await capa.getByText('Paso 1 de 8', { exact: true }).click();
    await expect(capa).toBeVisible();
    const luz = (await capa.locator('.eco-foco').boundingBox())!;
    await page.mouse.click(luz.x + luz.width / 2, luz.y + luz.height / 2);
    await expect(capa).toHaveCount(0);
    // «Nueva cita» estaba iluminado: el toque solo cerró
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/agenda$/);
  });

test('el icono es la esfera de red en todos lados', async ({ page }) => {
  await preparar(page);
  // eco-19 (Carlos, 29-dic-2026: «que el icono se vea sin fondo atrás»): la red se dibuja, pero las esquinas del lienzo quedan
  // transparentes; antes un cristal oscuro llenaba todo el círculo
  const pintada = (s: string) => page.locator(s).first().evaluate((n) => {
    const c = n as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! > 40) k++;
    const borde = d[(Math.round(c.height * 0.02) * c.width + Math.round(c.width * 0.5)) * 4 + 3]!;
    return { red: k / (c.width * c.height), borde };
  });
  await expect.poll(async () => (await pintada('.eco-flotante [data-eco-red]')).red).toBeGreaterThan(0.05);
  expect((await pintada('.eco-flotante [data-eco-red]')).borde).toBeLessThan(20);
  await page.goto('/configuracion/inteligencia?s=asistente');
  await page.getByRole('tab', { name: 'Voz y nombre' }).click();
  await expect(page.locator('main .eco-orbe [data-eco-red]').first()).toBeAttached();
});
