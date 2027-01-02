/**
 * Flujo 92 · Comunicación, ronda 3: todo en el mismo hilo, con un Meta de MENTIRA (4800). Los avisos que envía Ecognia salen en la
 * conversación del paciente sin su enlace; quien escribió por WhatsApp y por Instagram se une cuando alguien lo confirma, se contesta
 * por el canal que toca y se puede separar. Todo ficticio; al terminar queda apagado y sin los avisos de la prueba.
 */
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { entrar, hoy, sesion, type Sesion } from './api';

const sufijo = Date.now().toString().slice(-7), NUMERO = '100200302', SECRETO = `secreto-hilo-${sufijo}`, TEL = `1829${sufijo}`, IG = `77${sufijo}`, NOMBRE = `Ofelia ${sufijo}`, CITA = `HILO-E2E ${sufijo}`;
const sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE!, '-c', q], { encoding: 'utf8' }).trim();
const enviados: { url: string; c: string }[] = [];
let meta: Server, cita = 0;
const canal = (s: Sesion, c: 'whatsapp' | 'instagram', activo: boolean) => s.enviar('eco/admin/canal', { canal: c, activo, numero: c === 'whatsapp' ? NUMERO : '', token: 'token-ficticio', secreto: SECRETO, tope: 1000 });

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ request }) => {
  meta = createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => {
      const url = req.url ?? '', get = req.method === 'GET';
      if (!get && !url.includes('subscribed')) enviados.push({ url, c });
      const r = get ? (url.includes('/me?') ? { user_id: `9${sufijo}`, username: 'clinica.ficticia' } : url.includes('display_phone') ? { display_phone_number: '+1 809-555-0100', verified_name: 'Clínica Ficticia' } : { name: NOMBRE, username: 'ofelia' })
        : url.includes('subscribed') ? { success: true } : { messages: [{ id: `hi-${sufijo}-${enviados.length}` }], message_id: `hi-${sufijo}-${enviados.length}` };
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(r));
    });
  });
  await new Promise<void>((ok) => { meta.listen(4800, '127.0.0.1', ok); });
  const s = await sesion(request);
  await canal(s, 'whatsapp', true); await canal(s, 'instagram', true);
  const r = await s.enviar('agenda/guardar', { uuid: crypto.randomUUID(), nombre: 'Ofelia', apellido: 'Ficticia', telefono: TEL.slice(1), fecha: new Date(Date.parse(hoy()) + 2 * 86_400_000).toISOString().slice(0, 10), hora: '10:00',
    estudios: [{ estudio: CITA, costo: 100, descuento_tipo: 'porcentaje', descuento_valor: 0 }], forzar: true });
  cita = r.id;
  sql(`INSERT INTO sistema.notificaciones_log (cita_id, tipo, canal, telefono, mensaje_enviado, estado, fecha_envio) VALUES
    (${cita}, 'recordatorio', 'whatsapp', '+${TEL}', 'Ofelia, le recordamos su cita. Cámbiela en https://clinica.test/mi-cita?c=secreto-${sufijo}', 'enviado', now() - interval '1 hour'),
    (${cita}, 'cambio_cita', 'email', NULL, 'Su cita cambió de hora ${sufijo}', 'fallido', now() - interval '50 minutes'),
    (NULL, 'pacs', 'whatsapp', '+${TEL}', 'Informe privado https://clinica.test/i/${sufijo}', 'enviado', now() - interval '40 minutes'),
    (NULL, 'aviso_equipo', 'whatsapp', '+${TEL}', 'Solo para el personal ${sufijo}', 'enviado', now() - interval '30 minutes')`);
});
test.afterAll(async ({ request }) => {
  const s = await sesion(request);
  await canal(s, 'whatsapp', false); await canal(s, 'instagram', false);
  sql(`DELETE FROM sistema.notificaciones_log WHERE cita_id = ${cita} OR telefono = '+${TEL}'`);
  meta.closeAllConnections(); await new Promise((ok) => { meta.close(ok); });
});

