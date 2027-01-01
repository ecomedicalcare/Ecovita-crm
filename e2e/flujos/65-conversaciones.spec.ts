/**
 * Flujo 65 · eco-8b: la recepcionista por WhatsApp, Instagram y Messenger con un Meta de MENTIRA (127.0.0.1:4800). Apagados no entra nada; se
 * conectan en Configuraciones; contesta, manda el enlace con el turno, avisa de una emergencia, pasa a una persona y la clínica
 * sigue en Conversaciones. Todo ficticio; al terminar quedan apagados.
 */
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { entrar, sesion } from './api';

type Cuerpo = { to?: string; recipient?: string | { id: string }; text?: { body: string }; interactive?: { type: string; body: { text: string }; action: { buttons?: { reply: { id: string; title: string } }[]; sections?: { rows: { id: string; title: string }[] }[]; parameters?: { url: string } } }; messaging_type?: string; message?: { text: string; quick_replies?: { payload: string }[] } };
const sufijo = Date.now().toString().slice(-7), NUMERO = '100200300', SECRETO = `secreto-ficticio-${sufijo}`, SERVICIO = `Mamografía ficticia ${sufijo}`;
const enviados: Cuerpo[] = [];
let falso: Server, cae = false, n = 0, item = 0;

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ request }) => {
  falso = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      const di = (d: object, s = 200) => void res.writeHead(s, { 'content-type': 'application/json' }).end(JSON.stringify(d));
      if (req.headers.authorization !== 'Bearer token-ficticio') return di({ error: { code: 190, message: 'Invalid token' } }, 401);
      if (req.method === 'GET') return di(req.url!.includes('fields=id,name') ? { id: '7001', name: 'Página Ficticia' } : req.url!.includes('first_name') ? { first_name: 'Luz', last_name: 'Messenger' } : req.url!.includes('/me?') ? { user_id: '9001', username: 'clinica.ficticia' } : req.url!.includes('display_phone') ? { display_phone_number: '+1 809-555-0100', verified_name: 'Clínica Ficticia' } : { name: 'Rosa Instagram', username: 'rosa' });
      if (req.url!.includes('subscribed_apps')) return di({ success: true });
      if (cae) return di({ error: { code: 131047, message: 'Re-engagement message' } }, 400);
      enviados.push(JSON.parse(c) as Cuerpo);
      n += 1;
      di({ messages: [{ id: `sal-${sufijo}-${n}` }], message_id: `sal-${sufijo}-${n}` });
    });
  });
  await new Promise<void>((ok) => { falso.listen(4800, '127.0.0.1', ok); });
  const s = await sesion(request), cat = await s.enviar('items/guardar_categoria', { nombre: `Conversaciones E2E ${sufijo}`, tipo_item: 'servicio' }), uni = await s.enviar('items/guardar_unidad', { nombre: `Estudio conversación ${sufijo}`, abreviatura: 'est' });
  item = (await s.enviar('items/guardar', { nombre: SERVICIO, tipo_item: 'servicio', categoria_id: cat.id, unidad_id: uni.id, precio: 1800, duracion_minutos: 30, web_visible: true, web_categoria: 'Conversaciones E2E' })).id;
});
const apagar = async (request: APIRequestContext) => { const s = await sesion(request); for (const canal of ['whatsapp', 'instagram', 'messenger']) await s.enviar('eco/admin/canal', { canal, activo: false, numero: canal === 'whatsapp' ? NUMERO : '', tope: 1000 }); };
test.afterAll(async ({ request }) => {
  await apagar(request);
  if (item) await (await sesion(request)).enviar('items/eliminar', { ids: [item], motivo: 'Limpieza de la prueba e2e de Conversaciones' });
  falso.closeAllConnections();
  await new Promise((ok) => { falso.close(ok); });
});

const meta = (request: APIRequestContext, cuerpo: object, secreto = SECRETO) => {
  const data = JSON.stringify(cuerpo);
  return request.post('/api/publico/meta', { data, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', secreto).update(data).digest('hex')}` } });
};
const wa = (tel: string, m: object, nombre = 'Ana Ficticia') => ({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: NUMERO }, contacts: [{ wa_id: tel, user_id: `DO.${tel}`, profile: { name: nombre } }],
  messages: [{ id: `ent-${sufijo}-${Math.random()}`, from: tel, from_user_id: `DO.${tel}`, timestamp: String(Math.floor(Date.now() / 1000)), ...m }] } }] }] });
