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

test('la esfera: enseña cada módulo, lo abre de cerca, pasa al chat y devuelve el foco', async ({ page, request }) => {
  const s = await sesion(request), r = await s.leer('eco/resumen');
  expect(r.fallas).toEqual([]);
  expect(r.tarjetas.map((t: { clave: string }) => t.clave)).toEqual(['agenda', 'ventas', 'pacs', 'pacientes', 'tareas', 'inventario']);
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
  await page.getByRole('option', { name: 'Registrar un paciente' }).click();
  await modal.getByRole('button', { name: 'Enseñar', exact: true }).click();
  await expect(modal).toBeHidden();
  eco = await abrir(page);
  await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).fill(NUEVA);
  await eco.getByRole('textbox', { name: 'Escribe tu pregunta' }).press('Enter');
  await expect(eco.getByRole('heading', { name: 'Registrar un paciente' })).toBeVisible();
  await eco.getByRole('button', { name: 'Cerrar' }).click();
  // Quitarla la olvida
  await page.getByRole('radio', { name: /Enseñadas/ }).click();
  await page.getByRole('button', { name: `Quitar «${NUEVA}»` }).click();
  await page.getByRole('button', { name: 'Quitar', exact: true }).last().click();
  await expect(page.getByRole('button', { name: `Quitar «${NUEVA}»` })).toHaveCount(0);
});
