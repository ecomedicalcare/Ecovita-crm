import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Micrófono de Eco con ElevenLabs (de mentira): qué sale, el tope de minutos y lo que nunca se guarda. */
const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, ms: 0, motivo: null as string | null, sql: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); return q.includes('INSERT INTO sistema.eco_oido_uso') ? { id: 9 } : q.includes('SELECT motivo') ? { motivo: m.motivo } : q.includes('eco_oido_uso') ? { ms: String(m.ms) } : null; }),
  sel: vi.fn(async () => []), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); return 1; }),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => Buffer.from(b).reverse(), descifrar: (b: Buffer) => Buffer.from(b).reverse() }));
vi.mock('@/lib/env', () => ({ env: () => ({ ELEVENLABS_BASE_URL: 'http://falso' }) }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfgNum: vi.fn(async (_k: string, d: number) => d), cfgBool: vi.fn(async (_k: string, d: boolean) => d), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));

const { VOZ_DE_FABRICA } = await import('@ecovita/shared');
const { identidad, leerVoz } = await import('../src/modulos/eco/voz-ajustes');
const { oir } = await import('../src/modulos/eco/oido');

const q = { uid: 3, claims: { sub: '3', rol: 'recepcion', permisos: [] } } as never;
const pide = vi.fn(async (_u: string, _i?: RequestInit) => Response.json({ text: ' ¿Cuántas citas quedan hoy? ', language_code: 'spa' }));
vi.stubGlobal('fetch', pide);
const con = (x: object = {}, clave = 'sk_secreta') => { m.cfg = { eco_voz: JSON.stringify({ ...VOZ_DE_FABRICA, ...x }), ...(clave ? { eco_voz_clave: Buffer.from(clave).reverse().toString('base64') } : {}) }; };
const req = (bytes: number, campo = 'audio') => { const f = new FormData(); f.set(campo, new Blob([new Uint8Array(bytes)]), 'voz.pcm'); return new Request('http://x/api/eco/oir', { method: 'POST', body: f }); };
const cierre = () => m.sql.filter((x) => x.q.startsWith('UPDATE sistema.eco_oido_uso')).map((x) => x.p);
beforeEach(() => { con(); m.ms = 0; m.motivo = null; m.sql = []; pide.mockClear(); pide.mockImplementation(async () => Response.json({ text: ' ¿Cuántas citas quedan hoy? ' })); });

describe('lo que se dice al micrófono', () => {
  it('va a ElevenLabs en español y vuelve en texto; se anota cuánto duró, nunca qué dijo', async () => {
    expect(await oir(q, req(64_000))).toEqual({ texto: '¿Cuántas citas quedan hoy?' });
    const [u, i] = pide.mock.calls[0]!, f = i!.body as FormData;
    expect(u).toBe('http://falso/v1/speech-to-text');
    expect((i!.headers as Record<string, string>)['xi-api-key']).toBe('sk_secreta');
    expect([f.get('model_id'), f.get('language_code'), f.get('file_format'), (f.get('file') as File).size]).toEqual(['scribe_v3', 'es', 'pcm_s16le_16', 64_000]);
    expect(m.sql.find((x) => x.q.includes('INSERT'))!.p).toMatchObject({ uid: 3, ms: 2000 });
    expect(cierre()).toEqual([{ id: 9, estado: 'hecho', motivo: null }]);
    expect(JSON.stringify(m.sql)).not.toMatch(/citas|secreta/);
  });
  it('sin clave, apagado o en «Solo gratis», no sale nada', async () => {
    for (const x of [() => con({}, ''), () => con({ oido: false }), () => con({ oido_motor: 'gratis' })]) { x(); await expect(oir(q, req(64_000))).rejects.toMatchObject({ codigo: 'oido_apagado' }); }
    expect(pide).not.toHaveBeenCalled();
  });
  it('rechaza lo que no es una frase grabada', async () => {
    await expect(oir(q, req(31 * 32_000))).rejects.toMatchObject({ status: 413 });
    await expect(oir(q, req(1_200_000))).rejects.toMatchObject({ status: 413 });
    for (const r of [req(1000), req(64_001), req(64_000, 'otro'), new Request('http://x', { method: 'POST', body: '{}' })]) await expect(oir(q, r)).rejects.toMatchObject({ status: 422 });
    expect(pide).not.toHaveBeenCalled();
  });
  it('respeta el tope de minutos', async () => {
    con({ oido_tope: 1 }); m.ms = 59_000;
    await expect(oir(q, req(64_000))).rejects.toMatchObject({ codigo: 'oido_tope' });
    expect(pide).not.toHaveBeenCalled();
  });
  it.each([[401, 'voz_clave', 'fallo'], [402, 'voz_saldo', 'fallo'], [429, 'voz_ocupada', 'fallo'], [500, 'voz_error', 'fallo']])('si responde %i, dice %s y no cuenta los minutos', async (estado, codigo, queda) => {
    pide.mockImplementation(async () => new Response('{"detail":"cuenta de Carlos"}', { status: estado }));
    const e = await oir(q, req(64_000)).catch((x: Error) => x);
    expect(e).toMatchObject({ codigo }); expect((e as Error).message).not.toContain('Carlos');
    expect(cierre()).toEqual([{ id: 9, estado: queda, motivo: codigo }]);
  });
  it('un 401 por falta de créditos no culpa a la clave', async () => {
    pide.mockImplementation(async () => new Response('{"detail":{"status":"quota_exceeded"}}', { status: 401 }));
    await expect(oir(q, req(64_000))).rejects.toMatchObject({ codigo: 'voz_saldo' });
  });
  it('sin conexión pudo cobrarse: se cuenta', async () => {
    pide.mockImplementation(async () => { throw new Error('red'); });
    await expect(oir(q, req(64_000))).rejects.toMatchObject({ codigo: 'voz_conexion' });
    expect(cierre()).toEqual([{ id: 9, estado: 'hecho', motivo: 'voz_conexion' }]);
  });
});

describe('lo que sabe cada pantalla', () => {
  it('usa ElevenLabs solo con clave, encendido y con minutos; los ajustes de antes siguen valiendo', async () => {
    expect((await identidad()).oido_nube).toBe(true);
    const { oido_motor: _m, oido_tope: _t, ...viejos } = VOZ_DE_FABRICA;
    m.cfg.eco_voz = JSON.stringify({ ...viejos, nombre: 'Aura' });
    expect(await identidad()).toMatchObject({ nombre: 'Aura', oido: true, oido_nube: true });
    m.ms = 300 * 60_000 - 1000; expect((await identidad()).oido_nube).toBe(false); m.ms = 0;
    con({}, ''); expect(await identidad()).toMatchObject({ oido: true, oido_nube: false });
    con({ oido_motor: 'gratis' }); expect((await identidad()).oido_nube).toBe(false);
  });
  it('el panel dice los minutos y por qué falló', async () => {
    m.ms = 61_000; m.motivo = 'voz_clave';
    expect((await leerVoz()).oido).toEqual({ minutos: 2, falla: 'voz_clave' });
  });
});
