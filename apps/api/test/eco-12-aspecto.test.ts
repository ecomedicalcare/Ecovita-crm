/** eco-12 · La esfera, el saludo y lo que cada persona cambia para sí misma. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, fila: null as unknown, ej: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => (q.includes('eco_avisos') ? m.fila : { valor: m.cfg[p.k as string] })), sel: vi.fn(async () => []), num: vi.fn(async () => 0),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.ej.push({ q, p }); if (q.startsWith('UPDATE sistema.configuracion')) m.cfg[p.k as string] = p.x as string; return 1; }),
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string) { super(t); } } }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), recargarConfig: vi.fn() }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));

const { ASPECTO_DE_FABRICA: F, SITIOS_DE_FABRICA } = await import('@ecovita/shared');
const { ajustesAspecto, guardarAspecto, guardarMio, leerMio, personalDe } = await import('../src/modulos/eco/aspecto-ajustes');
const { identidad } = await import('../src/modulos/eco/voz-ajustes');
const { registrarLog } = await import('../src/modulos/perfil/registro');
const q = (rol = 'editor') => ({ uid: 7, claims: { rol, permisos: [] } }) as never, P = {} as never;
const MIO = { sin_voz: true, sin_globo: true, sitio: { celular: 'oculto' } };
beforeEach(() => { Object.assign(m, { cfg: {}, fila: null, ej: [] }); vi.mocked(registrarLog).mockClear(); });

describe('la clínica', () => {
  it('solo el superadministrador la cambia, y queda en la bitácora', async () => {
    await expect(guardarAspecto(q(), F, P)).rejects.toMatchObject({ status: 403 });
    await guardarAspecto(q('superadmin'), { ...F, esfera: { ...F.esfera, color: 'coral', estilo: 'anillos' } }, P);
    expect((await identidad()).esfera).toMatchObject({ color: 'coral', estilo: 'anillos', tamano: 'mediana' });
    expect(registrarLog).toHaveBeenCalledOnce();
  });
  it('sin elegir un color, la esfera toma el de su personalidad', async () => {
    expect((await identidad()).esfera.color).toBe('ecognia');
    m.cfg.eco_voz = JSON.stringify({ personaje: 'atlas', nombre: 'Atlas' });
    expect((await identidad()).esfera.color).toBe('cielo');
  });
  it('no guarda un saludo al revés, sin días ni una esfera fuera de rango', async () => {
    for (const x of [{ saludo: { ...F.saludo, desde: 12, hasta: 8 } }, { saludo: { ...F.saludo, dias: [] } }, { esfera: { ...F.esfera, brillo: 9 } }]) await expect(guardarAspecto(q('superadmin'), { ...F, ...x }, P)).rejects.toThrow();
  });
  it('lo dañado vuelve a lo de fábrica sin perder el resto', async () => {
    m.cfg.eco_aspecto = JSON.stringify({ esfera: { color: 'fosforescente' }, saludo: { hora_cierre: 16 }, personal: false });
    expect(await ajustesAspecto()).toEqual({ esfera: F.esfera, saludo: { ...F.saludo, hora_cierre: 16 }, personal: false });
    m.cfg.eco_aspecto = '{roto';
    expect(await ajustesAspecto()).toEqual(F);
  });
});

describe('cada persona', () => {
  it('lo suyo manda sobre lo de la clínica, y lo que no tocó la sigue', async () => {
    m.fila = MIO;
    expect(await identidad(7)).toMatchObject({ callada: true, sitio: { ...SITIOS_DE_FABRICA, celular: 'oculto' } });
    expect(await identidad()).toMatchObject({ callada: false, sitio: SITIOS_DE_FABRICA });
  });
  it('si la clínica no lo permite, no cuenta ni se guarda, pero no se borra', async () => {
    m.fila = MIO; m.cfg.eco_aspecto = JSON.stringify({ personal: false });
    expect(await personalDe(7)).toEqual({ sin_voz: false, sin_globo: false, sitio: {} });
    await expect(guardarMio(q(), MIO)).rejects.toMatchObject({ status: 403 });
    expect(m.ej).toEqual([]);
    expect(await leerMio(q())).toMatchObject({ permitido: false, mio: MIO });
  });
  it('solo guarda sobre su propia cuenta y no acepta otros lugares', async () => {
    await guardarMio(q(), { ...MIO, usuario_id: 1 });
    expect(m.ej).toHaveLength(1);
    expect(m.ej[0]!.p).toEqual({ uid: 7, v: true, g: true, s: '{"celular":"oculto"}' });
    await expect(guardarMio(q(), { ...MIO, sitio: { celular: 'arriba' } })).rejects.toThrow();
  });
});