const texto = (body: string) => ({ type: 'text', text: { body } }), toca = (id: string, title: string) => ({ type: 'interactive', interactive: { type: 'list_reply', list_reply: { id, title } } });
/** Escribe el paciente y espera lo que contesta la recepcionista. */
async function escribe(request: APIRequestContext, cuerpo: object): Promise<Cuerpo> {
  const antes = enviados.length;
  expect((await meta(request, cuerpo)).status()).toBe(200);
  await expect.poll(() => enviados.length, { timeout: 15_000 }).toBe(antes + 1);
  return enviados.at(-1)!;
}
const dicho = (c: Cuerpo) => c.interactive?.body.text ?? c.text?.body ?? c.message?.text ?? '';
const TEL = `1809${sufijo}`, IG = `77${sufijo}`;

test('apagados: nadie entra sin la firma de Meta', async ({ request }) => {
  await apagar(request);
  expect((await meta(request, wa(TEL, texto('Hola')), 'otra')).status()).toBe(403);
  expect((await request.post('/api/publico/meta', { data: {} })).status()).toBe(403);
  expect((await request.get('/api/publico/meta?hub.mode=subscribe&hub.verify_token=mala&hub.challenge=1')).status()).toBe(403);
});

const conectar = async (page: Page, canal: string, token: string) => {
  // El aviso de lo guardado antes puede quedar sobre el interruptor, y con el ratón encima no se cierra nunca
  await page.mouse.move(0, 0);
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: `Configurar ${canal}` }).click();
  const m = page.getByRole('dialog', { name: `Conectar ${canal}` });
  await m.getByText(`La recepcionista contesta por ${canal}`).click();
  await expect(m.getByLabel(`La recepcionista contesta por ${canal}`)).toBeChecked();
  if (canal === 'WhatsApp') await m.getByLabel('Identificador del número').fill(NUMERO);
  await m.getByLabel('Token de acceso').fill(token);
  await m.getByLabel('Clave secreta de la app').fill(SECRETO);
  await m.getByRole('button', { name: 'Guardar' }).click();
  return m;
};
test('se conectan en Configuraciones y no se encienden con un token malo', async ({ page, request }) => {
  await entrar(page);
  // El camino viejo lleva al nuevo
  await page.goto('/configuracion/inteligencia?s=asistente');
  await page.getByRole('tab', { name: 'Recepcionista' }).click();
  await page.getByRole('link', { name: 'Abrir Canales' }).click();
  await expect(page).toHaveURL(/\/comunicacion\?s=canales$/);
  const zona = page.getByRole('region', { name: 'WhatsApp, Instagram y Messenger' });
  await expect(zona.getByText('Apagado')).toHaveCount(3);
  const m = await conectar(page, 'WhatsApp', 'malo');
  await expect(m.getByText('Meta no acepta el token')).toBeVisible();
  await m.getByLabel('Token de acceso').fill('token-ficticio');
  await m.getByRole('button', { name: 'Guardar' }).click();
  await expect(m).toHaveCount(0);
  await expect(zona.getByText('Conectada con Clínica Ficticia')).toBeVisible();
  await expect(await conectar(page, 'Instagram', 'token-ficticio')).toHaveCount(0);
  await expect(zona.getByText('Encendido')).toHaveCount(2);
  await expect(await conectar(page, 'Messenger', 'token-ficticio')).toHaveCount(0);
  await expect(zona.getByText('Conectada con Página Ficticia')).toBeVisible();
  const p = await (await sesion(request)).leer('eco/admin/canales');
  expect(JSON.stringify(p)).not.toMatch(/token-ficticio|secreto-ficticio/);
  const r = await request.get(`/api/publico/meta?hub.mode=subscribe&hub.verify_token=${p.verificar}&hub.challenge=12345`);
  expect(await r.text()).toBe('12345');
});

