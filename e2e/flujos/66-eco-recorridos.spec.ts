/**
 * Flujo 66 · eco-11: quién terminó cada recorrido. Uno se hace obligatorio y se le cambia el texto, la persona lo ve arriba y con
 * ese texto, lo termina, dice si le sirvió, y el tablero lo cuenta y lo exporta. La bienvenida sale una vez. Datos FICTICIOS.
 */
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PASOS_RECORRIDO, RECORRIDOS_DE_FABRICA } from '@ecovita/shared';
import { entrar, sesion } from './api';

const { bienvenida, narrar, sugerir } = RECORRIDOS_DE_FABRICA;
const preparar = async (page: Page, usuario?: string) => {
  await entrar(page, usuario);
  const b = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(b, () => b.click());
};
const ajustes = async (page: Page) => {
  await page.goto('/configuracion/inteligencia?s=asistente');
  await page.getByRole('tab', { name: 'Recorridos' }).click();
  await expect(page.getByRole('heading', { name: 'Quién los terminó' })).toBeVisible();
};
const deFabrica = { clave: 'consultorio', encendido: true, obligatorio: [], textos: {} };

test('obligatorio con texto propio: la persona lo termina y el tablero lo cuenta', async ({ page, request, browser }) => {
  test.setTimeout(120_000);
  const s = await sesion(request), texto = `Tus pacientes del día, siempre en orden ${String(Date.now()).slice(-5)}.`;
  try {
    await preparar(page);
    await ajustes(page);
    await page.getByRole('button', { name: 'Editar el recorrido Consultorio' }).click();
    const modal = page.getByRole('dialog', { name: 'Recorrido: Consultorio' });
    await modal.getByRole('checkbox', { name: 'Médicos' }).click();
    const campo = modal.getByRole('textbox', { name: `1. ${PASOS_RECORRIDO.consultorio[0]![1]}` });
    await campo.fill(texto);
    await expect(modal.getByRole('button', { name: /^Volver al original/ })).toHaveCount(1);
    await modal.getByRole('button', { name: 'Guardar' }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByText('1 explicación tuya')).toBeVisible();

    const otra = await browser.newContext({ locale: 'es-DO', timezoneId: 'America/Santo_Domingo' }), p = await otra.newPage();
    await preparar(p, 'e2e-medico');
    await p.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    const eco = p.getByRole('dialog', { name: 'Eco' });
    await eco.getByRole('radio', { name: 'Recorridos' }).click();
    const pedidos = eco.getByRole('list', { name: 'Tu clínica te pide ver' });
    // Si una corrida anterior ya lo terminó, sale en su grupo con la marca
    if (await pedidos.count()) await expect(pedidos.locator('[data-recorrido="consultorio"]')).toBeVisible();
    await expect(eco.locator('[data-recorrido="consultorio"]')).toHaveCount(1);
    await eco.locator('[data-recorrido="consultorio"]').click();
    const panel = p.locator('[data-eco-recorrido="consultorio"]');
    await panel.getByRole('button', { name: 'Empezar', exact: true }).click();
    await expect(panel.getByRole('list', { name: 'Partes de Consultorio' }).getByText(texto)).toBeVisible();
    for (let i = 0; i < 20 && !(await panel.getByText('Eso es todo').count()); i++) await panel.getByRole('button', { name: /^(Siguiente|Listo)$/ }).click();
    await panel.getByRole('group', { name: '¿Te sirvió este recorrido?' }).getByRole('button', { name: 'Sí' }).click();
    await expect(panel.getByText('Gracias por avisar.')).toBeVisible();
    await panel.getByRole('button', { name: 'Todos los recorridos' }).click();
    await expect(panel.getByRole('list', { name: 'Tu clínica te pide ver' })).toHaveCount(0);
    await otra.close();

    await ajustes(page);
    await page.getByRole('searchbox', { name: 'Buscar una persona' }).fill('medic');
    await page.getByRole('button', { name: /^Ver los recorridos de/ }).first().click();
    const fila = page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Consultorio' }).first();
    await expect(fila).toContainText('Terminado');
    await expect(fila).toContainText('Le sirvió');
    await page.keyboard.press('Escape');
    const baja = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    const csv = await readFile(await (await baja).path(), 'utf8');
    expect(csv).toMatch(/^\uFEFFPersona,Panel,Recorrido/);
    expect(csv).toMatch(/,Consultorio,Sí,Terminado,/);
  } finally {
    await s.enviar('eco/admin/recorrido', deFabrica);
  }
});

