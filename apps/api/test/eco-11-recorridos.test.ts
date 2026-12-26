/** eco-11 · Recorridos: cada quien con los suyos según sus permisos, los obligatorios de su rol, y solo el superadministrador los cambia. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, panel: 'general', filas: 1, gente: [] as object[], hechos: [] as object[], sql: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string) => (q.includes('eco_avisos') ? { encendidos: true, bienvenida: true, dia: null, cierre: null, semana: null, vistos: {} } : q.includes('sistema.configuracion') ? { valor: m.cfg.eco_recorridos ?? '{}' } : null)), num: vi.fn(async () => 0), tx: vi.fn(async (f: (c: object) => unknown) => f({})),
  sel: vi.fn(async (q: string) => (q.includes('seguridad.usuarios') ? m.gente : q.includes('eco_recorridos') ? m.hechos : [])),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); if (q.includes('UPDATE sistema.configuracion SET')) m.cfg[p.k as string] = p.x as string; return m.filas; }),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_k: string, d: number) => d), cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async () => true), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/tablero/panel', () => ({ panelDe: async () => ({ propio: m.panel, otorgadas: null }) }));
vi.mock('../src/modulos/tablero/cache', () => ({ enCache: (_c: string, _t: number, f: () => unknown) => f() }));
vi.mock('../src/modulos/eco/resumen', () => ({ veSemana: async () => false, resumenEco: async () => ({ frase: '', tarjetas: [], fallas: [] }) }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: async () => 'dato', lunesDe: () => '', resumenSemana: async () => null }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => k)])));

const { CLAVES_RECORRIDO, PASOS_RECORRIDO, RECORRIDOS_DE_FABRICA, cuentaDe, dichoRecorrido, introRecorrido, sanearRecorridos } = await import('@ecovita/shared');
const { anotarRecorrido, misRecorridos, veRecorrido } = await import('../src/modulos/eco/recorridos');
const { ajustesRecorridos, guardarGeneral, guardarRecorrido } = await import('../src/modulos/eco/recorridos-ajustes');
const { exportarRecorridos, leerRecorridos } = await import('../src/modulos/eco/recorridos-panel');
const { globo } = await import('../src/modulos/eco/globo');
const { contestar } = await import('../src/modulos/eco/responder').then((x) => ({ contestar: x.contestar as unknown as (...a: unknown[]) => Promise<{ titulo: string; texto: string; acciones: unknown[] }> }));
const { temaPorId } = await import('../src/modulos/eco/guia');
const { registrarLog } = await import('../src/modulos/perfil/registro');
const q = (permisos: string[] = [], rol = 'editor') => ({ uid: 7, claims: { sub: '7', rol, permisos } }) as never;
const SUPER = q([], 'superadmin'), P = {} as never;
const poner = (x: object) => { m.cfg.eco_recorridos = JSON.stringify({ ...RECORRIDOS_DE_FABRICA, ...x }); };
beforeEach(() => { Object.assign(m, { cfg: {}, panel: 'general', gente: [], filas: 1, hechos: [], sql: [] }); vi.mocked(registrarLog).mockClear(); });

describe('lo de cada persona', () => {
  it('el superadministrador puede con todos; sin permisos quedan el general y el perfil', () => {
    expect(CLAVES_RECORRIDO.filter((k) => !veRecorrido(SUPER, k))).toEqual([]);
    expect(veRecorrido(q(), 'general') && veRecorrido(q(), 'perfil')).toBe(true);
    expect(veRecorrido(q(), 'nomina')).toBe(false);
  });
  it('le faltan solo los obligatorios de su rol que puede abrir, encendidos y sin terminar', async () => {
    poner({ obligatorios: { general: ['todos'], perfil: ['medico'], nomina: ['todos'], agenda: ['todos'] }, apagados: ['agenda'] });
    expect((await misRecorridos(q())).pendientes).toEqual(['general']);
    m.panel = 'medico';
    expect((await misRecorridos(q())).pendientes.sort()).toEqual(['general', 'perfil']);
    m.hechos = [{ clave: 'general' }];
    expect(await misRecorridos(q())).toMatchObject({ hechos: ['general'], pendientes: ['perfil'], apagados: ['agenda'] });
    expect((await misRecorridos(SUPER)).pendientes).toContain('nomina');
  });
  it('anota solo sobre sí misma y sobre lo que puede abrir', async () => {
    await anotarRecorrido(q(), { clave: 'general', paso: 9, total: 5, fin: true });
    expect(m.sql.at(-1)!.p).toEqual({ uid: 7, k: 'general', paso: 5, total: 5, fin: true });
    await expect(anotarRecorrido(q(), { clave: 'nomina', paso: 1, total: 5, fin: false })).rejects.toMatchObject({ status: 403 });
    await expect(anotarRecorrido(q(), { clave: 'nomina', sirvio: true })).rejects.toMatchObject({ status: 403 });
    await expect(anotarRecorrido(q(), { clave: 'otro', paso: 1, total: 5, fin: false })).rejects.toThrow();
  });
  it('si le sirvió se guarda solo cuando el final quedó anotado', async () => {
    m.filas = 0;
    await expect(anotarRecorrido(q(), { clave: 'general', sirvio: true })).rejects.toMatchObject({ status: 409 });
  });
  it('lo que había terminado en su equipo se suma sin lo que no puede ni lo que no existe', async () => {
    await anotarRecorrido(q(), { de_equipo: ['general', 'nomina', 'inventado'] });
    expect(m.sql.at(-1)!.p.claves).toEqual(['general']);
    m.sql = [];
    await anotarRecorrido(q(), { de_equipo: ['inventado'] });
    expect(m.sql).toEqual([]);
  });
});

describe('el globito y las respuestas', () => {
  const guia = async (x = q()) => (await globo(x)).dichos.filter((d) => d.accion.tipo === 'recorrido').map((d) => d.id);
  it('no ofrece los terminados ni los apagados, y sin sugerencias quedan los obligatorios', async () => {
    expect(await guia()).toContain('recorrido.general');
    m.hechos = [{ clave: 'general' }];
    expect(await guia()).not.toContain('recorrido.general');
    m.hechos = []; poner({ sugerir: false });
    expect(await guia()).toEqual([]);
    poner({ sugerir: false, obligatorios: { general: ['todos'] } });
    expect(await guia()).toEqual(['obligatorio.general']);
    poner({ obligatorios: { general: ['todos'] } });
    expect((await guia()).filter((x) => x.endsWith('.general'))).toEqual(['obligatorio.general']);
  });
  it('si está apagado lo dice y no pone el botón', async () => {
    const t = temaPorId.get('recorrido.agenda')!;
    expect((await contestar(SUPER, t)).acciones).toContainEqual(expect.objectContaining({ tipo: 'recorrido', clave: 'agenda' }));
    poner({ apagados: ['agenda'] });
    const r = await contestar(SUPER, t);
    expect(JSON.stringify(r.acciones)).not.toContain('recorrido');
    expect(r.texto).toContain('apagado');
  });
});

describe('el tablero', () => {
  it('cada quien con los suyos, su porcentaje y lo que le falta', async () => {
    m.gente = [{ id: 1, nombre: 'Ana Prueba', rol: 'editor', vista: 'recepcion', medico: false, permisos: [] }, { id: 2, nombre: 'Beto Prueba', rol: 'superadmin', vista: null, medico: false, permisos: [] }];
    m.hechos = [{ usuario_id: 1, clave: 'general', paso: 5, total: 5, sirvio: true, de_equipo: false, terminado: '2026-12-26 10:00', ultima: '2026-12-26 10:01' }, { usuario_id: 1, clave: 'perfil', paso: 2, total: 6, sirvio: null, de_equipo: false, terminado: null, ultima: '2026-12-26 11:00' }];
    poner({ obligatorios: { perfil: ['recepcion'] } });
    const [ana, beto] = (await leerRecorridos()).personas;
    expect(ana).toMatchObject({ publico: 'recepcion', ultima: '2026-12-26 11:00' });
    expect(cuentaDe(ana!)).toMatchObject({ tocan: ana!.recorridos.length, hechos: 1, obligatorios: 1, faltan: 1, sirvio: 1 });
    expect(ana!.recorridos.map((r) => r.clave)).not.toContain('nomina');
    expect(ana!.recorridos.find((r) => r.clave === 'perfil')).toMatchObject({ estado: 'a_medias', paso: 2, total: 6 });
    expect(beto!.publico).toBe('administracion');
    expect(cuentaDe(beto!)).toMatchObject({ tocan: CLAVES_RECORRIDO.length, hechos: 0, pct: 0 });
    poner({ apagados: ['general'] });
    expect(cuentaDe((await leerRecorridos()).personas[0]!).hechos).toBe(0);
  });
  it('exportar y cambiar, solo el superadministrador y con rastro en la bitácora', async () => {
    const editar = { clave: 'agenda', encendido: false, obligatorio: ['medico'], textos: { intro: 'Hola.' } };
    for (const f of [() => exportarRecorridos(q([], 'admin'), P), () => guardarRecorrido(q([], 'admin'), editar, P), () => guardarGeneral(q([], 'admin'), { bienvenida: false, narrar: true, sugerir: false }, P)]) await expect(Promise.resolve().then(f)).rejects.toMatchObject({ status: 403 });
    expect(registrarLog).not.toHaveBeenCalled();
    await exportarRecorridos(SUPER, P);
    await guardarRecorrido(SUPER, editar, P);
    await guardarGeneral(SUPER, { bienvenida: false, narrar: true, sugerir: false }, P);
    expect(registrarLog).toHaveBeenCalledTimes(3);
    expect(vi.mocked(registrarLog).mock.calls[0]![1]).toBe('exportar');
    expect(await ajustesRecorridos()).toEqual({ bienvenida: false, narrar: true, sugerir: false, apagados: ['agenda'], obligatorios: { agenda: ['medico'] }, textos: { agenda: { intro: 'Hola.' } } });
    await guardarRecorrido(SUPER, { ...editar, encendido: true, obligatorio: [], textos: {} }, P);
    expect(await ajustesRecorridos()).toMatchObject({ apagados: [], obligatorios: {}, textos: {} });
    await expect(guardarRecorrido(SUPER, { ...editar, textos: { 'Un paso que no existe': 'x' } }, P)).rejects.toThrow();
  });
});

describe('los textos', () => {
  it('cada paso de un recorrido tiene su propio título: por él se guardan los cambios', () => {
    for (const k of CLAVES_RECORRIDO) { const t = PASOS_RECORRIDO[k].map((p) => p[1]); expect(new Set(t).size, k).toBe(t.length); }
  });
  it('se dice lo cambiado, y lo que ya no existe se descarta', () => {
    const t = PASOS_RECORRIDO.agenda[0]![1];
    expect(dichoRecorrido('agenda', 0, { [t]: 'Mi texto.' })).toBe(`${t}. Mi texto.`);
    expect([dichoRecorrido('agenda', 'intro', { intro: 'Hola.' }), dichoRecorrido('agenda', 'intro')]).toEqual(['Hola.', introRecorrido('agenda')]);
    expect(sanearRecorridos({ bienvenida: 'x', apagados: ['otro', 'agenda'], obligatorios: { agenda: ['jefe'] }, textos: { agenda: { viejo: 'x', [t]: 'y' }, otro: {} } })).toEqual({ ...RECORRIDOS_DE_FABRICA, apagados: ['agenda'], textos: { agenda: { [t]: 'y' } } });
    expect(sanearRecorridos(null)).toEqual(RECORRIDOS_DE_FABRICA);
  });
});
