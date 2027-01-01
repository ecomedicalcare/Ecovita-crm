/** eco-8b · WhatsApp, Instagram y Messenger: la firma de Meta, lo que llega, los límites de cada canal y lo que se guarda. Puro, sin base ni red. */
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RespuestaRecepcion } from '@ecovita/shared';
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), ej: vi.fn(async () => 1), uno: vi.fn(async () => null), num: vi.fn(async () => 0), tx: vi.fn() }));
vi.mock('@/lib/claves', () => import('../src/lib/claves'));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: 'https://clinica.ejemplo/', META_GRAPH_URL: 'http://m', META_INSTAGRAM_URL: 'http://i' }) }));
vi.mock('@/lib/http', () => ({ resumenError: String, HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/agenda/web/publico', () => ({ configReserva: vi.fn() }));
vi.mock('../src/modulos/marco/contadores', () => ({ olvidarContadores: vi.fn() }));
vi.mock('../src/modulos/recepcion/responder', () => ({ contestar: vi.fn() }));
vi.mock('../src/modulos/recepcion/mensaje', () => ({ tareaRecepcion: vi.fn() }));
vi.mock('../src/modulos/conversaciones/ajustes', () => ({ cuentaDe: vi.fn(), enviadosMes: vi.fn(), topeMes: vi.fn() }));
vi.mock('../src/modulos/recepcion/ajustes', () => ({ quienRecibe: vi.fn() }));
vi.mock('../src/modulos/conversaciones/citas', () => ({ atenderCita: vi.fn(), empezarMiCita: vi.fn() }));
vi.mock('../src/modulos/recepcion/uso', () => ({ anotarUso: vi.fn() }));
const { aInstagram, aWhatsapp, armar, leerAccion, recortarBytes, textoInstagram } = await import('../src/modulos/conversaciones/formato');
const { firmaValida, leerLote } = await import('../src/modulos/conversaciones/webhook');
const { accionDe, enlaceReserva, telefonoDe } = await import('../src/modulos/conversaciones/atender');
const { decirError, enviarA, nombreMessenger, probarMessenger } = await import('../src/modulos/conversaciones/meta');

describe('la firma de Meta', () => {
  const cuerpo = '{"a":"ñ"}', firma = (s: string) => `sha256=${createHmac('sha256', s).update(cuerpo, 'utf8').digest('hex')}`;
  it('acepta la de cualquiera de las dos apps y nada más', () => {
    expect(firmaValida(cuerpo, firma('uno'), ['otro', 'uno'])).toBe(true);
    for (const [c, f, s] of [[cuerpo, firma('malo'), ['uno']], [`${cuerpo} `, firma('uno'), ['uno']], [cuerpo, null, ['uno']], [cuerpo, 'sha256=00', ['uno']], [cuerpo, firma('uno'), []], [cuerpo, firma(''), ['']]] as const) expect(firmaValida(c, f, s)).toBe(false);
  });
});

const wa = (value: object, numero = '555') => ({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: numero }, ...value } }] }] });
const ig = (m: object, sender = '77') => ({ object: 'instagram', entry: [{ messaging: [{ sender: { id: sender }, recipient: { id: '9' }, timestamp: 1_790_000_000_000, message: { mid: 'm1', ...m } }] }] });
const ON = { whatsapp: '555', instagram: true, messenger: '9' };
const ms = (x: object, pagina = '9') => ({ object: 'page', entry: [{ id: pagina, messaging: [{ sender: { id: '88' }, recipient: { id: '9' }, timestamp: 1_790_000_000_000, ...x }] }] });
describe('lo que llega', () => {
  it('un WhatsApp con teléfono', () => {
    const [e] = leerLote(wa({ contacts: [{ wa_id: '18095550100', user_id: 'DO.1', profile: { name: 'Ana Ficticia' } }], messages: [{ id: 'w1', from: '18095550100', from_user_id: 'DO.1', timestamp: '1790000000', type: 'text', text: { body: 'Hola' } }] }), ON).entrantes;
    expect(e).toMatchObject({ canal: 'whatsapp', contacto: '18095550100', meta: 'DO.1', nombre: 'Ana Ficticia', texto: 'Hola', boton: null, adjunto: false });
    expect(e!.en.toISOString()).toBe(new Date(1_790_000_000_000).toISOString());
  });
  it('un WhatsApp de quien esconde su teléfono', () => expect(leerLote(wa({ contacts: [{ user_id: 'DO.2', profile: {} }], messages: [{ id: 'w2', from_user_id: 'DO.2', type: 'text', text: { body: 'Hola' } }] }), ON).entrantes[0]).toMatchObject({ contacto: 'DO.2', meta: 'DO.2', nombre: '' }));
  it('un botón, una nota de voz y una reacción', () => {
    const e = leerLote(wa({ messages: [{ id: '1', from: '1', type: 'interactive', interactive: { button_reply: { id: 's:4', title: 'Mamografía' } } }, { id: '2', from: '1', type: 'audio', audio: {} }, { id: '3', from: '1', type: 'reaction', reaction: { emoji: '👍' } }] }), ON).entrantes;
    expect(e.map((x) => [x.texto, x.boton, x.adjunto])).toEqual([['Mamografía', 's:4', false], ['[Nota de voz]', null, true]]);
  });
  it('los avisos de entrega, con el porqué si falló', () => expect(leerLote(wa({ statuses: [{ id: 'a', status: 'read' }, { id: 'b', status: 'failed', errors: [{ title: 'Re-engagement' }] }] }), ON).avisos).toEqual([{ externo: 'a', estado: 'leido', error: null }, { externo: 'b', estado: 'fallido', error: 'Re-engagement' }]));
  it('nada de otro número, de un canal apagado ni de un cuerpo raro', () => {
    const m = { messages: [{ id: '1', from: '1', type: 'text', text: { body: 'x' } }] };
    expect(leerLote(wa(m, '999'), ON).entrantes).toEqual([]);
    expect(leerLote(wa(m), { ...ON, whatsapp: null }).entrantes).toEqual([]);
    expect(leerLote(ig({ text: 'x' }), { ...ON, instagram: false }).entrantes).toEqual([]);
    for (const x of [null, [], 'x', { object: 'instagram', entry: [null, { messaging: 3 }] }]) expect(leerLote(x, ON).entrantes).toEqual([]);
  });
  it('Instagram: mensaje, respuesta rápida, lo escrito desde la app y lo borrado', () => {
    expect(leerLote(ig({ text: 'Hola' }), ON).entrantes[0]).toMatchObject({ canal: 'instagram', contacto: '77', texto: 'Hola' });
    expect(leerLote(ig({ text: '1. Servicios', quick_reply: { payload: 'p' } }), ON).entrantes[0]!.boton).toBe('p');
    expect(leerLote(ig({ text: 'Le escribo yo', is_echo: true }), ON)).toMatchObject({ entrantes: [], ecos: [{ contacto: '9', texto: 'Le escribo yo' }] });
    expect(leerLote(ig({ is_deleted: true }), ON).borrados).toEqual(['m1']);
  });
  it('Messenger: mensaje, respuesta rápida, «Empezar», lo escrito desde la página y lo entregado', () => {
    expect(leerLote(ms({ message: { mid: 'f1', text: 'Hola' } }), ON).entrantes[0]).toMatchObject({ canal: 'messenger', contacto: '88', externo: 'f1', texto: 'Hola', boton: null, adjunto: false });
    expect(leerLote(ms({ message: { mid: 'f2', text: '1. Servicios', quick_reply: { payload: 'p' } } }), ON).entrantes[0]!.boton).toBe('p');
    expect(leerLote(ms({ message: { mid: 'f3', attachments: [{ type: 'image' }] } }), ON).entrantes[0]).toMatchObject({ texto: '[Foto]', adjunto: true });
    expect(leerLote(ms({ postback: { title: 'Empezar', payload: 'LO_QUE_SEA' } }), ON).entrantes[0]).toMatchObject({ externo: '88:1790000000000', texto: 'Empezar', boton: 't:Hola' });
    // Un menú que la página ya tenía: lo que dice el botón cuenta como escrito (pide una persona, una emergencia…)
    expect(leerLote(ms({ postback: { mid: 'f6', title: 'Quiero hablar con una persona', payload: 'MENU_2' } }), ON).entrantes[0]).toMatchObject({ externo: 'f6', texto: 'Quiero hablar con una persona', boton: null });
    expect(leerLote(ms({ sender: { id: '9' }, recipient: { id: '88' }, message: { mid: 'f4', text: 'Le escribo yo', is_echo: true } }), ON)).toMatchObject({ entrantes: [], ecos: [{ canal: 'messenger', contacto: '88', externo: 'f4' }] });
    expect(leerLote(ms({ delivery: { mids: ['s1', 's2'], watermark: 1 } }), ON)).toMatchObject({ entrantes: [], avisos: [{ externo: 's1', estado: 'entregado' }, { externo: 's2', estado: 'entregado' }] });
    expect(leerLote(ms({ read: { watermark: 1 } }), ON)).toEqual({ entrantes: [], avisos: [], ecos: [], borrados: [] });
  });
  it('Messenger: nada de otra página ni con el canal apagado', () => {
    const m = { message: { mid: 'f5', text: 'x' } };
    expect(leerLote(ms(m, '10'), ON).entrantes).toEqual([]);
    expect(leerLote(ms(m), { ...ON, messenger: null }).entrantes).toEqual([]);
  });
});