test('por WhatsApp contesta, busca el turno y manda el enlace que lo deja elegido', async ({ page, request }) => {
  const hola = await escribe(request, wa(TEL, texto(`¿Cuánto cuesta la ${SERVICIO}?`)));
  expect(hola.to).toBe(TEL);
  expect(dicho(hola)).toContain('asistente automática');
  expect(dicho(hola)).toContain('RD$1,800');
  const dias = await escribe(request, wa(TEL, texto('quiero una cita')));
  const fila = (dias.interactive?.action.sections ?? []).flatMap((s) => s.rows).find((f) => f.id.startsWith(`h:${item}:`));
  expect(fila, JSON.stringify(dias)).toBeTruthy();
  const fin = await escribe(request, wa(TEL, toca(fila!.id, fila!.title))), url = new URL(fin.interactive!.action.parameters!.url);
  expect(fin.interactive!.type).toBe('cta_url');
  await page.goto(url.pathname + url.search);
  await expect(page.getByRole('heading', { name: '¿Quién viene a la cita?' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(SERVICIO).first()).toBeVisible();
  await expect(page).toHaveURL(/\/reservar\?paso=3$/);
  // Un servicio que no existe empieza desde el principio
  await page.goto('/reservar?item=99999999&fecha=2027-01-04&hora=09:00');
  await expect(page.getByRole('heading', { name: '¿Qué servicio necesita?' })).toBeVisible({ timeout: 20_000 });
});

test('una emergencia va al 911 y el mismo mensaje no se contesta dos veces', async ({ request }) => {
  const m = wa(`1829${sufijo}`, texto('me duele mucho el pecho'), 'Luis Ficticio');
  expect(dicho(await escribe(request, m))).toContain('911');
  const antes = enviados.length;
  expect((await meta(request, m)).status()).toBe(200);
  await new Promise((ok) => { setTimeout(ok, 1500); });
  expect(enviados.length).toBe(antes);
});

test('pide una persona: la recepcionista se calla y la clínica sigue en Conversaciones', async ({ page, request }) => {
  expect(dicho(await escribe(request, wa(TEL, texto('quiero hablar con una persona'))))).toContain('alguien de la clínica');
  await entrar(page);
  await page.goto('/comunicacion');
  const lista = page.getByRole('region', { name: 'Lista de conversaciones' });
  await lista.getByLabel('Buscar por nombre, teléfono o mensaje').fill(TEL.slice(1));
  await lista.getByRole('button', { name: /Ana Ficticia/ }).click();
  const chat = page.getByRole('region', { name: 'Conversación con Ana Ficticia' });
  await expect(chat.getByText('Espera a alguien de la clínica')).toBeVisible();
  // Con una persona, la recepcionista no se mete
  const antes = enviados.length;
  await meta(request, wa(TEL, texto('¿Cuál es su horario?')));
  await expect(chat.getByText('¿Cuál es su horario?')).toBeVisible({ timeout: 15_000 });
  expect(enviados.length).toBe(antes);
  await chat.getByLabel('Tu respuesta').fill('Buenas, le atiende recepción.');
  await chat.getByRole('button', { name: 'Enviar' }).click();
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('');
  expect(enviados.at(-1)).toMatchObject({ to: TEL, text: { body: 'Buenas, le atiende recepción.' } });
  await expect(chat.getByText('· Enviado').last()).toBeVisible();
  // Si Meta no lo manda, se dice y lo escrito no se pierde
  cae = true;
  await chat.getByLabel('Tu respuesta').fill('Otra cosa.');
  await chat.getByRole('button', { name: 'Enviar' }).click();
  await expect(chat.getByRole('alert').first()).toContainText('24 horas');
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('Otra cosa.');
  cae = false;
  await chat.getByRole('button', { name: 'Devolver a la recepcionista' }).click();
  await expect(chat.getByText('La recepcionista contesta', { exact: true })).toBeVisible();
  expect(dicho(await escribe(request, wa(TEL, texto('¿Cuál es su horario?'))))).toMatch(/lunes|horario/i);
});

test('por Instagram contesta con opciones numeradas y vale escribir el número', async ({ request }) => {
  const ig = (m: object) => ({ object: 'instagram', entry: [{ id: '9001', messaging: [{ sender: { id: IG }, recipient: { id: '9001' }, timestamp: Date.now(), message: { mid: `ig-${sufijo}-${Math.random()}`, ...m } }] }] });
  const r = await escribe(request, ig({ text: 'Hola' }));
  expect(r).toMatchObject({ recipient: { id: IG } });
  expect(dicho(r)).toContain('1. ');
  expect(r.message!.quick_replies!.length).toBeGreaterThan(0);
  expect(dicho(await escribe(request, ig({ text: '1' })))).not.toBe(dicho(r));
  const c = await (await sesion(request)).leer('conversaciones/listar?ver=todas&q=Rosa') as { filas: { nombre: string; canal: string }[] };
  expect(c.filas[0]).toMatchObject({ nombre: 'Rosa Instagram', canal: 'instagram' });
});

test('por Messenger contesta igual, se filtra en la bandeja y la clínica sigue', async ({ page, request }) => {
  const PSID = `66${sufijo}`, ms = (x: object, pagina = '7001') => ({ object: 'page', entry: [{ id: pagina, messaging: [{ sender: { id: PSID }, recipient: { id: '7001' }, timestamp: Date.now(), ...x }] }] });
  const r = await escribe(request, ms({ postback: { title: 'Empezar', payload: 'INICIO' } }));
  expect(r).toMatchObject({ recipient: { id: PSID }, messaging_type: 'RESPONSE' });
  expect(dicho(r)).toContain('1. ');
  expect(dicho(await escribe(request, ms({ message: { mid: `ms-${sufijo}-1`, text: 'quiero hablar con una persona' } })))).toContain('alguien de la clínica');
  // Lo de otra página no entra
  const antes = enviados.length;
  expect((await meta(request, ms({ message: { mid: `ms-${sufijo}-2`, text: 'Hola' } }, '9999'))).status()).toBe(200);
  await entrar(page);
  await page.goto('/comunicacion');
  const lista = page.getByRole('region', { name: 'Lista de conversaciones' });
  await lista.getByRole('combobox', { name: 'Canal' }).click();
  await page.getByRole('option', { name: 'Messenger' }).click();
  await lista.getByRole('button', { name: /Luz Messenger/ }).first().click();
  const chat = page.getByRole('region', { name: 'Conversación con Luz Messenger' });
  await chat.getByLabel('Tu respuesta').fill('Buenas, le atiende recepción.');
  await chat.getByRole('button', { name: 'Enviar' }).click();
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('');
  expect(enviados.length).toBe(antes + 1);
  expect(enviados.at(-1)).toMatchObject({ recipient: { id: PSID }, message: { text: 'Buenas, le atiende recepción.' } });
  // Si contestan desde la página de Facebook, queda escrito aquí
  await meta(request, ms({ sender: { id: '7001' }, recipient: { id: PSID }, message: { mid: `ms-${sufijo}-3`, text: 'Le escribo desde la página', is_echo: true } }));
  await expect(chat.getByText('Le escribo desde la página')).toBeVisible({ timeout: 15_000 });
  await expect(chat.getByText(/Desde la página de Facebook/)).toBeVisible();
});

test('un solo menú: el enlace viejo abre la misma conversación y quien solo atiende no ve la configuración', async ({ page, request }) => {
  const { id } = (await (await sesion(request)).leer('conversaciones/listar?ver=todas&q=Rosa')).filas[0] as { id: number };
  await entrar(page);
  await page.goto(`/conversaciones?ver=${id}`);
  await expect(page).toHaveURL(new RegExp(`/comunicacion\\?ver=${id}$`));
  await expect(page.getByRole('region', { name: 'Conversación con Rosa Instagram' })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveText(['Conversaciones', 'Recepcionista', 'Canales']);
  // Con ajustes a medio cambiar, pregunta antes de soltar la pestaña
  await page.getByRole('tab', { name: 'Canales' }).click();
  await page.getByLabel('Avisar cuando espere más de (minutos)').fill('77');
  await page.getByRole('tab', { name: 'Recepcionista' }).click();
  await page.getByRole('button', { name: 'Salir sin guardar' }).click();
  await expect(page).toHaveURL(/s=recepcionista$/);
  const permiso = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q]);
  permiso("INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT id, 'puede_atender_conversaciones' FROM seguridad.usuarios WHERE usuario = 'e2e-medico' ON CONFLICT DO NOTHING");
  try {
    const otra = await page.context().browser()!.newPage({ baseURL: 'http://localhost:5173' });
    await entrar(otra, 'e2e-medico');
    await otra.goto('/comunicacion?s=canales');
    await expect(otra.getByRole('region', { name: 'Lista de conversaciones' })).toBeVisible();
    await expect(otra.getByRole('tab')).toHaveCount(0);
    await expect(otra.getByRole('button', { name: /^Configurar/ })).toHaveCount(0);
    expect((await request.get('/api/eco/admin/canales', { headers: (await sesion(request, 'e2e-medico')).headers })).status()).toBe(403);
    await otra.close();
  } finally {
    permiso("DELETE FROM seguridad.usuario_permisos p USING seguridad.usuarios u WHERE u.id = p.usuario_id AND u.usuario = 'e2e-medico' AND p.permiso = 'puede_atender_conversaciones'");
  }
});

test('sin el permiso no se leen', async ({ request }) => {
  const s = await sesion(request, 'e2e-medico');
  expect((await request.get('/api/conversaciones/listar', { headers: s.headers })).status()).toBe(403);
});