test('apagado no se ofrece, y lo que terminó antes en el equipo se suma a su cuenta', async ({ page, request }) => {
  const s = await sesion(request);
  await s.enviar('eco/admin/recorrido', { ...deFabrica, clave: 'tareas', encendido: false });
  try {
    await page.addInitScript(() => { if (!sessionStorage.getItem('puesto')) { sessionStorage.setItem('puesto', '1'); localStorage.setItem('eco-recorridos', '["pacientes","inventado"]'); } });
    await preparar(page);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('eco-recorridos')), { timeout: 20_000 }).toBeNull();
    expect((await s.leer('eco/recorridos')).hechos).toContain('pacientes');
    await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
    const eco = page.getByRole('dialog', { name: 'Eco' });
    await eco.getByRole('radio', { name: 'Recorridos' }).click();
    await expect(eco.getByRole('button', { name: /^Pacientes.*Ya lo viste/ })).toBeVisible();
    await expect(eco.locator('[data-recorrido="tareas"]')).toHaveCount(0);
    expect(await s.enviar('eco/preguntar', { texto: 'recorrido de tareas' })).toMatchObject({ texto: expect.stringContaining('apagado') });
  } finally {
    await s.enviar('eco/admin/recorrido', { ...deFabrica, clave: 'tareas' });
  }
});

test('la bienvenida ofrece el primer recorrido, leído en voz alta si la clínica lo pidió', async ({ page, request }) => {
  const s = await sesion(request);
  await s.enviar('eco/admin/recorridos', { bienvenida, sugerir, narrar: true });
  try {
    let visto = false;
    await page.route('**/api/eco/novedades', (r) => r.fulfill({ json: { encendidos: true, novedades: visto ? [] : [{ tipo: 'bienvenida', titulo: 'Hola, soy Eco', frase: '¿Empezamos?', filas: [], tapada: false, accion: { tipo: 'recorrido', clave: 'general', txt: 'Enséñame' } }] } }));
    await page.route('**/api/eco/visto', (r) => { visto = r.request().postDataJSON().tipo === 'bienvenida'; return r.fulfill({ json: { ok: true } }); });
    await preparar(page);
    await page.getByRole('complementary', { name: 'Aviso de Eco' }).getByRole('button', { name: 'Enséñame' }).click();
    const paso = page.locator('[data-eco-recorrido="general"]');
    await expect(paso.getByRole('button', { name: 'Empezar', exact: true })).toBeVisible();
    expect(visto).toBe(true);
    await expect(paso.getByRole('button', { name: 'Leer en voz alta' })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await s.enviar('eco/admin/recorridos', { bienvenida, narrar, sugerir });
  }
});

test('saltar a la última parte no lo da por terminado: dice cuántas faltan y lleva a la primera', async ({ page }) => {
  const mandado: { paso?: number; total?: number; fin?: boolean }[] = [];
  await page.route('**/api/eco/recorridos', (r) => r.fulfill({ json: { hechos: [], pendientes: [], apagados: [], narrar: false, textos: {} } }));
  await page.route('**/api/eco/recorrido', (r) => { mandado.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); });
  await preparar(page);
  await page.getByRole('button', { name: 'Preguntarle a Eco' }).click();
  const eco = page.getByRole('dialog', { name: 'Eco' });
  await eco.getByRole('radio', { name: 'Recorridos' }).click();
  await eco.locator('[data-recorrido="agenda"]').click();
  const panel = page.locator('[data-eco-recorrido="agenda"]'), partes = panel.getByRole('list', { name: 'Partes de Agenda' }).getByRole('listitem'), total = PASOS_RECORRIDO.agenda.length;
  await partes.last().getByRole('button').click();
  await panel.getByRole('button', { name: 'Listo' }).click();
  await expect(panel.getByText(`Te faltan ${total - 1} partes`)).toBeVisible();
  await expect(panel.getByRole('group', { name: '¿Te sirvió este recorrido?' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Ver lo que falta' }).click();
  await expect(partes.first().getByRole('button')).toHaveAttribute('aria-current', 'step');
  for (let i = 1; i <= total; i++) await panel.getByRole('button', { name: /^(Siguiente|Listo)$/ }).click();
  await expect(panel.getByText('Eso es todo')).toBeVisible();
  await expect.poll(() => mandado.filter((x) => x.fin)).toEqual([{ clave: 'agenda', paso: total, total, fin: true }]);
});
