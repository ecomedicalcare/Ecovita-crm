/**
 * Flujo 61 · módulo 13 (pantallas pasadas a kit + Tailwind): Contactos y su estado de cuenta, Seguros (ARS), Reportes y
 * Mi perfil › Actividad. Abre cada pantalla como una persona y comprueba título, pestañas, la tabla con filas o su vacío
 * y que el historial pagine de 25 en 25. Solo lee: no crea ni cambia nada. Usuario y datos FICTICIOS (e2e/semilla.sql).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

const preparar = async (page: Page) => {
  await entrar(page);
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
};
/** La tabla tiene filas además de la cabecera, o en su lugar se ve el vacío de la pantalla. */
async function filasOVacio(page: Page, tabla: Locator, vacio: RegExp) {
  await expect(tabla.or(page.getByText(vacio)).first()).toBeVisible({ timeout: 20_000 });
  // Filas o vacío, lo que quede al asentarse (sin contar las filas de la vista anterior)
  await expect(tabla.getByRole('row').nth(1).or(page.getByText(vacio)).first()).toBeVisible({ timeout: 20_000 });
  if (await tabla.isVisible()) {
    return (await tabla.getByRole('row').count()) - 1;
  }
  return 0;
}

test('Contactos: título, vistas, la lista paginada y el estado de cuenta del primero', async ({ page }) => {
  await preparar(page);
  await page.goto('/contactos');
  await expect(page.getByRole('heading', { name: 'Contactos', level: 1 })).toBeVisible();
  for (const v of ['Todos', 'Clientes', 'Proveedores', 'Inactivos']) await expect(page.getByRole('tab', { name: new RegExp(`^${v}`) })).toBeVisible();
  const tabla = page.getByRole('table', { name: 'Contactos' });
  const filas = await filasOVacio(page, tabla, /Todavía no hay contactos aquí/);
  expect(filas).toBeLessThanOrEqual(25);
  if (filas) {
    for (const c of ['Contacto', 'RNC / cédula', 'Acciones']) await expect(tabla.getByRole('row').first()).toContainText(c);
    // Buscar algo que no existe deja el vacío de la búsqueda
    await page.getByRole('searchbox').first().fill('zz-no-existe-ficticio');
    await expect(page.getByText('Nada coincide con la búsqueda')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('searchbox').first().fill('');
    await expect(tabla.getByRole('row').nth(1)).toBeVisible({ timeout: 15_000 });
    // Estado de cuenta del primer contacto: su propia página, con lo que le toca o su vacío
    await tabla.getByRole('row').nth(1).getByRole('button', { name: 'Estado de cuenta' }).click();
    await expect(page).toHaveURL(/\/contactos\/\d+\/estado/);
    await expect(page.getByRole('heading', { name: 'Estado de cuenta', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Por cobrar|Por pagar/ }).first()
      .or(page.getByText('Sin movimientos que puedas ver'))).toBeVisible({ timeout: 20_000 });
  }
  await page.goto('/contactos');
  // Lo ya visto se mantiene hasta que llega la vista nueva: se espera su respuesta antes de contar filas
  const llega = page.waitForResponse((r) => r.url().includes('/api/contactos/lista') && r.url().includes('vista=inactivos'));
  await page.getByRole('tab', { name: /^Inactivos/ }).click();
  await llega;
  await filasOVacio(page, tabla, /Todavía no hay contactos aquí/);
});

test('Seguros (ARS): título, vistas, cifras y la tabla o su vacío en cada vista', async ({ page }) => {
  await preparar(page);
  await page.goto('/ars');
  await expect(page.getByRole('heading', { name: 'Seguros (ARS)', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Nueva ARS/ })).toBeVisible();
  await expect(page.getByText('Por cobrar a las ARS')).toBeVisible();
  const tabla = page.getByRole('table', { name: 'ARS' });
  for (const v of ['Activas', 'Privadas', 'Públicas', 'Inactivas']) {
    await page.getByRole('tab', { name: new RegExp(`^${v}`) }).click();
    const filas = await filasOVacio(page, tabla, /No hay ARS en esta vista/);
    if (filas) for (const c of ['ARS', 'RNC', 'Por cobrar', 'Acciones']) await expect(tabla.getByRole('row').first()).toContainText(c);
  }
});

test('Reportes: título, pestañas, cifras del resumen y la tabla de Comerciales', async ({ page }) => {
  await preparar(page);
  await page.goto('/reportes');
  await expect(page.getByRole('heading', { name: 'Reportes', level: 1 })).toBeVisible();
  for (const t of ['Resumen', 'Citas', 'Finanzas', 'Comerciales', 'Producción y caja']) await expect(page.getByRole('tab', { name: t, exact: true })).toBeVisible();
  await expect(page.getByText('Citas agendadas').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Tendencia de citas' })).toBeVisible();
  await page.getByRole('tab', { name: 'Comerciales', exact: true }).click();
  await expect(page).toHaveURL(/tab=comercial/);
  await filasOVacio(page, page.getByRole('table', { name: 'Detalle del reporte' }), /Sin datos|No hay/);
  await page.getByRole('tab', { name: 'Producción y caja', exact: true }).click();
  await expect(page).toHaveURL(/tab=produccion/);
  // Tabla con filas o su vacío: los cobros los crean otros flujos, que en el CI pueden correr en otra máquina
  await filasOVacio(page, page.getByRole('table', { name: 'Producción por médico' }), /Sin datos en este período/);
});

test('Mi perfil › Actividad: el historial va de 25 en 25 con la paginación del kit', async ({ page, request }) => {
  const total: number = (await (await sesion(request)).leer('perfil/historial')).registros.length;
  await preparar(page);
  await page.goto('/perfil?tab=actividad');
  await expect(page.getByRole('tab', { name: 'Actividad' })).toHaveAttribute('aria-selected', 'true');
  const caja = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Historial de actividad' }) });
  await expect(caja.getByText(/\d+ registro\(s\)/)).toBeVisible({ timeout: 20_000 });
  // El total puede crecer con el propio login de esta prueba: se lee de la pantalla
  const enPantalla = Number((await caja.getByText(/\d+ registro\(s\)/).innerText()).match(/^(\d+)/)![1]);
  expect(enPantalla).toBeGreaterThanOrEqual(Math.min(total, 200));
  const filas = caja.getByRole('listitem'), nav = caja.getByRole('navigation', { name: 'Paginación' });
  if (enPantalla <= 25) {
    await expect(nav).toHaveCount(0);
    if (!enPantalla) await expect(caja.getByText('Sin actividad registrada')).toBeVisible();
    return;
  }
  await expect(filas).toHaveCount(25);
  await expect(caja.getByText(`1–25`)).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
  const primera = await filas.first().innerText();
  await nav.getByRole('button', { name: 'Página siguiente' }).click();
  await expect(caja.getByText(`26–${Math.min(50, enPantalla)}`)).toBeVisible();
  await expect(filas).toHaveCount(Math.min(25, enPantalla - 25));
  expect(await filas.first().innerText()).not.toBe(primera);
  // La última página trae el resto y no deja seguir
  const ultima = Math.ceil(enPantalla / 25);
  await nav.getByRole('button', { name: `Página ${ultima}`, exact: true }).click();
  await expect(filas).toHaveCount(enPantalla - (ultima - 1) * 25);
  await expect(nav.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
  // Y se vuelve a la primera
  await nav.getByRole('button', { name: 'Página 1', exact: true }).click();
  await expect(caja.getByText(`1–25`)).toBeVisible();
});
