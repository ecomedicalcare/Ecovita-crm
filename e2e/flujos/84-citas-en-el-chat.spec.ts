/**
 * Flujo 84 · Plan de mejoras de la IA, ronda 5: la cita se reserva, se cambia y se cancela dentro de WhatsApp (con un Meta, 4800, de
 * MENTIRA) y se termina dentro del chat de /reservar. Sin las claves del captcha la API no recibe la reserva de la página: esa
 * respuesta se finge y la ruta se prueba en que la rechaza. Todo ficticio; al terminar queda apagado.
 */
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { entrar, sesion, type Sesion } from './api';

const sufijo = Date.now().toString().slice(-7), NUMERO = '100200301', SECRETO = `secreto-citas-${sufijo}`, TEL = `1829${sufijo}`, OTRO = `1849${sufijo}`, ESTUDIO = `Densitometría ${sufijo}`;
const ids: number[] = [], enviados: string[] = [];
let meta: Server, n = 0;
const ajustes = { saludo: '', usuario_id: 0, ia: false };
const canal = (s: Sesion, activo: boolean) => s.enviar('eco/admin/canal', { canal: 'whatsapp', activo, numero: NUMERO, negocio: `555${sufijo}`, token: 'token-ficticio', secreto: SECRETO, tope: 1000 });

test.use({ extraHTTPHeaders: { 'x-forwarded-for': `10.84.${Number(sufijo) % 250}.${Math.floor(Number(sufijo) / 250) % 250}` } });
test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ request }) => {
  meta = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      const dice = (x: unknown) => void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(x));
      if (req.method === 'GET') return dice({ display_phone_number: '+1 809-555-0100', verified_name: 'Clínica Ficticia', data: [] });
      if (req.url?.includes('subscribed_apps')) return dice({ success: true });
      if (c.includes('"to"') || c.includes('recipient')) enviados.push(c);
      n += 1;
      dice({ messages: [{ id: `ci-${sufijo}-${n}` }] });
    });
  });
  await new Promise<void>((ok) => { meta.listen(4800, '127.0.0.1', ok); });
  const s = await sesion(request);
  const cat = await s.enviar('items/guardar_categoria', { nombre: `Citas E2E ${sufijo}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Estudio citas ${sufijo}`, abreviatura: 'est' });
  ids.push((await s.enviar('items/guardar', { nombre: ESTUDIO, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 2500, duracion_minutos: 30, web_visible: true, web_categoria: 'Citas E2E', web_preparacion: 'No tome calcio ese día.' })).id);
  await canal(s, true);
  await s.enviar('eco/admin/recepcion', { ...ajustes, activa: true, citas: true });
});
test.afterAll(async ({ request }) => {
  const s = await sesion(request);
  await canal(s, false);
  await s.enviar('eco/admin/recepcion', { ...ajustes, activa: false, citas: false });
  if (ids.length) await s.enviar('items/eliminar', { ids, motivo: 'Limpieza de la prueba e2e de las citas en el chat' });
  meta.closeAllConnections();
  await new Promise((ok) => { meta.close(ok); });
});

