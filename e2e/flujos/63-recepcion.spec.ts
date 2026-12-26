/**
 * eco-8 · La recepcionista en línea de /reservar: apagada no aparece; encendida contesta, manda al 911 si hay una alarma, no
 * enseña citas de nadie, busca turnos reales y deja la reserva en «Sus datos»; «Que me llamen» exige datos y consentimiento
 * (sin las claves del captcha la API no lo recibe: la tarea se prueba en eco-8-recepcion.test.ts) y lo que no supo se contesta en Configuraciones. Todo ficticio; al terminar queda apagada como de fábrica.
 */
import { expect, test, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

const sufijo = Date.now().toString().slice(-6);
const NOMBRES = [`Densitometría ficticia ${sufijo}`, `Ecocardiograma ficticio ${sufijo}`];
const ids: number[] = [];
let uid = 0;
const ajustes = async (request: Parameters<typeof sesion>[0], d: object) => (await sesion(request)).enviar('eco/admin/recepcion', { activa: true, saludo: '', usuario_id: uid, ...d });

/** Quita lo que esta prueba le enseñó: si queda de otra corrida, ya sabe la respuesta y no hay nada pendiente que contestar. */
const olvidar = async (s: Awaited<ReturnType<typeof sesion>>) => {
  const { respuestas } = await s.leer('eco/admin/recepcion') as { respuestas: { id: number; pregunta: string }[] };
  for (const r of respuestas.filter((x) => x.pregunta.startsWith('¿Tienen parqueo techado'))) await s.enviar('eco/admin/recepcion_quitar', { id: r.id });
};

// Una IP ficticia por corrida: el límite por IP no se arrastra de una a otra
test.use({ extraHTTPHeaders: { 'x-forwarded-for': `10.63.${Number(sufijo) % 250}.${Math.floor(Number(sufijo) / 250) % 250}` } });
test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ request }) => {
  const s = await sesion(request);
  await olvidar(s);
  const cat = await s.enviar('items/guardar_categoria', { nombre: `Recepción E2E ${sufijo}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Estudio recepción ${sufijo}`, abreviatura: 'est' });
  for (const nombre of NOMBRES) {
    const r = await s.enviar('items/guardar', { nombre, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 2500, duracion_minutos: 30, web_visible: true, web_categoria: 'Recepción E2E', web_preparacion: 'Venga con ropa cómoda.' });
    ids.push(r.id);
  }
  uid = (await s.leer('eco/admin/recepcion')).usuarios[0].id;
});
test.afterAll(async ({ request }) => {
  await olvidar(await sesion(request));
  await ajustes(request, { activa: false, usuario_id: 0 });
  if (ids.length) await (await sesion(request)).enviar('items/eliminar', { ids, motivo: 'Limpieza de la prueba e2e de la recepcionista' });
});

const panel = (p: Page) => p.getByRole('dialog', { name: 'Recepcionista en línea' });
async function preguntar(p: Page, texto: string) {
  await panel(p).getByLabel('Escriba su pregunta').fill(texto);
  await panel(p).getByRole('button', { name: 'Enviar' }).click();
  await expect(panel(p).getByRole('log')).toHaveAttribute('aria-busy', 'false');
}

test('apagada no se ve ni contesta', async ({ page, request }) => {
  await ajustes(request, { activa: false });
  expect((await request.post('/api/publico/recepcion', { data: { texto: 'hola' } })).status()).toBe(409);
  await page.goto('/reservar');
  await expect(page.getByRole('heading', { name: '¿Qué servicio necesita?' })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-recepcion]')).toHaveCount(0);
});

test('contesta, avisa de una emergencia y deja el turno en «Sus datos»', async ({ page, request }) => {
  await ajustes(request, {});
  await page.goto('/reservar');
  await page.locator('[data-recepcion]').click({ timeout: 20_000 });
  const p = panel(page);
  await expect(p.getByText('Asistente automática')).toBeVisible();
  await preguntar(page, 'Tengo un dolor fuerte en el pecho');
  await expect(p.getByRole('alert')).toContainText('911');
  await expect(p.getByRole('link', { name: 'Llamar al 911' })).toHaveAttribute('href', 'tel:911');
  await preguntar(page, '¿A qué hora es la cita de Ana Pérez?');
  await expect(p.getByText('aquí no puedo ver las citas de nadie')).toBeVisible();
  await preguntar(page, `cuánto cuesta la densitometria ${sufijo}`);
  await expect(p.getByText(`${NOMBRES[0]}: RD$2,500`)).toBeVisible();
  await p.getByRole('button', { name: 'Ver horas libres' }).click();
  await p.getByRole('button', { name: /^Reservar el/ }).first().click();
  await expect(p).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '¿Quién viene a la cita?' })).toBeFocused();
  await expect(page.getByText(NOMBRES[0]!).first()).toBeVisible();
});

test('«Que me llamen» exige los datos, el consentimiento y la verificación', async ({ page }) => {
  await page.goto('/reservar?ayuda=1');
  await expect(panel(page)).toBeVisible({ timeout: 20_000 });
  await preguntar(page, 'quiero hablar con una persona');
  const p = panel(page);
  await p.getByRole('button', { name: 'Que me llamen' }).click();
  await p.getByRole('button', { name: 'Enviar' }).click();
  await expect(p.getByLabel('Nombre y apellido')).toBeFocused();
  await p.getByLabel('Nombre y apellido').fill(`Rosa Ficticia ${sufijo}`);
  await p.getByLabel('Teléfono').fill('8095550100');
  await p.getByLabel('¿En qué le ayudamos?').fill('Quiero saber si atienden a domicilio.');
  await p.getByRole('checkbox').click();
  await p.getByRole('button', { name: 'Enviar' }).click();
  await expect(p.getByText('No se pudo enviar')).toBeVisible();
  await p.getByRole('button', { name: 'Volver' }).click();
  await expect(p.getByText('quiero hablar con una persona')).toBeVisible();
});

test('lo que no supo se contesta en Configuraciones y ya lo sabe', async ({ page, request }) => {
  const raro = `¿Tienen parqueo techado ${'bcdfgh'[Number(sufijo) % 6]}?`;
  expect((await request.post('/api/publico/recepcion', { data: { texto: raro } })).status()).toBe(200);
  await entrar(page);
  const t = page.getByRole('button', { name: 'Acepto los términos' });
  await page.addLocatorHandler(t, () => t.click());
  await page.goto('/configuracion/inteligencia?s=asistente');
  const pest = page.getByRole('tab', { name: 'Recepcionista' });
  await expect(async () => { await pest.click(); await expect(pest).toHaveAttribute('aria-selected', 'true', { timeout: 1500 }); }).toPass();
  await page.getByRole('button', { name: `Contestar «${raro}»` }).click();
  await page.getByRole('dialog').getByLabel('Respuesta').fill('Sí, hay parqueo gratis para pacientes.');
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('button', { name: `Contestar «${raro}»` })).toHaveCount(0);
  const r = await (await request.post('/api/publico/recepcion', { data: { texto: raro } })).json();
  expect(r.texto).toBe('Sí, hay parqueo gratis para pacientes.');
});
