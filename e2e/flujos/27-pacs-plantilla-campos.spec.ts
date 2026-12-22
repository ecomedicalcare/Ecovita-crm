/**
 * inf-3 · Plantillas con la misma hoja del informe: se arma un campo con el constructor (número en cm o mm con rango),
 * se guarda la plantilla, se aplica en un informe y ahí el campo se llena con Tab; fuera de rango se marca. Datos
 * ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const PAC = 1;

test('inf-3: constructor de campos en la plantilla y llenado en el informe', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await sesion(request);
  const tipo = `Ecografía renal (prueba inf-3 ${Date.now() % 100000})`;
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: tipo });

  await entrar(page);
  // La ventanita del campo que está abierta (la anterior puede seguir saliendo con su animación)
  const abierta = page.locator('[data-slot="popover-content"][data-state="open"]');
  await page.goto(`/pacs/plantillas/nueva?modalidad=ECO&tipo=${encodeURIComponent(tipo)}`);
  const hoja = page.locator('.hoja-informe .ProseMirror');
  await expect(hoja.locator('h2')).toHaveCount(4);
  await page.getByRole('navigation', { name: 'Secciones del informe' }).getByRole('button', { name: /Hallazgos/ }).click();
  await expect(hoja).toBeFocused();
  await page.keyboard.type('Riñón derecho de ');
  await page.getByRole('button', { name: 'Insertar campo para llenar' }).click();
  await page.getByText('Número con unidad').click();

  // El constructor se abre solo con el campo nuevo
  const c = abierta;
  await c.getByLabel('Nombre del campo').fill('Riñón derecho');
  await c.getByLabel('Mín.').fill('9');
  await c.getByLabel('Máx.').fill('12');
  await c.getByText('Obligatorio antes de firmar').click();
  await expect(c.getByLabel('Obligatorio antes de firmar')).toBeChecked();
  await c.getByRole('button', { name: 'Listo' }).click();
  await expect(c).toBeHidden();
  await expect(hoja).toBeFocused(); // el foco vuelve a la hoja al cerrar el constructor; antes se perdían letras
  await page.keyboard.type(' de longitud.');
  await expect(hoja).toContainText('___ cm');

  await page.getByRole('button', { name: 'Guardar plantilla' }).click();
  await expect(page).toHaveURL(/\/pacs\/plantillas/, { timeout: 15_000 });
  // La URL de «nueva» ya coincide con /pacs/plantillas: se espera a que la API tenga la plantilla guardada.
  const buscar = async () => (await s.leer<{ plantillas: { id: number; tipo: string; hallazgos: string }[] }>('pacs/plantillas')).plantillas.find((p) => p.tipo === tipo);
  await expect.poll(async () => (await buscar())?.hallazgos ?? '', { timeout: 15_000 }).toContain('data-campo');
  const pl = await buscar();
  expect(pl?.hallazgos).toContain('&quot;r&quot;:{&quot;min&quot;:9,&quot;max&quot;:12');

  // En el informe: aplicar la plantilla y llenar el campo con Tab
  await page.goto(`/pacs/${e.id}/informe`);
  await page.getByRole('button', { name: new RegExp(tipo.replace(/[()]/g, '.')) }).first().click();
  await page.getByRole('button', { name: 'Aplicar plantilla' }).click();
  await expect(hoja).toContainText(/Riñón derecho de ___ cm ▾? de longitud\./);
  await hoja.locator('p').first().click();
  await page.keyboard.press('Tab');
  await abierta.getByRole('textbox').fill('14');
  await page.keyboard.press('Enter');
  await expect(hoja.locator('[data-estado="rango"]')).toHaveText(/14 cm/);
});