const r = (x: Partial<RespuestaRecepcion>): RespuestaRecepcion => ({ texto: 'Hola', contexto: { item: 4, fecha: '', turno: '' }, opciones: [], ...x }) as RespuestaRecepcion;
const clinica = { nombre: 'Clínica Ficticia', telefono: '(809) 555-0100' } as Parameters<typeof armar>[1];
const HORAS = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00'];
describe('lo que se manda cabe en cada canal', () => {
  const servicios = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, nombre: `Sonografía ficticia de nombre muy largo número ${i}`, precio: 2500 }));
  const casos = [
    r({ opciones: ['¿Qué servicios tienen?', '¿Cuál es su horario?', '¿Dónde están?', 'Quiero una cita'] }), r({ servicios: servicios as never, opciones: ['Quiero una cita'], llamada: true as never }),
    r({ turnos: [{ fecha: '2026-12-28', horas: HORAS }, { fecha: '2026-12-29', horas: HORAS }, { fecha: '2026-12-30', horas: HORAS }] as never, opciones: ['Otro día'] }), r({ texto: 'ñ'.repeat(5000), opciones: ['Quiero una cita'] }),
  ];
  it('WhatsApp', () => {
    for (const c of casos) {
      const m = armar(c, clinica), i = (aWhatsapp(m) as { interactive: { type: string; body: { text: string }; action: { button?: string; buttons?: { reply: { id: string; title: string } }[]; sections?: { title?: string; rows: { id: string; title: string; description?: string }[] }[] } } }).interactive;
      expect(i.body.text.length).toBeLessThanOrEqual(i.type === 'list' ? 4096 : 1024);
      const botones = i.action.buttons ?? [], secciones = i.action.sections ?? [], filas = secciones.flatMap((s) => s.rows);
      expect(botones.length).toBeLessThanOrEqual(3);
      expect(botones.every((b) => b.reply.title.length <= 20 && b.reply.id.length <= 256)).toBe(true);
      expect(filas.length).toBeLessThanOrEqual(10);
      expect(filas.every((f) => f.title.length <= 24 && f.id.length <= 200 && (f.description?.length ?? 0) <= 72)).toBe(true);
      if (secciones.length > 1) expect(secciones.every((s) => !!s.title && s.title.length <= 24)).toBe(true);
      expect(new Set(filas.map((f) => f.id)).size).toBe(filas.length);
    }
  });
  it('Instagram', () => {
    for (const c of casos) {
      const m = aInstagram(armar(c, clinica)) as { text: string; quick_replies?: { title: string }[] };
      expect(Buffer.byteLength(m.text)).toBeLessThanOrEqual(1000);
      expect((m.quick_replies ?? []).length).toBeLessThanOrEqual(13);
      expect((m.quick_replies ?? []).every((q) => q.title.length <= 20)).toBe(true);
    }
  });
  it('el enlace del turno llega entero', () => {
    const url = enlaceReserva(4, '2026-12-28', '09:30');
    expect(url).toBe('https://clinica.ejemplo/reservar?item=4&fecha=2026-12-28&hora=09%3A30');
    expect(textoInstagram({ texto: 'ñ'.repeat(900), opciones: [], enlace: { titulo: 'Reservar', url } }).endsWith(url)).toBe(true);
    expect(aWhatsapp({ texto: 'x', opciones: [], enlace: { titulo: 'Reservar', url } })).toMatchObject({ interactive: { type: 'cta_url', action: { parameters: { url } } } });
  });
  it('una emergencia va sin botones', () => expect(armar(r({ urgente: true as never, opciones: ['Quiero una cita'] }), clinica).opciones).toEqual([]));
  it('recortar por bytes no parte una letra', () => expect(recortarBytes('ñ'.repeat(10), 9)).toBe('ñññ…'));
});

