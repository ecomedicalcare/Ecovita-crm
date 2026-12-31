/**
 * Flujo 77 · map-4 (Carlos aprobó la maqueta el 31-dic-2026): en la vista aplicaciones Facturación lleva su propio menú
 * arriba (Documentos ▾, Caja, Equipos, Clientes, Informes, Configuración y «Nueva factura»); su nombre abre los módulos
 * vecinos y, en el celular, el título abre el menú. La vista se simula en /api/preferencias (el usuario ficticio es
 * compartido y no se toca). Datos FICTICIOS.
 */
import { expect, test } from '@playwright/test';
import { entrar } from './api';

test('menú propio de Facturación en la vista aplicaciones', async ({ page }) => {
  test.setTimeout(60_000);
  for (const n of ['Acepto los términos', 'Cerrar el aviso']) { const b = page.getByRole('button', { name: n }); await page.addLocatorHandler(b, () => b.click()); }
  await page.route('**/api/preferencias', async (r) => {
    if (r.request().method() !== 'GET') return r.fulfill({ json: { ok: true } });
    const res = await r.fetch(); const j = await res.json();
    (j.prefs ??= {}).navegacion = 'apps';
    return r.fulfill({ response: res, json: j });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await entrar(page);
  await page.goto('/ventas');
  const barra = page.getByRole('navigation', { name: 'Menú de Facturación' });
  await expect(barra.getByRole('link', { name: 'Nueva factura' })).toBeVisible();
  // Documentos ▾ abre las vistas y lleva a la elegida
  await barra.getByRole('button', { name: /^Documentos/ }).click();
  await page.getByRole('menuitem', { name: 'Por cobrar' }).click();
  await expect(page).toHaveURL(/vista=por_cobrar/);
  // Caja queda marcada como la página abierta
  await barra.getByRole('link', { name: 'Caja' }).click();
  await expect(page).toHaveURL(/\/ventas\/caja$/);
  await expect(barra.getByRole('link', { name: 'Caja' })).toHaveAttribute('aria-current', 'page');
  // El nombre abre los módulos vecinos de Finanzas
  await barra.getByRole('button', { name: /^Facturación: otros módulos/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Contabilidad' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Celular: el título abre el menú del módulo
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Menú de Facturación' }).click();
  await expect(page.getByRole('menuitem', { name: 'Nueva factura' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Configuración' })).toBeVisible();
});
