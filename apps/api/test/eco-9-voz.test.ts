import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** eco-9 · El nombre, la voz de ElevenLabs y lo que nunca puede salir. ElevenLabs es de mentira. */
const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, letras: 0, sql: [] as { q: string; p: Record<string, unknown> }[], dir: '' }));
m.dir = mkdtempSync(join(tmpdir(), 'eco-voz-'));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); return q.includes('INSERT INTO sistema.eco_voz_uso') ? { id: 7 } : q.includes('eco_voz_uso') ? { letras: String(m.letras), repetidas: '2' } : null; }),
  sel: vi.fn(async () => []), num: vi.fn(async () => 0), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); if (q.includes('sistema.configuracion')) m.cfg[p.k as string] = p.x as string; return 1; }),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => Buffer.from(b).reverse(), descifrar: (b: Buffer) => Buffer.from(b).reverse() }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32), ELEVENLABS_BASE_URL: 'http://falso' }) }));
vi.mock('@/lib/archivos', () => ({ carpetaArchivos: () => m.dir }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfgNum: vi.fn(async (_k: string, d: number) => d), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async (_k: string, d: boolean) => d), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: vi.fn() }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => 'dato')])));

const { VOZ_DE_FABRICA } = await import('@ecovita/shared');
const { guardarVoz, identidad, leerVoz } = await import('../src/modulos/eco/voz-ajustes');
const { firmaValida, firmar, vestir } = await import('../src/modulos/eco/voz-firma');
const { leerEnVoz, probarVoz, vocesEleven } = await import('../src/modulos/eco/voz');
const { sinNombre, vacia } = await import('../src/modulos/eco/responder');
const { registrarLog } = await import('../src/modulos/perfil/registro');

const q = (rol = 'superadmin') => ({ uid: 1, claims: { sub: '1', rol, permisos: [] } }) as never, P = {} as never, VOZ = 'EXAVITQu4vr4xnSDxMaL';
const MP3 = Buffer.concat([Buffer.from([0xff, 0xf3]), Buffer.alloc(400)]);
const pedir = vi.fn(async (_u: string, _i?: RequestInit) => new Response(new Uint8Array(MP3)));
vi.stubGlobal('fetch', pedir);
const con = (x: object = {}) => { m.cfg = { eco_voz: JSON.stringify({ ...VOZ_DE_FABRICA, motor: 'elevenlabs', eleven: { eco: { id: VOZ, nombre: 'Bella' } }, ...x }), eco_voz_clave: Buffer.from('sk_secreta').reverse().toString('base64') }; };
const dichoA = (i = 0) => JSON.parse(String(pedir.mock.calls[i]![1]!.body)) as { text: string; model_id: string; language_code?: string };
beforeEach(() => { m.cfg = {}; m.letras = 0; m.sql = []; pedir.mockClear(); pedir.mockImplementation(async () => new Response(new Uint8Array(MP3))); vi.mocked(registrarLog).mockClear(); rmSync(join(m.dir, 'eco-voz'), { recursive: true, force: true }); });
afterAll(() => rmSync(m.dir, { recursive: true, force: true }));

