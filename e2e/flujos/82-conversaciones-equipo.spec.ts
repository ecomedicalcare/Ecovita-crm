/**
 * Flujo 82 · Plan de mejoras de la IA, ronda 3: Conversaciones para un equipo, con un Meta (4800) y una IA (4600) de MENTIRA. Un
 * mensaje aparece al momento; se asigna, se etiqueta, se anota sin que salga hacia el paciente, se busca por lo que dijo, la IA
 * sugiere y nada sale solo, la cita se crea al lado y queda contada. Todo ficticio; al terminar queda apagado.
 */
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { entrar, sesion, type Sesion } from './api';

const sufijo = Date.now().toString().slice(-7), NUMERO = '100200301', NEGOCIO = `555${Date.now().toString().slice(-7)}`, SECRETO = `secreto-equipo-${sufijo}`, TEL = `1849${sufijo}`, NOMBRE = `Elena ${sufijo}`;
const enviados: string[] = [], aLaIa: string[] = [];
let meta: Server, ia: Server, n = 0;
const PLANTILLAS = [{ name: 'aviso_general', language: 'es', status: 'APPROVED', category: 'UTILITY', parameter_format: 'NAMED', components: [{ type: 'BODY', text: 'Hola {{nombre}}, le escribimos sobre {{asunto}}.' }] }];
const AJUSTES = { limite: 30, etiquetas: ['Precio', 'Seguro', 'Cita', 'Resultados', 'Reclamo'], sugerir: false, resumir: false };
const canal = (s: Sesion, activo: boolean) => s.enviar('eco/admin/canal', { canal: 'whatsapp', activo, numero: NUMERO, negocio: NEGOCIO, token: 'token-ficticio', secreto: SECRETO, tope: 1000 });

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ request }) => {
  const cuerpo = (fn: (c: string, url: string, metodo: string) => unknown) => createServer((req, res) => {
    let c = '';
    req.on('data', (x) => { c += x; }).on('end', () => void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(fn(c, req.url ?? '', req.method ?? ''))));
  });
  meta = cuerpo((c, url, metodo) => {
    if (url.includes('message_templates')) return { data: PLANTILLAS };
    if (metodo === 'GET') return { display_phone_number: '+1 809-555-0100', verified_name: 'Clínica Ficticia' };
    if (url.includes('subscribed_apps')) return { success: true };
    enviados.push(c); n += 1;
    return { messages: [{ id: `eq-${sufijo}-${n}` }] };
  });
  ia = cuerpo((c) => { aLaIa.push(c); return { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text: 'Con gusto. El estudio cuesta RD$9,999 y se lo confirmo.' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 500, output_tokens: 40 } }; });
  await Promise.all([new Promise<void>((ok) => { meta.listen(4800, '127.0.0.1', ok); }), new Promise<void>((ok) => { ia.listen(4600, '127.0.0.1', ok); })]);
  const s = await sesion(request);
  await canal(s, true);
  await s.enviar('configuracion/guardar_seccion', { tab: 'ia', ajustes: { ia_proveedor: 'claude', anthropic_api_key: 'clave-ficticia-e2e', ia_respaldo: '' } });
  await s.enviar('eco/admin/bandeja', { ...AJUSTES, sugerir: true });
});
test.afterAll(async ({ request }) => {
  const s = await sesion(request);
  await canal(s, false);
  await s.enviar('eco/admin/bandeja', AJUSTES);
  for (const x of [meta, ia]) { x.closeAllConnections(); await new Promise((ok) => { x.close(ok); }); }
});

