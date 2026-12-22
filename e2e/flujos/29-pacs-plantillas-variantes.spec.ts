/**
 * inf-3b · Variantes ligadas, versiones y uso de las plantillas: se liga una plantilla normal con su patológica, se
 * cambia y se restaura una versión, y en el informe se pasa de la normal a la patológica conservando lo llenado; el uso
 * se cuenta. Datos ficticios.
 */
import { expect, test } from '@playwright/test';
import { entrar, sesion } from './api';

const PAC = 1;
const campo = (o: object) => `<span data-campo="${JSON.stringify({ id: 'c1', t: 'numero', et: 'Lóbulo derecho', u: ['mm', 'cm'], un: 'mm', v: null, ...o }).replace(/"/g, '&quot;')}">x</span>`;
type Pl = { id: number; tipo: string; nombre: string; pareja: number | null; hallazgos: string; usos: number };

test('inf-3b: variante ligada, versiones con Restaurar y uso', async ({ page, request }) => {
  test.setTimeout(150_000);
  const s = await sesion(request);
  const tipo = `Ecografía tiroidea (prueba inf-3b ${Date.now() % 100000})`;
  const nueva = (nombre: string, clasificacion: string, hal: string) => s.enviar<{ id: number }>('pacs/guardar_plantilla',
    { nombre, modalidad: 'ECO', tipo_estudio: tipo, clasificacion, hallazgos_base: hal, conclusion_base: `<p>${nombre}.</p>` });
  const a = await nueva('Tiroides normal', 'normal', `<p>Lóbulo derecho de ${campo({})}, homogéneo.</p>`);
  const b = await nueva('Tiroides con nódulo', 'patologica', `<p>Lóbulo derecho de ${campo({ id: 'c9' })}, con nódulo sólido.</p>`);
  const pls = async () => (await s.leer<{ plantillas: Pl[] }>('pacs/plantillas')).plantillas;
  const e = await s.enviar<{ id: number }>('pacs/crear', { paciente_id: PAC, modalidad: 'ECO', tipo_estudio: tipo });

  // Ligar la variante desde el editor de la normal
  await entrar(page);
  await page.goto(`/pacs/plantillas/${a.id}`);
  await expect(page.getByText('Sin usar todavía')).toBeVisible();
  await page.getByRole('combobox', { name: 'Variante patológica ligada' }).click();
  await page.getByRole('option', { name: 'Tiroides con nódulo', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar plantilla' }).click();
  await expect(page).toHaveURL(/\/pacs\/plantillas(\?|$)/, { timeout: 15_000 });
  let l = await pls();
  expect(l.find((p) => p.id === a.id)?.pareja).toBe(b.id);
  expect(l.find((p) => p.id === b.id)?.pareja).toBe(a.id);

  // Cambiar el texto y restaurar la versión anterior
  await page.goto(`/pacs/plantillas/${a.id}`);
  const hoja = page.locator('.hoja-informe .ProseMirror');
  await hoja.getByText('homogéneo').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' CAMBIO');
  await page.getByRole('button', { name: 'Guardar plantilla' }).click();
  await expect(page).toHaveURL(/\/pacs\/plantillas(\?|$)/, { timeout: 15_000 });
  expect((await pls()).find((p) => p.id === a.id)?.hallazgos).toContain('CAMBIO');
  await page.goto(`/pacs/plantillas/${a.id}`);
  await page.getByRole('button', { name: 'Versiones' }).click();
  const vs = page.getByRole('dialog', { name: 'Versiones de la plantilla' });
  await expect(vs.getByText(/Versión 1 · Tiroides normal/)).toBeVisible();
  await vs.getByRole('button', { name: 'Restaurar' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click();
  await expect(hoja).not.toContainText('CAMBIO');
  expect((await pls()).find((p) => p.id === a.id)?.hallazgos).not.toContain('CAMBIO');

  // En el informe: aplicar la normal, llenar y pasar a la patológica conservando el valor
  await page.goto(`/pacs/${e.id}/informe`);
  await page.getByRole('button', { name: 'Tiroides normal' }).first().click();
  await page.getByRole('button', { name: 'Aplicar plantilla' }).click();
  const informe = page.locator('.hoja-informe .ProseMirror');
  await expect(informe).toContainText('homogéneo');
  await informe.locator('p').first().click();
  await page.keyboard.press('Tab');
  await page.locator('[data-slot="popover-content"][data-state="open"]').getByRole('textbox').fill('18');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /Pasar a patológica/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: /Pasar a patológica/ }).click();
  await expect(informe).toContainText(/Lóbulo derecho de 18 mm ▾?, con nódulo sólido\./);
  await page.keyboard.press('Control+s');
  await expect.poll(async () => (await pls()).find((p) => p.id === b.id)?.usos, { timeout: 15_000 }).toBe(1);
});
