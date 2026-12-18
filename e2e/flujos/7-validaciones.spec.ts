/**
 * id-6 (docs/plan-identidad-ecognia.md §7): las 7 validaciones públicas por QR con la pieza común TarjetaValidacion.
 * Sin sesión y con respuestas ficticias de la API (validaciones-datos.ts): cada página dice su estado, muestra la
 * clínica y el pie «con tecnología de Ecognia», y un código inexistente da el error con salida.
 */
import { expect, test, type Page } from '@playwright/test';
import { centro, datos, RUTAS } from './validaciones-datos';

const VALIDO: Record<string, string> = {
  certificado: 'Certificado válido', indicacion: 'Documento válido', evaluacion: 'Evaluación válida', pacs: 'Informe válido',
  'reporte-salud': 'Reporte de salud válido', 'medico-legal': 'Documento válido', factura: 'Comprobante válido',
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
    await page.getByLabel('¿Tiene el código corto del certificado?').fill('a3f7k9m');
    await page.getByRole('button', { name: 'Verificar' }).click();
    await expect(page).toHaveURL(/\/validar\/CE-A3F7K9M$/);
  });

  test('qr-1: los QR ya impresos con la dirección vieja llevan a /validar/:codigo', async ({ page }) => {
    await simular(page, true);
    await page.goto('/validar/indicacion?token=0123456789abcdef0123456789abcdef');
    await expect(page).toHaveURL(/\/validar\/IN-0123456789abcdef0123456789abcdef$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Documento válido' })).toBeVisible();
    await page.goto('/validar/medico-legal?c=DL-2026-000099&h=ABC123');
    await expect(page).toHaveURL(/\/validar\/ML-DL-2026-000099~ABC123$/);
    await page.goto('/validar/XX-123');
    await expect(page.getByRole('heading', { level: 1, name: 'Código no válido' })).toBeVisible();
  });

  test('qr-1: sin contenido clínico; el paciente confirma su fecha de nacimiento para descargar', async ({ page }) => {
    await simular(page, true);
    await page.goto(RUTAS.indicacion);
    await expect(page.getByText('J. P.', { exact: true })).toBeVisible();
    await expect(page.getByText('Paracetamol')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ver e imprimir el documento' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '¿Es usted el paciente?' })).toBeVisible();
    await page.route('**/api/publico/pase', (r) => r.fulfill({ status: 403, json: { error: 'La fecha de nacimiento no coincide con la del documento.' } }));
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Elija su fecha de nacimiento.')).toBeVisible();
  });
});