async function recibe(request: APIRequestContext, cuerpo: object) {
  const data = JSON.stringify(cuerpo);
  expect((await request.post('/api/publico/meta', { data, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', SECRETO).update(data).digest('hex')}` } })).status()).toBe(200);
}
const whatsapp = (request: APIRequestContext, body: string, tel = TEL, nombre = NOMBRE) => recibe(request, { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: NUMERO }, contacts: [{ wa_id: tel, profile: { name: nombre } }],
  messages: [{ id: `hi-w-${Math.random()}`, from: tel, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body } }] } }] }] });
const instagram = (request: APIRequestContext, text: string) => recibe(request, { object: 'instagram', entry: [{ id: `9${sufijo}`, messaging: [{ sender: { id: IG }, recipient: { id: `9${sufijo}` }, timestamp: Date.now(), message: { mid: `hi-i-${Math.random()}`, text } }] }] });
const buscar = async (s: Sesion) => Object.fromEntries((await s.leer(`conversaciones/listar?ver=todas&q=${encodeURIComponent(NOMBRE)}`)).filas.map((f: { canal: string; id: number }) => [f.canal, f.id])) as Record<string, number>;

test('los avisos se leen en la conversación y los canales de una persona se unen', async ({ page, request }) => {
  test.setTimeout(150_000);
  await whatsapp(request, 'Quiero hablar con una persona');
  await instagram(request, 'Necesito que me llame una persona, por favor');
  const s = await sesion(request);
  await expect.poll(async () => Object.keys(await buscar(s)).sort(), { timeout: 15_000 }).toEqual(['instagram', 'whatsapp']);
  const ids = await buscar(s);

  await page.setViewportSize({ width: 1440, height: 900 });
  await entrar(page);
  await page.goto(`/comunicacion?ver=${ids.whatsapp}`);
  const chat = page.getByRole('region', { name: `Conversación con ${NOMBRE}` }), ficha = page.getByRole('region', { name: 'Ficha del paciente' });
  await expect(chat.getByText('Recordatorio de la cita')).toBeVisible({ timeout: 20_000 });
  await expect(chat.getByText(/^Ofelia, le recordamos su cita/)).toBeVisible();
  await expect(chat.getByText(`Asunto: Su cita cambió de hora ${sufijo}`)).toBeVisible();
  await expect(chat.getByText('No salió.')).toBeVisible();
  await expect(chat.getByText('Documento', { exact: true })).toBeVisible();
  for (const oculto of [`secreto-${sufijo}`, 'Informe privado', 'Solo para el personal']) await expect(chat.getByText(oculto)).toHaveCount(0);
  await expect(chat.getByRole('link', { name: 'Ver la cita' }).first()).toHaveAttribute('href', `/agenda?cita=${cita}`);

  // Por Instagram no se sabe el teléfono: ni citas ni avisos hasta que alguien confirma que es la misma persona
  await page.goto(`/comunicacion?ver=${ids.instagram}`);
  await expect(chat.getByText('Necesito que me llame una persona, por favor')).toBeVisible();
  await expect(chat.getByText('Recordatorio de la cita')).toHaveCount(0);
  await ficha.getByRole('button', { name: 'Unir conversación' }).click();
  const unir = page.getByRole('dialog', { name: 'Unir canales' });
  await expect(unir.getByText('Con el mismo nombre')).toBeVisible();
  await unir.getByRole('button', { name: `Unir con ${NOMBRE}, WhatsApp` }).click();
  await page.getByRole('button', { name: 'Sí, unir' }).click();
  await expect(unir).toHaveCount(0);
  await expect(chat.getByText('Quiero hablar con una persona')).toBeVisible();
  await expect(chat.getByText('Recordatorio de la cita')).toBeVisible();
  await expect(ficha.getByText(CITA)).toBeVisible();

  // Se contesta por el canal abierto; al cambiar de canal, el borrador del otro no se pierde
  const canales = chat.getByRole('radiogroup', { name: 'Por dónde contestar' }), antes = enviados.length;
  await chat.getByLabel('Tu respuesta').fill('Borrador para Instagram');
  await canales.getByRole('radio', { name: 'WhatsApp' }).click();
  await expect(page).toHaveURL(new RegExp(`ver=${ids.whatsapp}`));
  await expect(canales.getByRole('radio', { name: 'WhatsApp' })).toBeFocused();
  await expect(chat.getByText('Por Instagram también espera respuesta.')).toBeVisible();
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('');
  await chat.getByLabel('Tu respuesta').fill('Le llamamos ahora.');
  await chat.getByRole('button', { name: 'Enviar' }).click();
  // Primero que salga: el texto ya se ve en el campo mientras se escribe, así que verlo no dice que se mandó
  await expect.poll(() => enviados.length).toBe(antes + 1);
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('');
  await expect(chat.getByText('Le llamamos ahora.')).toBeVisible();
  expect(JSON.parse(enviados.at(-1)!.c)).toMatchObject({ to: TEL });
  // La de Instagram sigue esperando respuesta: contestar por uno no da por atendido el otro
  expect((await s.leer(`conversaciones/abrir?id=${ids.instagram}`)).pendiente).toBe(true);
  expect((await s.leer(`conversaciones/abrir?id=${ids.whatsapp}`)).pendiente).toBe(false);
  await canales.getByRole('radio', { name: 'Instagram' }).click();
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('Borrador para Instagram');

  // La separa otra persona desde su equipo: aquí tampoco queda a la vista el paciente del otro canal
  await expect(ficha.getByText(CITA)).toBeVisible();
  await s.enviar('conversaciones/separar', { id: ids.instagram });
  await expect(ficha.getByText(CITA)).toHaveCount(0, { timeout: 15_000 });
  await s.enviar('conversaciones/unir', { id: ids.instagram, con: ids.whatsapp });
  await expect(ficha.getByText(CITA)).toBeVisible({ timeout: 15_000 });
  await ficha.getByRole('button', { name: 'Separar la de WhatsApp' }).click();
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Separar', exact: true }).click();
  await expect(chat.getByText('Quiero hablar con una persona')).toHaveCount(0);
  await expect(chat.getByText('Recordatorio de la cita')).toHaveCount(0);
});

