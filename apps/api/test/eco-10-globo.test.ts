/** eco-10 · El globito: solo lo que cada persona puede ver, los mensajes de la clínica en su fecha y para quien son. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DichoGlobo } from '@ecovita/shared';

const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, mensajes: [] as object[], encendidos: true, panel: 'general', tarjetas: [] as object[], sql: [] as { q: string; p: Record<string, unknown> }[], cuantos: 0 }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); return q.includes('eco_avisos') ? { encendidos: m.encendidos, dia: null, cierre: null, semana: null, vistos: {} } : { id: 9 }; }),
  sel: vi.fn(async (q: string) => (q.includes('eco_mensajes') ? m.mensajes : [])), num: vi.fn(async () => m.cuantos), tx: vi.fn(),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); if (q.includes('sistema.configuracion')) m.cfg[p.k as string] = p.x as string; return p.id === 404 ? 0 : 1; }),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_k: string, d: number) => d), cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async () => true), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/tablero/panel', () => ({ panelDe: async () => ({ propio: m.panel, otorgadas: null }) }));
vi.mock('../src/modulos/tablero/cache', () => ({ enCache: (_c: string, _t: number, f: () => unknown) => f() }));
vi.mock('../src/modulos/eco/resumen', () => ({ veSemana: async () => false, resumenEco: async () => ({ frase: '', tarjetas: m.tarjetas, fallas: [] }) }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: async () => 'dato', lunesDe: () => '', resumenSemana: async () => null }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => k)])));

const { GLOBO_DE_FABRICA, estadoMensaje, proximoDicho } = await import('@ecovita/shared');
const { INVITACIONES, globo } = await import('../src/modulos/eco/globo');
const { ajustesGlobo, guardarGlobo, guardarMensaje, quitarMensaje } = await import('../src/modulos/eco/globo-ajustes');
const { identidad } = await import('../src/modulos/eco/voz-ajustes');
const { TEMAS } = await import('../src/modulos/eco/guia');
const { decidir, indexar, leer, puntuar } = await import('../src/modulos/eco/motor');
const { leerOrden } = await import('../src/modulos/eco/ordenes');
const { registrarLog } = await import('../src/modulos/perfil/registro');

const q = (permisos: string[] = [], rol = 'editor') => ({ uid: 7, claims: { sub: '7', rol, permisos } }) as never, P = {} as never, SUPER = q([], 'superadmin');
const msj = (x: object = {}) => ({ id: 1, texto: 'El viernes cerramos temprano', toque: 'nada', valor: '', publico: [], desde: '', hasta: '', activo: true, ...x });
const textos = async (quien = q()) => (await globo(quien)).dichos.map((d) => d.id);
beforeEach(() => { Object.assign(m, { cfg: {}, mensajes: [], encendidos: true, panel: 'general', tarjetas: [], sql: [], cuantos: 0 }); vi.mocked(registrarLog).mockClear(); });

describe('lo que dice', () => {
  it('Eco entiende cada pregunta de sus invitaciones como el tema que revisa el permiso', () => {
    const ix = indexar(TEMAS);
    for (const [tema, , pregunta] of INVITACIONES) {
      const l = leer(pregunta, ix, '2026-12-26'), d = decidir(puntuar(l, ix, null));
      expect([pregunta, d.tipo === 'respuesta' ? d.tema.id : d.tipo], pregunta).toEqual([pregunta, tema]);
      expect(leerOrden(pregunta, '2026-12-26'), `${pregunta} no es una orden`).toBeNull();
    }
  });
  it('nunca invita a algo que la persona no puede ver', async () => {
    const nada = await textos(), agenda = await textos(q(['puede_ver_citas', 'puede_eco_agenda'])), todo = await textos(SUPER);
    expect(nada).not.toContain('guia.agenda.dato_citas');
    expect(nada).not.toContain('recorrido.nomina');
    expect(nada).toContain('recorrido.general');
    expect(agenda).toContain('guia.agenda.dato_citas');
    expect(agenda).not.toContain('guia.finanzas.ganancia');
    expect(todo).toEqual(expect.arrayContaining(['guia.finanzas.ganancia', 'recorrido.nomina']));
  });
  it('lo pendiente sale sin dinero, y solo lo que pide atención', async () => {
    m.tarjetas = [{ clave: 'pacs', frase: 'Quedan 3 informes por firmar.', aviso: true, dinero: false }, { clave: 'por_cobrar', frase: 'Te deben 9,000 pesos.', aviso: true, dinero: true }, { clave: 'agenda', frase: 'Hoy no hay citas.', aviso: false, dinero: false }];
    expect((await textos()).filter((x) => x.startsWith('pendiente'))).toEqual(['pendiente.pacs']);
    m.cfg.eco_globo = JSON.stringify({ ...GLOBO_DE_FABRICA, pendientes: false, guia: false });
    expect(await textos()).toEqual([]);
  });
  it('los de la clínica, en su fecha y para quien son', async () => {
    m.mensajes = [msj(), msj({ id: 2, publico: ['medico'] }), msj({ id: 3, publico: ['administracion', 'recepcion'] }), msj({ id: 4, hasta: '2020-01-01' }), msj({ id: 5, desde: '2999-01-01' }), msj({ id: 6, activo: false })];
    const suyos = async (panel: string, rol = 'editor') => { m.panel = panel; return (await textos(q([], rol))).filter((x) => x.startsWith('clinica')); };
    expect(await suyos('general')).toEqual(['clinica.1']);
    expect(await suyos('medico')).toEqual(['clinica.1', 'clinica.2']);
    expect(await suyos('recepcion')).toEqual(['clinica.1', 'clinica.3']);
    expect(await suyos('general', 'admin')).toEqual(['clinica.1', 'clinica.3']);
  });
  it('un recorrido que la persona no puede abrir se queda en solo mensaje', async () => {
    m.mensajes = [msj({ toque: 'recorrido', valor: 'nomina' })];
    expect((await globo(q())).dichos[0]!.accion).toEqual({ tipo: 'nada' });
    expect((await globo(SUPER)).dichos[0]!.accion).toEqual({ tipo: 'recorrido', clave: 'nomina' });
  });
  it('apagado por la clínica o por la persona: no baja nada', async () => {
    m.encendidos = false;
    expect(await globo(SUPER)).toMatchObject({ modo: 'apagado', dichos: [] });
    m.encendidos = true; m.cfg.eco_globo = JSON.stringify({ ...GLOBO_DE_FABRICA, modo: 'apagado' });
    expect(await globo(SUPER)).toMatchObject({ modo: 'apagado', dichos: [] });
  });
});

describe('ajustes', () => {
  it('de fábrica, abajo a la derecha en los tres equipos; lo dañado vuelve a fábrica y la ubicación llega a todos', async () => {
    expect((await identidad()).sitio).toEqual({ computadora: 'abajo', tablet: 'abajo', celular: 'abajo' });
    m.cfg.eco_globo = '{roto';
    expect(await ajustesGlobo()).toEqual(GLOBO_DE_FABRICA);
    await guardarGlobo(SUPER, { ...GLOBO_DE_FABRICA, sitio: { computadora: 'cabecera', tablet: 'ambos', celular: 'oculto' } }, P);
    expect((await identidad()).sitio.celular).toBe('oculto');
    expect(registrarLog).toHaveBeenCalledOnce();
  });
  it('solo el superadministrador, con valores válidos', async () => {
    await expect(guardarGlobo(q([], 'admin'), GLOBO_DE_FABRICA, P)).rejects.toMatchObject({ status: 403 });
    await expect(guardarMensaje(q([], 'admin'), msj(), P)).rejects.toMatchObject({ status: 403 });
    await expect(quitarMensaje(q([], 'admin'), { id: 1 }, P)).rejects.toMatchObject({ status: 403 });
    await expect(guardarGlobo(SUPER, { ...GLOBO_DE_FABRICA, cada: 4 }, P)).rejects.toThrow();
    for (const x of [{ texto: ' ' }, { toque: 'pregunta' }, { toque: 'recorrido', valor: 'otro' }, { desde: '2026-12-10', hasta: '2026-12-09' }, { hasta: '2026-13-40' }]) await expect(guardarMensaje(SUPER, msj(x), P)).rejects.toThrow();
  });
  it('guarda, quita y pone tope a los mensajes', async () => {
    await guardarMensaje(SUPER, msj({ id: 0, toque: 'eco', valor: 'sobra', hasta: '2026-12-31' }), P);
    expect(m.sql.at(-1)!.p).toMatchObject({ valor: '', desde: null, hasta: '2026-12-31', u: 7 });
    m.cuantos = 50;
    await expect(guardarMensaje(SUPER, msj({ id: 0 }), P)).rejects.toMatchObject({ status: 422 });
    await expect(quitarMensaje(SUPER, { id: 404 }, P)).rejects.toMatchObject({ status: 404 });
  });
  it('el estado de un mensaje según el día', () => {
    expect([{}, { activo: false }, { hasta: '2026-12-25' }, { desde: '2026-12-27' }, { desde: '2026-12-26', hasta: '2026-12-26' }].map((x) => estadoMensaje(msj(x) as never, '2026-12-26'))).toEqual(['sale', 'apagado', 'terminado', 'programado', 'sale']);
  });
});

describe('a quién le toca', () => {
  const d = (id: string, de: DichoGlobo['de'], modulo: string | null = null): DichoGlobo => ({ id, de, texto: id, modulo, accion: { tipo: 'nada' } });
  const decir = (l: DichoGlobo[], modulo: (n: number) => string | null, cuantos: number) => {
    const ultima = new Map<string, number>(), r: string[] = [];
    for (let n = 0; n < cuantos; n++) { const x = proximoDicho(l, modulo(n), n, ultima); if (!x) break; ultima.set(x.id, n); r.push(x.id); }
    return r;
  };
  it('reparte y pone delante lo del módulo abierto', () => {
    const l = [d('c1', 'clinica'), d('p1', 'pendiente'), d('g1', 'guia'), d('g2', 'guia'), d('g3', 'guia', 'agenda'), d('g4', 'guia')];
    expect(decir(l, () => 'agenda', 8)).toEqual(['c1', 'p1', 'g3', 'g1', 'c1', 'p1', 'g2', 'g4']);
    expect(decir([], () => null, 3)).toEqual([]);
  });
  it('con varios mensajes de la clínica salen todos, aunque se cambie de pantalla a cada rato', () => {
    const l = [d('c1', 'clinica'), d('c2', 'clinica'), d('c3', 'clinica'), d('g1', 'guia', 'agenda'), d('g2', 'guia', 'pos')];
    expect(decir(l, (n) => (n % 2 ? 'agenda' : 'pos'), 20)).toEqual(expect.arrayContaining(['c1', 'c2', 'c3', 'g1', 'g2']));
  });
  it('no dice lo mismo dos veces seguidas si hay otra cosa', () => {
    const r = decir([d('c1', 'clinica'), d('g1', 'guia', 'agenda')], () => 'agenda', 12);
    expect(r.every((x, i) => x !== r[i - 1])).toBe(true);
    expect(decir([d('c1', 'clinica')], () => null, 3)).toEqual(['c1', 'c1', 'c1']);
  });
});