describe('ajustes', () => {
  it('de fábrica: Eco con la voz gratuita, y lo dañado vuelve a fábrica', async () => {
    expect(await identidad()).toMatchObject({ nombre: 'Eco', motor: 'gratis', gratis: 'em_alex' });
    m.cfg.eco_voz = '{roto';
    expect((await identidad()).nombre).toBe('Eco');
  });
  it('guarda la clave cifrada y nunca la devuelve ni la deja en la bitácora', async () => {
    await guardarVoz(q(), { ...VOZ_DE_FABRICA, nombre: ' Aura ', motor: 'elevenlabs', eleven: { eco: { id: VOZ, nombre: 'Bella' } }, clave: 'sk_secreta' }, P);
    expect(m.cfg.eco_voz_clave).not.toContain('sk_secreta');
    expect(m.cfg.eco_voz).not.toContain('sk_secreta');
    expect(JSON.stringify([await leerVoz(), await identidad(), vi.mocked(registrarLog).mock.calls])).not.toContain('sk_secreta');
    expect(await leerVoz()).toMatchObject({ con_clave: true, ajustes: { nombre: 'Aura' }, uso: { repetidas: 2 } });
  });
  it('solo el superadministrador, con nombre válido y con lo que ElevenLabs necesita', async () => {
    await expect(guardarVoz(q('admin'), VOZ_DE_FABRICA, P)).rejects.toMatchObject({ status: 403 });
    await expect(vocesEleven(q('admin'), {})).rejects.toMatchObject({ status: 403 });
    for (const nombre of ['A', '<b>Eva</b>', 'x'.repeat(21)]) await expect(guardarVoz(q(), { ...VOZ_DE_FABRICA, nombre }, P)).rejects.toThrow();
    await expect(guardarVoz(q(), { ...VOZ_DE_FABRICA, motor: 'elevenlabs' }, P)).rejects.toMatchObject({ codigo: 'clave' });
    await expect(guardarVoz(q(), { ...VOZ_DE_FABRICA, motor: 'elevenlabs', clave: 'sk_x' }, P)).rejects.toMatchObject({ codigo: 'eleven' });
  });
  it('sin clave, la pantalla ni lo intenta', async () => { con(); delete m.cfg.eco_voz_clave; expect((await identidad()).motor).toBe('gratis'); });
});

describe('lo que puede salir', () => {
  it('solo firma si ElevenLabs está encendido', async () => {
    expect(await firmar('Hoy hay cuatro citas.')).toBeUndefined();
    con();
    const f = await firmar('Hoy hay cuatro citas.');
    expect(firmaValida('Hoy hay cuatro citas.', f!, false)).toBe(true);
    expect(firmaValida('Hoy hay cinco citas.', f!, true)).toBe(false);
  });
  it('ni dinero (salvo que se permita) ni números largos', async () => {
    con();
    for (const t of ['Se cobraron RD$1,500.', 'Son 300 pesos.', 'Su cédula es 001-1234567-8.', 'Llama al 8095551234.']) expect(await firmar(t), t).toBeUndefined();
    expect(await firmar('Hay tres por cobrar.', true)).toBeUndefined();
    con({ montos: true });
    const m = await firmar('Se cobraron RD$1,500.');
    expect(firmaValida('Se cobraron RD$1,500.', m!, true)).toBe(true);
    // Al apagar los montos, lo que ya estaba firmado en una pantalla abierta deja de salir
    expect(firmaValida('Se cobraron RD$1,500.', m!, false)).toBe(false);
    expect(await firmar('Llama al 809-555-1234.')).toBeUndefined();
  });
  it('una respuesta sin tema, o de un tema de dinero, no se firma', async () => {
    con();
    const r = { ...vacia, resultado: 'respuesta' as const, titulo: 'Listo', texto: '', voz: 'Anoté la tarea de Ana Ficticia.', turno: null };
    expect((await vestir(r, null)).firma).toBeUndefined();
  });
  it('rechaza un texto que la API no escribió y no llama afuera', async () => {
    con();
    await expect(leerEnVoz(q(), { texto: 'Ana Ficticia, cédula tal', firma: 'inventada-123' })).rejects.toMatchObject({ codigo: 'voz_texto' });
    await expect(leerEnVoz(q(), { recorrido: 'agenda', paso: 55 })).rejects.toMatchObject({ codigo: 'voz_texto' });
    expect(pedir).not.toHaveBeenCalled();
  });
});