async function escribe(request: APIRequestContext, body: string) {
  const data = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: NUMERO }, contacts: [{ wa_id: TEL, user_id: `DO.${TEL}`, profile: { name: NOMBRE } }],
    messages: [{ id: `eq-ent-${sufijo}-${Math.random()}`, from: TEL, from_user_id: `DO.${TEL}`, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body } }] } }] }] });
  expect((await request.post('/api/publico/meta', { data, headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', SECRETO).update(data).digest('hex')}` } })).status()).toBe(200);
}

test('un equipo atiende la bandeja sin salir de la conversación', async ({ page, request }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await entrar(page);
  await page.goto('/conversaciones');
  const lista = page.getByRole('region', { name: 'Lista de conversaciones' }), suya = lista.getByRole('button', { name: new RegExp(NOMBRE) });
  await expect(lista.getByLabel('Buscar por nombre, teléfono o mensaje')).toBeVisible();
  // Llega sola: la pantalla no se recarga y el respaldo es cada 30 segundos
  await escribe(request, 'quiero hablar con una persona');
  await expect(suya).toBeVisible({ timeout: 12_000 });
  await expect(suya.getByText(/^Espera: /)).toBeVisible();
  await suya.click();
  const chat = page.getByRole('region', { name: `Conversación con ${NOMBRE}` }), ficha = page.getByRole('region', { name: 'Ficha del paciente' });
  await expect(chat.getByText('Espera a alguien de la clínica')).toBeVisible();
  await expect.poll(() => enviados.length).toBeGreaterThan(0);
  const salidos = enviados.length;
  await escribe(request, `Mi seguro es el de la empresa ${sufijo}`);
  await expect(chat.getByText(`Mi seguro es el de la empresa ${sufijo}`)).toBeVisible({ timeout: 12_000 });

  // Asignar y etiquetar
  await ficha.getByRole('combobox', { name: 'Quién la lleva' }).click();
  await page.getByRole('option', { name: /\(yo\)$/ }).click();
  await expect(suya.getByText('Mía')).toBeVisible();
  await ficha.getByRole('button', { name: 'Seguro' }).click();
  await expect(ficha.getByRole('button', { name: 'Seguro' })).toHaveAttribute('aria-pressed', 'true');
  await expect(suya.getByText('Seguro', { exact: true })).toBeVisible();

  // La nota queda a la vista del personal y nunca sale hacia el paciente
  await chat.getByRole('radio', { name: 'Nota' }).click();
  await chat.getByLabel('Nota interna').fill('Confirmar la cobertura con la ARS.');
  await chat.getByRole('button', { name: 'Guardar nota' }).click();
  await expect(chat.getByText('Confirmar la cobertura con la ARS.')).toBeVisible();

  // La IA propone con los datos tapados, avisa del precio que la clínica no tiene y no envía nada
  await chat.getByRole('button', { name: 'Sugerir respuesta' }).click();
  await expect(chat.getByText('Comprueba antes de enviar: RD$9,999 no está en tus precios.')).toBeVisible({ timeout: 20_000 });
  expect(aLaIa.at(-1)).not.toContain(NOMBRE.split(' ')[0]);
  expect(aLaIa.at(-1)).not.toContain('Confirmar la cobertura');
  await chat.getByRole('button', { name: 'Usar esta respuesta' }).click();
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue(/Con gusto/);
  expect(enviados.length).toBe(salidos);
  await chat.getByLabel('Tu respuesta').fill('Le confirmo la cobertura hoy.');
  await chat.getByRole('button', { name: 'Enviar' }).click();
  await expect(chat.getByLabel('Tu respuesta')).toHaveValue('');
  expect(enviados.length).toBe(salidos + 1);
  expect(enviados.at(-1)).toContain('Le confirmo la cobertura hoy.');
  await expect(suya).toHaveCount(0); // contestada: ya no está en «Por contestar»

  // Se encuentra por lo que dijo
  await page.getByRole('group', { name: 'Qué conversaciones ver' }).getByRole('button', { name: 'Mías' }).click();
  await lista.getByLabel('Buscar por nombre, teléfono o mensaje').fill(`empresa ${sufijo}`);
  await expect(suya.getByText(/^Encontrado: /)).toBeVisible();

  // La cita se crea al lado, con su nombre y teléfono, y la conversación sigue a la vista
  await ficha.getByRole('button', { name: 'Agendar cita' }).click();
  const cita = page.getByRole('dialog', { name: NOMBRE });
  await expect(cita.getByLabel(/^Nombre/)).toHaveValue('Elena');
  await expect(cita.getByLabel(/^Teléfono/)).not.toHaveValue('');
  await expect(chat.getByText('Le confirmo la cobertura hoy.')).toBeVisible();
  // Con la cita al lado se sigue contestando, y el atajo de enviar no guarda la cita
  await chat.getByLabel('Tu respuesta').fill('Le busco un turno.');
  await page.keyboard.press('Control+Enter');
  await expect(chat.getByText('Le busco un turno.')).toBeVisible();
  await expect(cita.getByLabel(/^Nombre/)).toHaveValue('Elena');
  await expect(cita.getByText(/obligatori|Elige la hora\./)).toHaveCount(0);
  await cita.getByRole('button', { name: 'Cerrar' }).first().click();
  await expect(cita).toHaveCount(0);

  await page.getByRole('button', { name: 'Cifras de la semana' }).click();
  const cifras = page.getByRole('dialog', { name: 'Cifras de la semana' });
  await expect(cifras.getByText('Tiempo en contestar')).toBeVisible();
  await expect(cifras.getByText('Sin datos')).toHaveCount(0);
});

test('las plantillas llegan de Meta y lo que no se puede, no pasa', async ({ request }) => {
  const s = await sesion(request), p = await s.leer('conversaciones/plantillas');
  expect(p).toMatchObject({ falta_cuenta: false, plantillas: [{ nombre: 'aviso_general', campos: ['nombre', 'asunto'] }] });
  const { id } = (await s.leer(`conversaciones/listar?ver=todas&q=${TEL.slice(1)}`)).filas[0];
  await s.enviar('conversaciones/plantilla', { id, nombre: 'aviso_general', idioma: 'es', campos: ['Elena'] }, 422);
  await s.enviar('conversaciones/plantilla', { id, nombre: 'no_existe', idioma: 'es', campos: [] }, 404);
  await s.enviar('conversaciones/plantilla', { id, nombre: 'aviso_general', idioma: 'es', campos: ['Elena', 'su estudio'] });
  expect(JSON.parse(enviados.at(-1)!)).toMatchObject({ type: 'template', template: { name: 'aviso_general', components: [{ parameters: [{ parameter_name: 'nombre', text: 'Elena' }, { parameter_name: 'asunto', text: 'su estudio' }] }] } });
  await s.enviar('conversaciones/asignar', { id, usuario: 99_999_999 }, 422);
  await s.enviar('conversaciones/etiquetar', { id, etiqueta: 'Inventada', poner: true }, 422);
  // Apagado el resumen, no se llama a la IA
  const antes = aLaIa.length;
  await s.enviar('conversaciones/resumir', { id }, 403);
  expect(aLaIa.length).toBe(antes);
  const medico = await sesion(request, 'e2e-medico');
  for (const r of [`ficha?id=${id}`, 'semana', 'plantillas', 'novedades']) expect((await request.get(`/api/conversaciones/${r}`, { headers: medico.headers })).status()).toBe(403);
});
