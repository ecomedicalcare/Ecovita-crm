/**
 * nom-9 · Nómina, flujo principal: abrir /nomina, ver Empleados y Quincenas y abrir una corrida si la hay. La API protege
 * calcular, aprobar y reabrir aunque no haya pantalla de por medio. Usuario y base FICTICIOS (e2e/semilla.sql); no deja
 * datos: solo lee y prueba pedidos que la API rechaza antes de escribir.
 */
import { expect, test } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

/** La quincena (día 1) de dentro de `meses` meses, contada desde hoy: nunca depende de la fecha del día. */
const quincenaEn = (meses: number) => {
  const [a, m] = hoy().split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m - 1 + meses, 1));
  return d.toISOString().slice(0, 10);
};

test.describe('nómina · día a día', () => {
  test('abre Nómina, recorre Empleados y Quincenas y abre una corrida', async ({ page }) => {
    // Base recién creada: la aceptación de los términos puede aparecer encima en cualquier momento
    const terminos = page.getByRole('button', { name: 'Acepto los términos' });
    await page.addLocatorHandler(terminos, () => terminos.click());
    await entrar(page);
    await page.goto('/nomina');
    await expect(page.getByRole('heading', { level: 1, name: 'Nómina' })).toBeVisible({ timeout: 20_000 });
    const secciones = page.getByRole('tablist', { name: 'Secciones de Nómina' });

    await secciones.getByRole('tab', { name: 'Empleados' }).click();
    await expect(secciones.getByRole('tab', { name: 'Empleados' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('table', { name: 'Empleados' }).or(page.getByText(/Aún no hay empleados|Nadie con ese filtro|Nadie ha salido/))).toBeVisible();

    await secciones.getByRole('tab', { name: 'Quincenas' }).click();
    await expect(secciones.getByRole('tab', { name: 'Quincenas' })).toHaveAttribute('aria-selected', 'true');
    const tabla = page.getByRole('table', { name: 'Quincenas' });
    await expect(tabla.or(page.getByText('Aún no hay quincenas calculadas'))).toBeVisible();

    // Abrir una corrida: solo si la base ya tiene alguna (calcular deja datos que no se pueden borrar)
    if (await tabla.isVisible()) {
      await tabla.getByRole('button', { name: /^Abrir la / }).first().click();
      await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
      await page.getByRole('button', { name: 'Volver a las quincenas' }).click();
      await expect(tabla).toBeVisible();
    }
  });

  test('API: lista las quincenas y rechaza lo que no se puede hacer', async ({ request }) => {
    const s = await sesion(request);
    const l = await s.leer('nomina/quincenas');
    expect(Array.isArray(l.filas)).toBe(true);
    expect(l.siguiente).toMatch(/^\d{4}-\d{2}-(01|16)$/);

    // Una quincena que todavía no llega no se calcula
    const futura = await s.enviar('nomina/calcular-quincena', { quincena: quincenaEn(3) }, 400);
    expect(JSON.stringify(futura)).toMatch(/todavía no llega/);
    // Solo días 1 o 16
    await s.enviar('nomina/calcular-quincena', { quincena: `${quincenaEn(0).slice(0, 8)}10` }, 400);
    // Reabrir pide una nota de al menos 10 letras (D5)
    await s.enviar('nomina/reabrir-quincena', { id: 1, nota: 'corta' }, 400);
    // Aprobar una quincena que no existe
    await s.enviar('nomina/aprobar-quincena', { id: 999_999_999 }, 404);
  });
});
