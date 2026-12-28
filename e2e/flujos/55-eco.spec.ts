/**
 * Flujo 55 · eco-1 y eco-1b (la esfera): Eco contesta con su guía y con datos reales según el permiso, pregunta cuando duda, dice cuando no
 * sabe, y el superadmin le enseña lo que faltaba. Sin IA ni servicios externos. Datos FICTICIOS; deja todo como estaba.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

const NUEVA = 'cartulina azulina para murales';
const pasarTerminos = async (page: Page) => { const t = page.getByRole('button', { name: 'Acepto los términos' }); await page.addLocatorHandler(t, () => t.click()); };
const abrir = async (page: Page) => { await page.getByRole('button', { name: 'Preguntarle a Eco' }).click(); const p = page.getByRole('dialog', { name: 'Eco' }); await expect(p).toBeVisible(); return p; };

test.afterEach(async ({ request }) => {
  const s = await sesion(request), d = await s.leer('eco/admin/panel');
  for (const f of d.frases.filter((x: { frase: string }) => x.frase === NUEVA)) await s.enviar('eco/admin/quitar', { id: f.id });
});

test('la API: datos con permiso, administración solo del superadmin', async ({ request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico');
  expect(await s.enviar('eco/preguntar', { texto: '¿cuántas citas hay hoy?' })).toMatchObject({ resultado: 'respuesta' });
  for (const t of ['quien es el proximo paciente', 'hay algun hueco libre mañana', 'cuantos pacientes nuevos hubo este mes', 'cuantos pacientes tenemos', 'cuantas citas hay esta semana']) {
    const r = await s.enviar('eco/preguntar', { texto: t });
    expect(r.resultado, t).toBe('respuesta');
    expect(r.texto, t).not.toContain('No pude leer');
  }
  expect(await medico.enviar('eco/preguntar', { texto: 'como hago una factura' })).toMatchObject({ resultado: 'sin_permiso', pasos: [], acciones: [] });
  expect((await request.get('/api/eco/admin/panel', { headers: medico.headers })).status()).toBe(403);
  expect((await request.post('/api/eco/preguntar', { data: { texto: 'hola' } })).status()).toBe(401);
  await s.enviar('eco/preguntar', { texto: '' }, 422);
});

test('el dinero y los e-CF: cada cifra sale de su pantalla y pide su permiso (eco-2)', async ({ request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico');
  for (const [t, titulo] of [['cuanto facture este mes', 'Cuánto se facturó'], ['cuanto se cobro este trimestre', 'Cuánto se cobró'], ['quien me debe', 'Ver quién debe'], ['cuanto debo', 'Cuánto se debe'], ['cuanto dinero hay en el banco', 'Cuánto dinero hay'],
    ['cuanto gastamos en los ultimos 30 dias', 'Cuánto se gastó'], ['cuanto ganamos este año', 'Cuánto se ganó'], ['itbis del mes pasado', 'ITBIS por pagar'], ['cuantos comprobantes me quedan', 'Comprobantes que quedan'], ['como van las facturas electronicas', 'Cómo van las facturas electrónicas']] as const) {
    const r = await s.enviar('eco/preguntar', { texto: t });
    expect(r, t).toMatchObject({ resultado: 'respuesta', titulo });
    expect(r.texto, t).not.toContain('No pude leer');
    expect(r.texto, t).not.toMatch(/NaN|undefined|null/);
    expect((await medico.enviar('eco/preguntar', { texto: t })).resultado, t).toBe('sin_permiso');
  }
  const cxc = await s.leer('tesoreria/cxc'), r = await s.enviar('eco/preguntar', { texto: 'quien me debe' });
  if (cxc.total) expect(r.texto).toContain(cxc.total.toLocaleString('en-US', { minimumFractionDigits: 2 }));
});

test('la esfera: enseña cada módulo, lo abre de cerca, pasa al chat y devuelve el foco', async ({ page, request }) => {
  const s = await sesion(request), r = await s.leer('eco/resumen');
  expect(r.fallas).toEqual([]);
  // «ecf» solo sale si hay una factura electrónica que atender
  expect(r.tarjetas.map((t: { clave: string }) => t.clave).filter((k: string) => k !== 'ecf')).toEqual(['agenda', 'ventas', 'por_cobrar', 'pacs', 'pacientes', 'tareas', 'inventario']);
  const medico = await (await sesion(request, 'e2e-medico')).leer('eco/resumen');
  expect(medico.tarjetas.map((t: { clave: string }) => t.clave)).not.toContain('ventas');
  await entrar(page);
  await pasarTerminos(page);
  await page.goto('/agenda');
  const eco = await abrir(page);
  await eco.getByRole('button', { name: /^Pacientes: / }).click();
  await expect(eco.getByRole('region', { name: 'Pacientes' }).getByText('Pacientes activos')).toBeVisible();
  await eco.getByRole('button', { name: 'Ver todo' }).click();
  await expect(eco.getByRole('button', { name: /^Inventario: / })).toBeVisible();
  await eco.getByRole('radio', { name: 'Chat' }).click();
  await expect(eco.getByText('Pregúntame cómo se hace algo')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(eco).toBeHidden();
  await expect(page.getByRole('button', { name: 'Preguntarle a Eco' })).toBeFocused();
});

test('el chat: contesta, lleva a la pantalla, y aprende lo que no sabía', async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page);
  await pasarTerminos(page);
  await page.goto('/agenda');
  let eco = await abrir(page);
  const campo = eco.getByRole('textbox', { name: 'Escribe tu pregunta' });
  await campo.fill('como registro a un paciente nuevo');
  await campo.press('Enter');
  await expect(eco.getByRole('heading', { name: 'Registrar un paciente' })).toBeVisible();
  await eco.getByRole('button', { name: 'Sí', exact: true }).click();
  await expect(eco.getByText('Gracias por avisar.')).toBeVisible();
  // Lo que no sabe lo dice, y ofrece por dónde seguir
  await campo.fill(NUEVA);
  await campo.press('Enter');
  await expect(eco.getByRole('heading', { name: 'Eso todavía no me lo sé' })).toBeVisible();
  // Al ir a una pantalla se cierra, y la conversación sigue al volver a abrir
  await eco.getByRole('button', { name: /Abrir Pacientes/ }).first().click();
  await expect(page).toHaveURL(/\/pacientes/);
  await expect(eco).toBeHidden();
  eco = await abrir(page);
  await eco.getByRole('radio', { name: 'Chat' }).click();
  await expect(eco.getByRole('heading', { name: 'Eso todavía no me lo sé' })).toBeVisible();
  await eco.getByRole('button', { name: 'Cerrar' }).click();

  await page.goto('/configuracion/inteligencia?s=asistente');
  await page.getByRole('button', { name: `Enseñar «${NUEVA}»` }).click();
  const modal = page.getByRole('dialog', { name: /Enseñar a Eco/ });
  await modal.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Registrar un paciente', exact: true }).click();
  await modal.getByRole('button', { name: 'Enseñar', exact: true }).click();
  await expect(modal).toBeHidden();
  eco = await abrir(page);
  await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).fill(NUEVA);
  await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).press('Enter');
  await expect(eco.getByRole('heading', { name: 'Registrar un paciente' })).toBeVisible();
  await eco.getByRole('button', { name: 'Cerrar' }).click();
  // Quitarla la olvida
  await page.getByRole('tab', { name: /Enseñadas/ }).click();
  await page.getByRole('button', { name: `Quitar «${NUEVA}»` }).click();
  await page.getByRole('button', { name: 'Quitar', exact: true }).last().click();
  await expect(page.getByRole('button', { name: `Quitar «${NUEVA}»` })).toHaveCount(0);
});

test('en una ventana baja las tarjetas no se montan: se desliza y se llega a todas', async ({ page }) => {
  await entrar(page);
  await pasarTerminos(page);
  await page.goto('/agenda');
  await abrir(page);
  const t = page.locator('[data-clave]');
  await expect(t.last()).toHaveCSS('opacity', '1', { timeout: 15_000 });
  for (const [width, height] of [[390, 664], [768, 600], [1024, 560], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const cajas = await t.evaluateAll((e) => e.map((x) => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, b: r.bottom }; }));
    const cruces = cajas.flatMap((a, i) => cajas.slice(i + 1).filter((b) => a.x < b.d - 1 && b.x < a.d - 1 && a.y < b.b - 1 && b.y < a.b - 1));
    expect(cruces, `${width}x${height}`).toEqual([]);
    for (const k of [t.first(), t.last()]) { await k.evaluate((e) => e.scrollIntoView({ block: 'nearest' })); await expect(k, `${width}x${height}`).toBeInViewport({ ratio: 1 }); }
  }
});

test('los avisos propios: los decide la API, cada quien los suyos, y se cierran o se apagan (eco-5)', async ({ page, request }) => {
  const s = await sesion(request), medico = await sesion(request, 'e2e-medico');
  try {
    // Apagados (así los deja la semilla) no dicen nada; al encenderlos, el médico nunca recibe la semana del negocio
    expect(await s.leer('eco/novedades')).toEqual({ encendidos: false, novedades: [] });
    await medico.enviar('eco/ajustar', { encendidos: true });
    const suyas = await medico.leer('eco/novedades');
    expect(suyas.encendidos).toBe(true);
    expect(suyas.novedades.map((n: { tipo: string }) => n.tipo)).not.toContain('semana');
    await medico.enviar('eco/visto', { tipo: 'dia' });
    expect((await medico.leer('eco/novedades')).novedades.map((n: { tipo: string }) => n.tipo)).not.toContain('dia');
    await medico.enviar('eco/visto', { tipo: 'otra' }, 422);

    // En pantalla, con una respuesta fija: la hora y los datos del día no cambian lo que se prueba
    const base = { clave: null, valor: 0, filas: [], tapada: false, accion: null };
    await page.route('**/api/eco/novedades', (r) => r.fulfill({ json: { encendidos: true, novedades: [
      { ...base, tipo: 'dia', titulo: 'Así va tu día', frase: 'Hoy hay 4 citas.' },
      { ...base, tipo: 'semana', titulo: 'Tu semana', frase: 'Se facturaron RD$ 1,000.00.', filas: [{ txt: 'Cobrado', valor: 'RD$ 900.00' }], tapada: true, accion: { tipo: 'modulo', clave: 'reportes', txt: 'Abrir Reportes' } }] } }));
    await entrar(page);
    await pasarTerminos(page);
    await page.goto('/pacientes');
    const aviso = page.getByRole('complementary', { name: 'Aviso de Eco' });
    await expect(aviso.getByText('Hoy hay 4 citas.')).toBeVisible({ timeout: 15_000 });
    await aviso.getByRole('button', { name: 'Cerrar el aviso' }).click();
    // El dinero sale tapado hasta que la persona lo pide
    await expect(aviso.getByText('Tu semana')).toBeVisible();
    await expect(aviso.getByText('RD$', { exact: false })).toHaveCount(0);
    await aviso.getByRole('button', { name: 'Ver el resumen' }).click();
    await expect(aviso.getByText('RD$ 900.00')).toBeVisible();
    await aviso.getByRole('button', { name: 'Apagar avisos' }).click();
    await expect(aviso).toBeHidden();
    const eco = await abrir(page);
    await expect(eco.getByRole('button', { name: 'Avisos de Eco' })).toHaveAttribute('aria-pressed', 'false');
  } finally {
    await medico.enviar('eco/ajustar', { encendidos: false });
    await s.enviar('eco/ajustar', { encendidos: false });
  }
});
