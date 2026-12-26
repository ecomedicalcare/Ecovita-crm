/** eco-5 · Lo que Eco dice por su cuenta: cuándo, a quién, sin repetirse y sin enseñar dinero que nadie pidió. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fila = { encendidos: boolean; dia: string | null; cierre: string | null; semana: string | null; vistos: Record<string, number> };
const m = vi.hoisted(() => ({ ahora: '2026-12-22 09:00:00', fila: null as unknown, puedeSemana: false, tarjetas: [] as unknown[], fallas: [] as string[], bienvenida: true, hizo: 0, apagados: [] as string[], saludo: {} as object, total: 1000, ej: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string) => (q.includes('eco_avisos') ? m.fila : { atendidas: 12, nuevos: 3 })),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.ej.push({ q, p }); return 1; }), num: vi.fn(async () => m.hizo), sel: vi.fn(async () => []),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/agenda/comun', async () => ({
  ahoraRd: () => m.ahora, hoyRd: () => m.ahora.slice(0, 10), puede: (q: { claims: { permisos: string[] } }, p: string) => q.claims.permisos.includes(p),
  sumarDias: (f: string, n: number) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
}));
vi.mock('../src/modulos/tablero/cache', () => ({ enCache: (_c: string, _t: number, f: () => unknown) => f() }));
vi.mock('../src/modulos/agenda/dinero', () => ({ movimientos: async () => [{ monto: 800 }, { monto: -100 }] }));
vi.mock('../src/modulos/reportes/comercial', () => ({ totales: async (d: string) => ({ total: d === '2026-12-14' ? m.total : m.total && 800 }) }));
vi.mock('../src/modulos/tesoreria/comun', () => ({ dinero: (v: number) => `RD$ ${v.toFixed(2)}` }));
vi.mock('../src/modulos/eco/recorridos-ajustes', () => ({ ajustesRecorridos: async () => ({ bienvenida: m.bienvenida, apagados: m.apagados }) }));
vi.mock('../src/modulos/eco/recorridos', () => ({ publicosDe: async () => new Set(['recepcion']) }));
vi.mock('../src/modulos/eco/aspecto-ajustes', async () => { const { sanearAspecto } = await import('@ecovita/shared'); return { ajustesAspecto: async () => sanearAspecto({ saludo: m.saludo }) }; });
vi.mock('../src/modulos/eco/voz-ajustes', () => ({ nombreEco: async () => 'Luna' }));
vi.mock('../src/modulos/eco/resumen', () => ({ veSemana: async () => m.puedeSemana, resumenEco: async () => ({ frase: '', tarjetas: m.tarjetas, fallas: m.fallas }) }));

const { novedades, marcarVisto, ajustar } = await import('../src/modulos/eco/novedades');
const { lunesDe, semana } = await import('../src/modulos/eco/semana');
const q = { uid: 7, claims: { rol: 'usuario', permisos: ['puede_ver_citas', 'puede_eco_agenda'] } } as never;
const t = (clave: string, valor: number, aviso = true, dinero = false) => ({ clave, titulo: clave.toUpperCase(), valor, texto: 'por atender', aviso, dinero, frase: `Frase ${clave}.`, filas: [], detalle: '', pregunta: null, accion: { tipo: 'modulo', clave, txt: 'Abrir' } });
const HOY = '2026-12-22', LUNES = '2026-12-21';
const fila = (x: Partial<Fila> = {}): Fila => ({ encendidos: true, dia: HOY, cierre: null, semana: LUNES, vistos: {}, ...x });
const tipos = async () => (await novedades(q)).novedades.map((x) => x.tipo);
beforeEach(() => { Object.assign(m, { ahora: `${HOY} 09:00:00`, fila: fila(), puedeSemana: false, tarjetas: [], fallas: [], bienvenida: true, hizo: 0, apagados: [], saludo: {}, total: 1000, ej: [] }); });

describe('la bienvenida (eco-11)', () => {
  it('sale una sola vez, antes que lo demás y con el nombre de la clínica; al cerrarla queda anotada', async () => {
    m.fila = { ...fila(), bienvenida: false };
    const r = (await novedades(q)).novedades;
    expect(r[0]).toMatchObject({ tipo: 'bienvenida', titulo: 'Hola, soy Luna', accion: { tipo: 'recorrido', clave: 'general' } });
    await marcarVisto(q, { tipo: 'bienvenida' });
    expect(m.ej.at(-1)!.q).toContain('bienvenida = now()');
    m.fila = { ...fila(), bienvenida: true };
    expect(await tipos()).toEqual([]);
  });
  it('no sale a quien ya hizo el recorrido, aunque nunca haya visto un aviso', async () => {
    m.fila = null; m.hizo = 1;
    expect(await tipos()).toEqual([]);
  });
  it('apagada, o con ese recorrido apagado, no sale', async () => {
    m.fila = { ...fila(), bienvenida: false }; m.bienvenida = false;
    expect(await tipos()).toEqual([]);
    m.bienvenida = true; m.apagados = ['general'];
    expect(await tipos()).toEqual([]);
  });
});

describe('el día', () => {
  it('sale la primera vez del día, también a quien nunca lo ha visto, y sin dinero', async () => {
    m.fila = null; m.bienvenida = false;
    m.tarjetas = [t('agenda', 4, false), t('ventas', 9000, false, true), t('por_cobrar', 5000, true, true), t('pacs', 2), t('pacientes', 1, false), t('inventario', 3)];
    const r = (await novedades(q)).novedades;
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ tipo: 'dia', titulo: 'Así va tu día', frase: 'Frase agenda. Frase pacs. Frase pacientes.', filas: [{ txt: 'INVENTARIO', valor: '3 por atender' }] });
    expect(JSON.stringify(r)).not.toMatch(/9,?000|5,?000/);
    // Lo que cuenta es la medida para lo nuevo solo cuando la persona lo cierra
    expect(m.ej).toEqual([]);
    await marcarVisto(q, { tipo: 'dia' });
    expect(JSON.parse(m.ej.at(-1)!.p.v as string)).toEqual({ ecf: 0, pacs: 2, inventario: 3 });
  });
  it('el saludo que nadie cerró no se traga lo nuevo cuando pasa su horario', async () => {
    m.saludo = { desde: 8, hasta: 12 }; m.tarjetas = [t('ecf', 3)]; m.fila = fila({ dia: null, vistos: { ecf: 0 } }); m.ahora = `${HOY} 11:50:00`;
    expect(await tipos()).toEqual(['dia']);
    expect(m.ej).toEqual([]);
    m.ahora = `${HOY} 12:05:00`;
    expect(await tipos()).toEqual(['nuevo']);
  });
  it('sin nada que pueda ver, no dice nada', async () => { m.fila = null; m.bienvenida = false; expect(await tipos()).toEqual([]); });
  it('apagados: ni cuenta ni consulta nada', async () => {
    m.fila = fila({ encendidos: false, dia: null }); m.tarjetas = [t('pacs', 2)];
    expect(await novedades(q)).toEqual({ encendidos: false, novedades: [] });
    expect(m.ej).toEqual([]);
  });
});

describe('lo nuevo', () => {
  it('avisa cuando sube, no cuando sigue igual, y lo atendido baja la medida', async () => {
    m.tarjetas = [t('pacs', 5), t('inventario', 3), t('tareas', 9)];
    m.fila = fila({ vistos: { ecf: 0, pacs: 3, inventario: 3 } });
    expect((await novedades(q)).novedades).toMatchObject([{ tipo: 'nuevo', clave: 'pacs', valor: 5, titulo: 'PACS: 2 más', frase: 'Frase pacs.' }]);
    expect(m.ej).toEqual([]);
    m.tarjetas = [t('pacs', 1), t('inventario', 3)];
    expect(await tipos()).toEqual([]);
    expect(JSON.parse(m.ej.at(-1)!.p.v as string)).toMatchObject({ pacs: 1 });
  });
  it('una factura electrónica rechazada avisa aunque antes no hubiera ninguna', async () => {
    m.tarjetas = [t('ecf', 1)]; m.fila = fila({ vistos: { ecf: 0 } });
    expect(await tipos()).toEqual(['nuevo']);
  });
  it('si un módulo no se pudo leer, no da por atendido lo suyo', async () => {
    m.fallas = ['PACS']; m.fila = fila({ vistos: { ecf: 0, pacs: 3, inventario: 0 } });
    expect(await tipos()).toEqual([]);
    expect(m.ej).toEqual([]);
  });
});

describe('la tarde y la semana', () => {
  it('el cierre sale desde las 5 si queda algo, sin deudas y una sola vez', async () => {
    m.tarjetas = [t('firmar', 2), t('por_cobrar', 5000, true, true), t('agenda', 3, false)];
    expect(await tipos()).toEqual([]);
    m.ahora = `${HOY} 17:05:00`;
    expect((await novedades(q)).novedades).toMatchObject([{ tipo: 'cierre', filas: [{ txt: 'FIRMAR', valor: '2 por atender' }] }]);
    m.fila = fila({ cierre: HOY });
    expect(await tipos()).toEqual([]);
  });
  it('la semana, solo a quien puede, una vez, tapada y contra la anterior', async () => {
    m.fila = fila({ semana: '2026-12-14' });
    expect(await tipos()).toEqual([]);
    m.puedeSemana = true;
    const [s] = (await novedades(q)).novedades;
    expect(s).toMatchObject({ tipo: 'semana', tapada: true, titulo: 'Tu semana del 14/12 al 20/12', filas: [{ txt: 'Cobrado', valor: 'RD$\u00a0700.00' }, { txt: 'Citas atendidas', valor: '12' }] });
    expect(s!.frase).toBe('Se facturaron RD$\u00a01000.00, 25 % más que la semana anterior.');
    expect(await semana(q)).toContain('La semana del 14/12 al 20/12: se facturaron');
    m.fila = fila();
    expect(await tipos()).toEqual([]);
  });
  it('el lunes es siempre el de esa semana, también en domingo', () => {
    expect(['2026-12-21', '2026-12-26', '2026-12-27', '2027-01-01'].map(lunesDe)).toEqual([LUNES, LUNES, LUNES, '2026-12-28']);
  });
});

describe('lo que se guarda', () => {
  it('cada quien marca solo lo suyo, y de tarde el saludo vale por el cierre', async () => {
    await marcarVisto(q, { tipo: 'dia' });
    expect(m.ej.at(-1)!.p).toMatchObject({ f: HOY, uid: 7 });
    expect(m.ej.at(-1)!.q).not.toContain('cierre');
    m.ahora = `${HOY} 18:00:00`;
    await marcarVisto(q, { tipo: 'dia' });
    expect(m.ej.at(-1)!.q).toContain('cierre');
    await marcarVisto(q, { tipo: 'semana' });
    expect(m.ej.at(-1)!.p.f).toBe(LUNES);
    await ajustar(q, { encendidos: false });
    expect(m.ej.at(-1)!.p).toEqual({ e: false, uid: 7 });
  });
  it('una tarjeta inventada no se guarda y un dato mal escrito se rechaza', async () => {
    await marcarVisto(q, { tipo: 'nuevo', clave: 'otra', valor: 3 });
    expect(m.ej).toEqual([]);
    await expect(marcarVisto(q, { tipo: 'nuevo', clave: 'pacs', valor: -1 })).rejects.toThrow();
    await expect(ajustar(q, {})).rejects.toThrow();
  });
});

describe('cuándo saluda (eco-12)', () => {
  beforeEach(() => { m.fila = fila({ dia: null }); m.tarjetas = [t('pacs', 2)]; });
  it('solo entre sus horas, en sus días y a quien le toca', async () => {
    m.saludo = { desde: 8, hasta: 10 };
    expect(await tipos()).toEqual(['dia']);
    m.saludo = { desde: 10, hasta: 12 };
    expect(await tipos()).toEqual([]);
    m.saludo = { dias: [0, 6] }; // el 22 es martes
    expect(await tipos()).toEqual([]);
    m.saludo = { dias: [2], publico: ['medico'] };
    expect(await tipos()).toEqual([]);
    m.saludo = { dias: [2], publico: ['recepcion'] };
    expect(await tipos()).toEqual(['dia']);
  });
  it('sin saludo, lo que ya estaba no es nuevo; lo que sube después sí', async () => {
    m.saludo = { dia: false };
    expect(await tipos()).toEqual([]);
    expect(JSON.parse(m.ej.at(-1)!.p.v as string)).toEqual({ ecf: 0, pacs: 2, inventario: 0 });
    m.fila = fila({ dia: null, vistos: { ecf: 0, pacs: 2, inventario: 0 } }); m.tarjetas = [t('pacs', 5)];
    expect(await tipos()).toEqual(['nuevo']);
  });
  it('la tarde sale a su hora, o no sale', async () => {
    m.fila = fila({ vistos: { pacs: 2 } }); m.ahora = `${HOY} 15:30:00`;
    expect(await tipos()).toEqual([]);
    m.saludo = { hora_cierre: 15 };
    expect(await tipos()).toEqual(['cierre']);
    m.saludo = { hora_cierre: 15, cierre: false };
    expect(await tipos()).toEqual([]);
  });
});