interface Sale { texto: string; botones: { id: string; title: string }[]; enlace: string }
function leer(crudo: string): Sale {
  const d = JSON.parse(crudo), i = d.interactive, a = i?.action;
  return { texto: i?.body?.text ?? d.text?.body ?? '', enlace: a?.parameters?.url ?? '',
    botones: [...(a?.buttons ?? []).map((b: { reply: { id: string; title: string } }) => b.reply), ...(a?.sections ?? []).flatMap((x: { rows: { id: string; title: string }[] }) => x.rows)] };
}
/** Escribe o toca, y espera la respuesta. */
async function dice(request: APIRequestContext, tel: string, m: string | { id: string; title: string }): Promise<Sale> {
  const antes = enviados.length, cuerpo = typeof m === 'string' ? { type: 'text', text: { body: m } } : { type: 'interactive', interactive: { type: 'button_reply', button_reply: m } };
  const data = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: NUMERO }, contacts: [{ wa_id: tel, user_id: `DO.${tel}`, profile: { name: 'Marta Ficticia' } }],
    messages: [{ id: `ci-ent-${Math.random()}`, from: tel, from_user_id: `DO.${tel}`, timestamp: String(Math.floor(Date.now() / 1000)), ...cuerpo }] } }] }] });
  expect((await request.post('/api/publico/meta', { data, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', SECRETO).update(data).digest('hex')}` } })).status()).toBe(200);
  await expect.poll(() => enviados.length, { timeout: 15_000 }).toBeGreaterThan(antes);
  return leer(enviados[antes]!);
}
const con = (s: Sale, titulo: RegExp | string) => { const b = s.botones.findLast((x) => (typeof titulo === 'string' ? x.title === titulo : titulo.test(x.title))); expect(b, `${titulo} en ${JSON.stringify(s)}`).toBeTruthy(); return b!; };
const HORA = /\d{1,2}:\d{2}/;

test('reserva, cambia y cancela sin salir de WhatsApp', async ({ request }) => {
  test.setTimeout(120_000);
  let r = await dice(request, TEL, `Quiero una cita para ${ESTUDIO}`);
  const primera = con(r, HORA);
  r = await dice(request, TEL, primera);
  expect(r.texto).toContain('¿A nombre de quién es la cita?');
  // Una pregunta en medio se contesta y la reserva sigue abierta
  expect((await dice(request, TEL, '¿Qué preparación lleva?')).texto).toMatch(/calcio[\s\S]*Su reserva sigue abierta/);
  r = await dice(request, TEL, `Rosa Ficticia`);
  if (/seguro médico/.test(r.texto)) r = await dice(request, TEL, con(r, 'Sin seguro'));
  expect(r.texto).toMatch(/Revise su cita[\s\S]*Rosa Ficticia[\s\S]*Sin seguro/);
  const confirmar = con(r, 'Confirmar');
  r = await dice(request, TEL, confirmar);
  expect(r.texto).toMatch(/su cita está confirmada[\s\S]*No tome calcio/);
  expect((await dice(request, TEL, confirmar)).texto).toContain('ya venció');

  // Otro teléfono con el mismo nombre no la encuentra
  expect((await dice(request, OTRO, 'Necesito cambiar mi cita')).texto).toContain('escriba nombre y apellido');
  expect((await dice(request, OTRO, 'Rosa Ficticia')).texto).toContain('No encontré una cita');
  // El suyo con otro nombre, tampoco
  await dice(request, TEL, 'Necesito cambiar mi cita');
  expect((await dice(request, TEL, 'Pedro Inventado')).texto).toContain('No encontré una cita');
  r = await dice(request, TEL, 'rosa ficticia');
  expect(r.texto).toContain(ESTUDIO);
  const cancelar = con(r, 'Cancelarla');
  r = await dice(request, TEL, con(r, 'Cambiar la hora'));
  r = await dice(request, TEL, con(r, HORA));
  r = await dice(request, TEL, con(r, 'Sí, cambiarla'));
  expect(r.texto).toContain('Listo, su cita quedó para');
  expect((await dice(request, TEL, cancelar)).texto).toContain('ya venció');

  await dice(request, TEL, 'Quiero cancelar mi cita');
  r = await dice(request, TEL, 'Rosa Ficticia');
  r = await dice(request, TEL, con(r, 'Cancelarla'));
  expect(r.texto).toContain('¿Seguro que quiere cancelarla?');
  expect((await dice(request, TEL, con(r, 'Sí, cancelarla'))).texto).toContain('quedó cancelada');
});

test('una emergencia a media reserva la cierra: el «sí» de después no confirma nada', async ({ request }) => {
  const otro = `1809${sufijo}`;
  let r = await dice(request, otro, `Quiero una cita para ${ESTUDIO}`);
  r = await dice(request, otro, con(r, HORA));
  r = await dice(request, otro, 'Rosa Ficticia');
  if (/seguro médico/.test(r.texto)) r = await dice(request, otro, con(r, 'Sin seguro'));
  expect(r.texto).toContain('Revise su cita');
  expect((await dice(request, otro, 'Me duele el pecho y no puedo respirar')).texto).toContain('911');
  expect((await dice(request, otro, 'sí')).texto).not.toMatch(/su cita está confirmada|Revise su cita/);
});

test('se anota en la lista de espera', async ({ request }) => {
  let r = await dice(request, OTRO, 'Póngame en la lista de espera');
  r = await dice(request, OTRO, con(r, 'Lista de espera'));
  expect(r.texto).toContain('¿A nombre de quién le anoto');
  expect((await dice(request, OTRO, 'Julia Ficticia')).texto).toContain('Le avisaremos');
});

test('en la página se termina dentro del chat', async ({ page }) => {
  let manda: Record<string, unknown> = {}, ocupada = true;
  await page.route('**/api/publico/recepcion/cita', (ruta) => {
    manda = ruta.request().postDataJSON();
    if (ocupada) { ocupada = false; return ruta.fulfill({ status: 422, json: { success: false, error: 'Esa hora se acaba de ocupar. Elija otra hora libre.', codigo: 'ocupada' } }); }
    return ruta.fulfill({ json: { ok: true, codigo: 'codigo-ficticio', estado: 'confirmada' } });
  });
  await page.goto('/reservar?ayuda=1');
  const p = page.getByRole('dialog', { name: 'Recepcionista en línea' });
  await p.getByLabel('Escriba su pregunta').fill(ESTUDIO);
  await p.getByRole('button', { name: 'Enviar' }).click();
  await p.getByRole('button', { name: /^Reservar el/ }).first().click();
  const reservar = p.getByRole('button', { name: 'Reservar cita' });
  await reservar.click();
  await expect(p.getByText('Escriba nombre y apellido.')).toBeVisible();
  await p.getByLabel(/^Nombre y apellido/).fill('Rosa Ficticia');
  await p.getByLabel(/^Teléfono/).fill('8095550147');
  await p.getByRole('checkbox', { name: /Acepto el/ }).click();
  await reservar.click();
  // Se ocupó: vuelve a las horas y lo escrito se queda
  await p.getByRole('alert').getByRole('button', { name: 'Ver otras horas' }).click();
  await p.getByRole('button', { name: /^Reservar el/ }).last().click();
  await expect(p.getByLabel(/^Nombre y apellido/)).toHaveValue('Rosa Ficticia');
  await reservar.click();
  await expect(p.getByText(/su cita está confirmada: Densitometría/)).toBeVisible();
  await expect(p.getByText('No tome calcio ese día.')).toBeVisible();
  await expect(p.getByRole('link', { name: 'Cambiar o cancelar' })).toHaveAttribute('href', '/mi-cita?c=codigo-ficticio');
  expect(manda).toMatchObject({ nombre: 'Rosa Ficticia', acepta: true, ars_id: 0 });
});

test('se enciende en Configuración y apagada no reserva', async ({ page, request }) => {
  // Sin comprobar que es una persona, la ruta no reserva
  expect((await request.post('/api/publico/recepcion/cita', { data: { item: ids[0], fecha: '2099-01-01', hora: '09:00', nombre: 'Rosa Ficticia', telefono: '8095550147', acepta: true } })).status()).toBeGreaterThanOrEqual(400);
  await entrar(page);
  await page.goto('/configuracion/inteligencia?s=asistente');
  const pest = page.getByRole('tab', { name: 'Recepcionista' });
  await expect(async () => { await pest.click(); await expect(pest).toHaveAttribute('aria-selected', 'true', { timeout: 1500 }); }).toPass();
  const sw = page.getByRole('checkbox', { name: 'Citas dentro del chat' });
  await expect(sw).toBeChecked();
  await page.getByText('Citas dentro del chat', { exact: true }).click();
  await page.getByRole('button', { name: 'Guardar' }).first().click();
  await expect.poll(async () => (await (await sesion(request)).leer('eco/admin/recepcion')).citas).toBe(false);
  const r = await dice(request, OTRO, `Quiero una cita para ${ESTUDIO}`);
  expect((await dice(request, OTRO, con(r, HORA))).enlace).toContain('/reservar?');
});