describe('qué tocó', () => {
  it('cada opción vuelve a su acción', () => {
    expect(leerAccion('s:12')).toEqual({ que: 'servicio', id: 12 });
    expect(leerAccion('h:4:2026-12-28:09:30')).toEqual({ que: 'turno', item: 4, fecha: '2026-12-28', hora: '09:30' });
    for (const x of ['', 's:x', 'h:4:28:9', 'otro']) expect(leerAccion(x)).toBeNull();
  });
  it('en Instagram vale escribir el número; en WhatsApp un «2» es texto', () => {
    const menu = ['s:1', 'p'];
    expect(accionDe({ canal: 'instagram', boton: null, texto: ' 2. ' }, menu)).toEqual({ que: 'persona' });
    expect(accionDe({ canal: 'instagram', boton: null, texto: '9' }, menu)).toEqual({ que: 'texto', texto: '9' });
    expect(accionDe({ canal: 'messenger', boton: null, texto: '2' }, menu)).toEqual({ que: 'persona' });
    expect(accionDe({ canal: 'whatsapp', boton: null, texto: '2' }, menu)).toEqual({ que: 'texto', texto: '2' });
  });
  it('el teléfono se lee como aquí', () => expect([telefonoDe('18095550100'), telefonoDe('34600000000'), telefonoDe('DO.2')]).toEqual(['(809) 555-0100', '+34600000000', null]));
  it('los errores de Meta se dicen claros', () => { expect(decirError(131047, 'x', 400)).toContain('24 horas'); expect(decirError(190, 'x', 400)).toContain('token');
    expect(decirError(1545041, 'x', 400)).toContain('24 horas'); expect(decirError(10, '(#10) This message is sent outside of allowed window.', 400)).toContain('24 horas');
    expect(decirError(10, '(#10) Application does not have permission for this action', 403)).toContain('permiso'); expect(decirError(200, 'This person is not receiving messages', 400)).not.toContain('token'); expect(decirError(210, 'x', 403)).toContain('página'); });
});