describe('leer con ElevenLabs', () => {
  it('lee el paso con el nombre elegido y la segunda vez no vuelve a pagar', async () => {
    con({ nombre: 'Aura' });
    expect((await leerEnVoz(q(), { recorrido: 'general', paso: 'intro' })).length).toBe(MP3.length);
    const [u, i] = pedir.mock.calls[0]!;
    expect(u).toBe(`http://falso/v1/text-to-speech/${VOZ}?output_format=mp3_44100_64`);
    expect((i!.headers as Record<string, string>)['xi-api-key']).toBe('sk_secreta');
    expect(dichoA()).toMatchObject({ model_id: 'eleven_flash_v2_5', language_code: 'es' });
    await vi.waitFor(() => expect(readdirSync(join(m.dir, 'eco-voz')).filter((f) => f.endsWith('.mp3'))).toHaveLength(1));
    await leerEnVoz(q(), { recorrido: 'general', paso: 'intro' });
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(m.sql.some((x) => x.q.includes("'guardado'"))).toBe(true);
    expect(JSON.stringify(m.sql.filter((x) => x.q.includes('eco_voz_uso')))).not.toContain('Te enseño');
  });
  it('dos a la vez pagan una', async () => {
    con();
    await Promise.all([leerEnVoz(q(), { recorrido: 'agenda', paso: 0 }), leerEnVoz(q(), { recorrido: 'agenda', paso: 0 })]);
    expect(pedir).toHaveBeenCalledTimes(1);
  });
  it('al llegar al tope no llama', async () => {
    con({ tope: 100 }); m.letras = 90;
    await expect(leerEnVoz(q(), { recorrido: 'general', paso: 'intro' })).rejects.toMatchObject({ status: 429, codigo: 'voz_tope' });
    expect(pedir).not.toHaveBeenCalled();
  });
  it.each([[401, 'voz_clave', 'fallo'], [402, 'voz_saldo', 'fallo'], [404, 'voz_falta', 'fallo'], [429, 'voz_ocupada', 'fallo'], [500, 'voz_error', 'fallo']])('un %i no se guarda ni se cuenta', async (estado, codigo, queda) => {
    con(); pedir.mockImplementation(async () => new Response('sk_secreta', { status: estado }));
    const e = await leerEnVoz(q(), { recorrido: 'general', paso: 'intro' }).catch((x: Error) => x) as Error;
    expect(e).toMatchObject({ codigo }); expect(e.message).not.toContain('sk_secreta');
    expect(m.sql.at(-1)!.p).toMatchObject({ e: queda });
    expect(existsSync(join(m.dir, 'eco-voz')) ? readdirSync(join(m.dir, 'eco-voz')) : []).toEqual([]);
  });
  it('algo que no es un audio se cuenta y no se guarda', async () => {
    con(); pedir.mockImplementation(async () => new Response('<html>'));
    await expect(leerEnVoz(q(), { recorrido: 'general', paso: 'intro' })).rejects.toMatchObject({ codigo: 'voz_vacia' });
    expect(m.sql.at(-1)!.p).toMatchObject({ e: 'hecho' });
  });
  it('trae las voces y prueba una con la clave recién pegada, sin guardarla', async () => {
    pedir.mockImplementation(async () => Response.json({ voices: [{ voice_id: VOZ, name: 'Bella', labels: { gender: 'female', accent: 'latin', description: 'rareza en inglés' } }, { name: 'sin id' }] }));
    expect(await vocesEleven(q(), { clave: 'sk_nueva' })).toEqual([{ id: VOZ, nombre: 'Bella', genero: 'f', detalle: 'latina' }]);
    pedir.mockImplementation(async () => new Response(new Uint8Array(MP3)));
    await probarVoz(q(), { clave: 'sk_nueva', voz: VOZ, modelo: 'eleven_multilingual_v2', nombre: 'Nova' });
    expect(dichoA(1).text).toContain('soy Nova'); expect(dichoA(1).language_code).toBeUndefined();
    expect(m.cfg.eco_voz_clave).toBeUndefined();
  });
});

describe('cómo lo llaman', () => {
  it('«Oye Aura» es «Oye Eco», pero una paciente que se llama Aura no', () => {
    expect(sinNombre('Oye Aura, ¿cuántas citas hay?', 'Aura')).toBe('Oye Eco, ¿cuántas citas hay?');
    expect(sinNombre('Aura, ayúdame', 'Aura')).toBe('Eco, ayúdame');
    expect(sinNombre('gracias aura', 'Aura')).toBe('gracias Eco');
    expect(sinNombre('la cita de Aura Pérez', 'Aura')).toBe('la cita de Aura Pérez');
  });
});
