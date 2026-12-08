/**
 * id-6 (docs/plan-identidad-ecognia.md §7): las 7 validaciones públicas por QR con la pieza común TarjetaValidacion.
 * Sin sesión y con respuestas ficticias de la API (validaciones-datos.ts): cada página dice su estado, muestra la
 * clínica y el pie «con tecnología de Ecognia», y un código inexistente da el error con salida.
 */
import { expect, test, type Page } from '@playwright/test';
import { centro, datos, RUTAS } from './validaciones-datos';

const VALIDO: Record<string, string> = {
  certificado: 'Certificado válido', indicacion: 'Documento válido', evaluacion: 'Evaluación válida', pacs: 'Informe verificado',
  'reporte-salud': 'Reporte de salud válido', 'medico-legal': 'Documento auténtico', factura: 'Comprobante auténtico',
};
const ANULADO: Record<string, string> = {
  certificado: 'Certificado anulado', indicacion: 'Documento anulado', evaluacion: 'Evaluación anulada', pacs: 'Informe vencido',
  'reporte-salud': 'Reporte anulado', 'medico-legal': 'No se pudo verificar', factura: 'Comprobante anulado',
};

async function simular(page: Page, ok: boolean, error = false) {
  await page.route('**/api/publico/**', (r) => {
    const u = new URL(r.request().url()), clave = u.pathname.split('/')[3];
    if (u.searchParams.get('centro')) return r.fulfill({ json: centro });
    if (error) return r.fulfill({ status: 404, json: { error: 'No encontramos un documento con ese código.' } });
    const d = datos(ok)[clave];
    return d ? r.fulfill({ json: d }) : r.continue();
  });
}

test.describe('validaciones públicas', () => {
  for (const [clave, ruta] of Object.entries(RUTAS)) {
    test(`${clave}: válido y anulado con la clínica y el pie de Ecognia`, async ({ page }) => {
      await simular(page, true);
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1, name: VALIDO[clave] })).toBeVisible();
      await expect(page.getByText(centro.nombre).first()).toBeVisible();
      await expect(page.getByText('Con tecnología de')).toBeVisible();
      await page.unrouteAll();
      await simular(page, false);
      await page.reload();
      await expect(page.getByRole('heading', { level: 1, name: ANULADO[clave] })).toBeVisible();
    });
  }

  test('certificado: un código que no existe da el error y deja escribir el código corto', async ({ page }) => {
    await simular(page, true, true);
    await page.goto(RUTAS.certificado);
    await expect(page.getByRole('heading', { level: 1, name: 'No se pudo verificar el certificado' })).toBeVisible();
    await page.getByLabel('¿Tienes el código corto del certificado?').fill('a3f7k9m');
    await page.getByRole('button', { name: 'Verificar' }).click();
    await expect(page).toHaveURL(/codigo=A3F7K9M/);
  });
});