describe('lo que se le pide a Meta por Messenger', () => {
  const pedidos: { url: string; cuerpo: Record<string, unknown> | null }[] = [];
  const contesta = (f: (url: string) => object) => vi.stubGlobal('fetch', vi.fn(async (url: string, i: RequestInit) => { pedidos.push({ url, cuerpo: i.body ? JSON.parse(String(i.body)) as Record<string, unknown> : null }); return new Response(JSON.stringify(f(url))); }));
  beforeEach(() => { pedidos.length = 0; });
  afterEach(() => { vi.unstubAllGlobals(); });
  const cuenta = { canal: 'messenger', cuenta: '9', token: 't' } as const;
  it('contesta como la página y dice que es una respuesta', async () => {
    contesta(() => ({ message_id: 's1' }));
    expect(await enviarA(cuenta, '88', { texto: 'Hola', opciones: [{ id: 'p', titulo: 'Hablar con alguien' }] })).toEqual({ ok: true, id: 's1' });
    expect(pedidos[0]).toMatchObject({ url: 'http://m/v26.0/9/messages', cuerpo: { recipient: { id: '88' }, messaging_type: 'RESPONSE', message: { quick_replies: [{ content_type: 'text', payload: 'p' }] } } });
  });
  it('al conectar averigua la página y se suscribe a sus mensajes', async () => {
    contesta((u) => (u.includes('/me?') ? { id: '9', name: 'Clínica Ficticia' } : { success: true }));
    expect(await probarMessenger('t')).toEqual({ ok: true, cuenta: '9', nombre: 'Clínica Ficticia' });
    expect(pedidos[1]!.url).toMatch(/\/9\/subscribed_apps\?subscribed_fields=messages,messaging_postbacks,message_echoes/);
  });
  it('el nombre sale del perfil o, si Meta no lo da, de la conversación', async () => {
    contesta(() => ({ first_name: 'Luz', last_name: 'Ficticia' }));
    expect(await nombreMessenger(cuenta, '88')).toBe('Luz Ficticia');
    contesta((u) => (u.includes('conversations') ? { data: [{ participants: { data: [{ id: '9', name: 'Clínica' }, { id: '88', name: 'Luz F.' }] } }] } : { error: { code: 10, message: 'permission' } }));
    expect(await nombreMessenger(cuenta, '88')).toBe('Luz F.');
    contesta(() => ({ error: { code: 100, message: 'x' } }));
    expect(await nombreMessenger(cuenta, '88')).toBe('');
  });
});
