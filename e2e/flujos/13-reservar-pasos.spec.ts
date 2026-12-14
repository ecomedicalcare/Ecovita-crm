/**
 * res-7 · Reserva pública (/reservar) en tres pasos con la barra por tramos: «Paso N de 3», el tramo del paso abierto se
 * llena en vivo con lo hecho dentro del paso y «X % completado» lo dice en número; los tramos hechos son botones que
 * vuelven a su paso y los de adelante no se pueden tocar. No se envía la reserva (no se crea ninguna cita).
 * Datos FICTICIOS: el servicio se crea por la API del usuario e2e y se manda a la papelera al terminar.
 */
import { expect, test, type Page } from '@playwright/test';
import { sesion } from './api';

const sufijo = Date.now().toString().slice(-6);
const NOMBRE = `Sonografía de pasos ficticia ${sufijo}`;
let id = 0;

test.beforeAll(async ({ request }) => {
  const s = await sesion(request);
  const categoria = await s.enviar('items/guardar_categoria', { nombre: `Pasos E2E ${sufijo}`, tipo_item: 'servicio' });
  const unidad = await s.enviar('items/guardar_unidad', { nombre: `Estudio pasos ${sufijo}`, abreviatura: 'est' });
  const r = await s.enviar('items/guardar', {
    nombre: NOMBRE,
    tipo_item: 'servicio',
    categoria_id: categoria.id,
    unidad_id: unidad.id,
    precio: 1500,
    duracion_minutos: 30,
    web_visible: true,
    web_categoria: 'Pasos E2E',
    web_destacado: false,
    web_preparacion: '',
  });
  expect(r.id, JSON.stringify(r)).toBeGreaterThan(0);
  id = r.id;
});

test.afterAll(async ({ request }) => {
  if (!id) return;
  const s = await sesion(request);
  await s.enviar('items/eliminar', { ids: [id], motivo: 'Limpieza de la prueba e2e de los pasos de reservar' });
});

const barra = (page: Page) => page.getByRole('navigation', { name: 'Pasos de la reserva' });
/** El paso abierto y el porcentaje que dice la barra. */
async function enPaso(page: Page, n: number, nombre: string, pct: number) {
  const b = barra(page);
  // El texto junta «Paso», el número y «de 3» sin espacios en el DOM (los separa el gap): se compara sin espacios
  await expect(b).toContainText(new RegExp(`Paso\\s*${n}\\s*de 3`));
  await expect(b).toContainText(nombre);
  await expect(b).toContainText(`${pct} % completado`);
  await expect(b.getByRole('listitem').nth(n - 1)).toHaveAttribute('aria-current', 'step');
}
const tramo = (page: Page, nombre: string) =>
  barra(page).getByRole('button', { name: new RegExp(`^${nombre}( \\(|$)`) });
const porcentaje = async (page: Page) =>
  Number(
    (
      await barra(page)
        .getByText(/completado/)
        .innerText()
    ).match(/(\d+) %/)?.[1],
  );

test('tres pasos: la barra se llena en vivo y los tramos hechos vuelven atrás', async ({ page }) => {
  await page.goto('/reservar');
  const h1 = page.getByRole('heading', { level: 1 });

  // Paso 1: nada elegido, 0 %; los tramos de adelante no se pueden tocar
  await enPaso(page, 1, 'Servicio', 0);
  await expect(h1).toHaveText('¿Qué servicio necesita?');
  await expect(tramo(page, 'Día y hora')).toBeDisabled();
  await expect(tramo(page, 'Sus datos')).toBeDisabled();

  // Al tocar el servicio pasa al día y la hora; el paso abre con el primer día con turnos elegido: (1 + ½) / 3 = 50 %
  const buscar = page.getByRole('searchbox', { name: 'Buscar servicio' });
  if (await buscar.isVisible()) await buscar.fill(NOMBRE);
  await page.getByRole('radio', { name: new RegExp(NOMBRE) }).click();
  await expect(h1).toHaveText('¿Qué día le queda mejor?');
  await expect(page).toHaveURL(/paso=2/);
  await enPaso(page, 2, 'Día y hora', 50);
  await expect(page.getByRole('group', { name: 'Día' }).locator('[aria-pressed="true"]')).toHaveCount(1);

  // Con la hora el tramo queda lleno: 2 / 3 = 67 %
  await page
    .getByRole('radiogroup', { name: /^Horas de la/ })
    .first()
    .getByRole('radio')
    .first()
    .click();
  await enPaso(page, 2, 'Día y hora', 67);
  await expect(tramo(page, 'Sus datos')).toBeDisabled();

  // Paso 3: empieza en 67 % y sube mientras se escriben los datos, sin llegar a 100 con lo que falta
  await page
    .getByRole('button', { name: /^Continuar/ })
    .first()
    .click();
  await expect(h1).toHaveText('¿Quién viene a la cita?');
  await enPaso(page, 3, 'Sus datos', 67);
  await page.locator('input[data-campo="nombres"]').fill('Ana María');
  await page.locator('input[data-campo="apellidos"]').fill('Pérez Ficticia');
  await expect.poll(() => porcentaje(page)).toBeGreaterThan(67);
  expect(await porcentaje(page)).toBeLessThan(100);

  // El tramo hecho «Día y hora» vuelve a su paso con lo elegido intacto (67 %)
  await tramo(page, 'Día y hora').click();
  await expect(h1).toHaveText('¿Qué día le queda mejor?');
  await enPaso(page, 2, 'Día y hora', 67);
  await expect(page.getByRole('radio', { checked: true }).first()).toBeVisible();

  // Y «Servicio» vuelve al primero (33 %); desde ahí «Sus datos» ya no es un tramo hecho
  await tramo(page, 'Servicio').click();
  await expect(h1).toHaveText('¿Qué servicio necesita?');
  await enPaso(page, 1, 'Servicio', 33);
  await expect(tramo(page, 'Sus datos')).toBeDisabled();

  // El «Atrás» del navegador también camina por los pasos (el número va en la URL)
  await page.goBack();
  await expect(h1).toHaveText('¿Qué día le queda mejor?');
  await enPaso(page, 2, 'Día y hora', 67);
});

test('entrar directo al paso 3 sin elegir nada devuelve al paso 1 (0 %)', async ({ page }) => {
  await page.goto('/reservar?paso=3');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Qué servicio necesita?');
  await enPaso(page, 1, 'Servicio', 0);
  await expect(page).not.toHaveURL(/paso=3/);
});
