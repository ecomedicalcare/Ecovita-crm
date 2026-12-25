/**
 * Evaluación médica (24-dic-2026): lo escrito no se pierde al cambiar de pestaña, al seguir escribiendo mientras guarda ni
 * al salir por el menú; la firma del paciente se dibuja y se guarda; dos personas a la vez no se pisan en silencio; y el
 * certificado sin conclusión de aptitud no sale. Datos ficticios.
 */
import { expect, test, type Page } from '@playwright/test';
import { FIRMA_PACIENTE, entrar, sesion } from './api';

const MED = 9001, PAC = 1;
const base = { paciente_id: PAC, medico_firma_id: MED, vigencia_dias: 90, valores: { impresion_clinica: 'Base (prueba).' }, extra: {},
  motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', empresa_id: null, actividad_fisica: '', aptitud: '' };
const obs = (p: Page) => p.locator('#ev_observaciones_medicas');

test('evaluación: lo escrito no se pierde y la firma del paciente se guarda', async ({ page, request }) => {
  test.setTimeout(90_000);
  const s = await sesion(request);
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'borrador' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await entrar(page);
  await page.goto(`/evaluacion_medica/${id}/editar`);
  await expect(page.locator('#ev_impresion_clinica')).toHaveValue('Base (prueba).');

  // Volver a la pestaña después de un rato pide los datos otra vez, sin borrar lo escrito
  await obs(page).fill('Escrito sin guardar');
  await page.clock.fastForward(20_000);
  const otra = page.waitForResponse(/evaluaciones\/form/);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await otra;
  await page.clock.runFor(500);
  await expect(obs(page)).toHaveValue('Escrito sin guardar');

  // Se sigue escribiendo mientras guarda (red lenta)
  let soltar = () => {};
  await page.route('**/api/evaluaciones/guardar', async (r) => { await new Promise<void>((ok) => { soltar = ok; }); await r.continue(); }, { times: 1 });
  const pedido = page.waitForRequest('**/api/evaluaciones/guardar');
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  await pedido;
  await obs(page).fill('Escrito mientras guardaba');
  soltar();
  await expect(page.getByText('Borrador actualizado correctamente.')).toBeVisible();
  await expect(obs(page)).toHaveValue('Escrito mientras guardaba');
  await expect(page.getByText('Cambios sin guardar')).toBeVisible();

  // Salir por un enlace con cambios pregunta
  await page.getByRole('navigation', { name: 'Ubicación' }).getByRole('link', { name: 'Evaluaciones' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Seguir editando' }).click();
  await expect(page).toHaveURL(new RegExp(`/${id}/editar`));

  // Firma del paciente
  await page.getByRole('button', { name: /Dibujar firma del paciente/ }).click();
  const lienzo = page.getByRole('dialog').locator('canvas');
  await expect(lienzo).toHaveAttribute('style', /height/);
  const c = (await lienzo.boundingBox())!;
  await page.mouse.move(c.x + 40, c.y + 50);
  await page.mouse.down();
  await page.mouse.move(c.x + 200, c.y + 110, { steps: 12 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Guardar firma' }).click();
  await expect(page.getByRole('img', { name: 'Firma del paciente' })).toBeVisible();

  // Otra persona guarda la misma evaluación: se avisa en vez de pisarla
  await s.enviar('evaluaciones/guardar', { ...base, id, estado: 'borrador', valores: { impresion_clinica: 'De otra persona' } });
  await page.getByRole('button', { name: 'Guardar borrador' }).click();
  const aviso = page.getByRole('alertdialog');
  await expect(aviso).toContainText('Otra persona guardó esta evaluación');
  await aviso.getByRole('button', { name: 'Guardar encima' }).click();
  await expect(page.getByText('Sin cambios', { exact: true })).toBeVisible();
  const f = await s.leer<{ valores: Record<string, string> }>(`evaluaciones/form?id=${id}`);
  expect(f.valores.observaciones_medicas).toBe('Escrito mientras guardaba');
  expect(f.valores.firma_paciente_img).toMatch(/^data:image\/png;base64,/);
});

test('evaluación firmada: se adjunta un estudio sin reabrir, no se quita, y sin aptitud no hay certificado', async ({ page, request }) => {
  const s = await sesion(request);
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'finalizado', valores: { ...base.valores, firma_paciente_img: FIRMA_PACIENTE } });
  await entrar(page);
  await page.goto(`/evaluacion_medica/${id}`);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.locator('#sec-estudios input[type=file]').first().setInputFiles({ name: 'resultado.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#sec-estudios').getByText('resultado.png')).toBeVisible();
  const [a] = await s.leer<{ id: number }[]>(`evaluaciones/archivos?id=${id}`);
  await s.enviar('evaluaciones/quitar_archivo', { id: a!.id }, 409);
  await page.getByRole('button', { name: 'PDF', exact: true }).click();
  await page.getByText('Descargar certificado de aptitud').click();
  await expect(page.getByText(/no tiene conclusión de aptitud/)).toBeVisible();
});

test('enviar: el correo escrito no se cambia solo al volver a la pestaña y no sale un certificado sin aptitud', async ({ page, request }) => {
  const s = await sesion(request);
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'finalizado', valores: { ...base.valores, firma_paciente_img: FIRMA_PACIENTE } });
  await entrar(page);
  await page.goto(`/evaluacion_medica/${id}`);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  const m = page.getByRole('dialog');
  await m.getByLabel('Correo del paciente').fill('otro@ejemplo.test');
  await m.getByLabel('Asunto').fill('Asunto propio');
  await page.waitForTimeout(16_000); // pasa la frescura de useConsulta (15 s)
  const otra = page.waitForResponse((r) => r.url().includes(`evaluaciones/form?id=${id}`));
  await page.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
  await otra;
  await page.waitForTimeout(500);
  await expect(m.getByLabel('Correo del paciente')).toHaveValue('otro@ejemplo.test');
  await expect(m.getByLabel('Asunto')).toHaveValue('Asunto propio');
  await m.getByText('Expediente completo').click();
  await m.getByText('Certificado de aptitud').click();
  await m.getByRole('button', { name: 'Enviar correo' }).click();
  await expect(page.getByText(/no tiene conclusión de aptitud/)).toBeVisible();
});

test('en el celular la barra va en una fila y una firmada no ofrece «Editar»', async ({ page, request }) => {
  const s = await sesion(request);
  const { id } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'finalizado', valores: { ...base.valores, firma_paciente_img: FIRMA_PACIENTE } });
  const { id: borrador } = await s.enviar<{ id: number }>('evaluaciones/guardar', { ...base, estado: 'borrador' });
  await entrar(page);
  await page.goto('/evaluacion_medica');
  await expect(page.locator(`a[href$="/evaluacion_medica/${borrador}/editar"]`).first()).toBeAttached();
  await expect(page.locator(`a[href$="/evaluacion_medica/${id}/editar"]`)).toHaveCount(0);
  for (const width of [240, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/evaluacion_medica/${borrador}/editar`);
    const barra = page.getByRole('region', { name: 'Acciones de la evaluación' });
    // Con reintento: la pantalla entra con animación y al principio la barra todavía se mueve
    await expect(async () => {
      const cajas = [];
      for (const name of ['Cancelar', 'Guardar', 'Firmar']) cajas.push((await barra.getByRole('button', { name, exact: true }).boundingBox())!);
      expect(new Set(cajas.map((b) => Math.round(b.y))).size).toBe(1);
      for (const b of cajas) { expect(b.height).toBeLessThan(50); expect(b.x + b.width).toBeLessThanOrEqual(width); }
    }).toPass({ timeout: 10_000 });
  }
});