test('lo que no se puede unir, no se une', async ({ request }) => {
  const s = await sesion(request), ids = await buscar(s), otro = `1849${sufijo}`;
  await whatsapp(request, 'Hola, quiero una persona', otro, `Otra ${sufijo}`);
  const ajena = (await s.leer(`conversaciones/listar?ver=todas&q=${otro.slice(1)}`)).filas[0].id;
  await s.enviar('conversaciones/unir', { id: ids.whatsapp, con: ids.whatsapp }, 422);
  await s.enviar('conversaciones/unir', { id: ids.whatsapp, con: 999_999_999 }, 404);
  // Dos de WhatsApp no: no se sabría por cuál se contesta, ni de quién es el teléfono
  await s.enviar('conversaciones/unir', { id: ids.whatsapp, con: ajena }, 409);
  await s.enviar('conversaciones/unir', { id: ids.instagram, con: ids.whatsapp });
  await s.enviar('conversaciones/unir', { id: ids.instagram, con: ids.whatsapp }, 409);
  await s.enviar('conversaciones/unir', { id: ajena, con: ids.instagram }, 409);
  expect((await s.leer(`conversaciones/candidatas?id=${ids.instagram}&q=${sufijo}`)).length).toBe(0);
  await s.enviar('conversaciones/separar', { id: ids.instagram });
  await s.enviar('conversaciones/separar', { id: ids.instagram }, 409);
  const medico = await sesion(request, 'e2e-medico');
  expect((await request.get(`/api/conversaciones/candidatas?id=${ids.whatsapp}&q=`, { headers: medico.headers })).status()).toBe(403);
  await medico.enviar('conversaciones/unir', { id: ids.whatsapp, con: ids.instagram }, 403);
});
