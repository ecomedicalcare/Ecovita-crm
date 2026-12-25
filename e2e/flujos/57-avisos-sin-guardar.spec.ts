/**
 * Flujo 57 · cierre del Consultorio: nada escrito se pierde al salir (el aviso de una ventana ya no tapa el de la página),
 * la barra no se queda en «Guardando…» y un buscador no cambia solo lo elegido. Datos FICTICIOS.
 */
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { entrar, hoy, sesion } from './api';

const letras = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => 'abcdefghijklmnopqrstuvwxyz'[n % 26]).join('');
async function consulta(request: APIRequestContext) {
  const s = await sesion(request), nombre = 'Avisos', apellido = `Ficticio ${letras()}`;
  const pac = await s.enviar('pacientes', { nombre, apellido, sexo: 'F', telefono: `809555${String(1000 + Math.floor(Math.random() * 8999))}` });
  const c = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), paciente_id: pac.id, nombre, apellido, telefono: '809-555-0101', fecha: hoy(), hora: '11:00', medico_id: 9001,
    estudios: [{ estudio: 'Consulta general', costo: 0, medico_id: 9001 }], forzar: true });
  await s.enviar('agenda/flujo', { id: c.id, paso: 'llegada' });
  const { id } = await s.enviar('consultorio/atender', { cita_id: c.id });
  return { id, hc: (await s.leer(`consultorio/consulta?id=${id}`)).expediente.hc.id as number };
}
async function abrir(page: Page, ruta: string) {
  await entrar(page, 'e2e');
  const terminos = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(terminos, () => terminos.click());
  await page.goto(ruta);
}
const pregunta = (page: Page) => page.getByText('¿Descartar los cambios?');

test('salir con algo sin guardar siempre pregunta', async ({ page, request }) => {
  const { id, hc } = await consulta(request);
  await abrir(page, `/historia-clinica/${hc}`);
  await page.getByRole('tab', { name: /Antecedentes/ }).click();
  const sec = page.locator('section[aria-label=Antecedentes]');
  await expect(sec).toBeVisible();
  const editar = sec.getByRole('button', { name: /Editar|Completar|Registrar/ });
  if (await editar.count()) await editar.first().click();
  await sec.locator('textarea:visible').first().fill('Dato ficticio');
  await page.getByRole('link', { name: /Pacientes/ }).first().click();
  await expect(pregunta(page)).toBeVisible();
  await page.getByRole('button', { name: 'Descartar', exact: true }).click();
  await expect(page).toHaveURL(/\/pacientes/);

  // Consulta sin cambios, con una alergia a medio escribir encima
  await page.goto('/consultorio');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await page.evaluate((u) => { const st = { usr: null, key: 'ficticia', idx: (history.state?.idx ?? 0) + 1 }; history.pushState(st, '', u); dispatchEvent(new PopStateEvent('popstate', { state: st })); }, `/consultorio/${id}`);
  await page.getByRole('button', { name: 'Agregar alergia' }).first().click({ timeout: 20_000 });
  await page.getByLabel(/Alérgeno/).fill('Ficticina');
  await page.evaluate(() => history.back());
  await expect(pregunta(page)).toBeVisible();
  await page.getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page.getByLabel(/Alérgeno/)).toHaveValue('Ficticina');
});

test('si no se puede descartar con un guardado en camino, la barra dice que quedó guardado', async ({ page, request }) => {
  const { id } = await consulta(request);
  await abrir(page, `/consultorio/${id}`);
  await page.route('**/api/consultorio/guardar', async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); });
  await page.route('**/api/consultorio/descartar', (r) => r.fulfill({ status: 409, json: { error: 'Esta consulta ya tiene documentos.', codigo: 'documentos' } }));
  await page.getByLabel(/Motivo de consulta/).fill('Motivo ficticio', { timeout: 20_000 });
  await page.keyboard.press('Control+s');
  await expect(page.getByText('Guardando…').first()).toBeVisible();
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Descartar' && !b.disabled)?.click());
  const si = page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Descartar' });
  if (await si.isVisible({ timeout: 1500 }).catch(() => false)) await si.click();
  else { await expect(page.getByText(/Borrador guardado/).first()).toBeVisible({ timeout: 8000 }); await page.getByRole('button', { name: 'Descartar' }).click(); await si.click(); }
  await expect(page.getByText(/ya tiene documentos/).first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/Borrador guardado/).first()).toBeVisible();
  await expect(page.getByText('Guardando…')).toHaveCount(0);
});

test('elegir un medicamento con la búsqueda a medias no reabre la lista ni lo cambia', async ({ page, request }) => {
  const { hc } = await consulta(request);
  const med = (id: number) => ({ id, nombre_comercial: `Ficticol ${id}`, concentracion: '', principio_activo: 'ficticio', forma_farmaceutica: 'tableta', dosis_usual: '', via: 'oral' });
  await page.route('**/meds?**', (r) => r.fulfill({ json: { rows: r.request().url().includes('amoxi') ? [med(2), med(3)] : [med(1), med(2)] } }));
  await abrir(page, `/historia-clinica/${hc}?tab=medicacion`);
  await page.locator('section[aria-label="Medicación"]').getByRole('button', { name: /Agregar|Nuev|Registrar/ }).first().click({ timeout: 20_000 });
  const q = page.locator('#hcTrMed');
  await q.pressSequentially('am');
  await expect(page.getByRole('option').first()).toBeVisible();
  await q.pressSequentially('oxi', { delay: 15 });
  await q.press('Enter');
  const elegido = await q.inputValue();
  expect(elegido).toContain('Ficticol 1');
  await page.waitForTimeout(1200);
  await expect(page.locator('.ck-ac:not([hidden])')).toHaveCount(0);
  await expect(q).toHaveValue(elegido);
});
