/** pon-3a · relojes de cualquier marca: el protocolo ADMS (ZKTeco y compatibles) y la entrada única de marcas. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Marca = { empleado_id: number; tipo: string; ms: number; reloj_id: number | null };
const db = vi.hoisted(() => ({
  marcas: [] as { empleado_id: number; tipo: string; ms: number; reloj_id: number | null }[],
  sinDueno: [] as unknown[], reloj: null as unknown, log: vi.fn(async () => undefined), ingresar: vi.fn(),
}));
const p = (o: unknown) => o as Record<string, number>;
// av-3 y av-5: los avisos al celular no se prueban aquí
vi.mock('../src/modulos/avisos/eventos', () => ({ despacharLuego: vi.fn(), avisarCobro: vi.fn(), avisarCobroAnulado: vi.fn(), avisarVentaAnulada: vi.fn(), avisarNotaCredito: vi.fn(), avisarDescuento: vi.fn() }));
vi.mock('../src/modulos/avisos/eventos-ponche', () => ({ avisarMarca: vi.fn(), avisarCorreccion: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (s: string) => {
    if (s.includes('codigo_reloj AS c')) return [{ c: '1', e: 1 }, { c: '2', e: 2 }];
    if (s.includes('asistencia_cierres')) return [{ d: '2026-11-16', h: '2026-11-30' }];
    return [];
  }),
  uno: vi.fn(async (s: string, o: unknown) => {
    const x = p(o);
    if (s.includes('rebote_min')) return { r: 2 };
    if (s.includes('relojes_ponche')) return db.reloj;
    if (s.includes('SELECT 1 FROM nomina.marcas')) return db.marcas.some((m) => m.empleado_id === x.e && (Math.abs(m.ms - x.h!) < x.rb! * 1000 || (m.reloj_id === x.r && m.ms === x.h))) ? {} : undefined;
    if (s.includes('SELECT tipo, extract')) {
      const u = db.marcas.filter((m) => m.empleado_id === x.e && m.ms <= x.h! && m.ms > x.h! - 26 * 3600e3).sort((a, b) => b.ms - a.ms)[0];
      return u ? { tipo: u.tipo, hace: (x.h! - u.ms) / 1000 } : undefined;
    }
    return {};
  }),
  ej: vi.fn(async (s: string, o: unknown) => {
    const x = o as Record<string, unknown>;
    if (s.includes('INSERT INTO nomina.marcas ')) { db.marcas.push({ empleado_id: x.e as number, tipo: x.t as string, ms: x.h as number, reloj_id: x.r as number }); return 1; }
    if (s.includes('marcas_sin_dueno')) { db.sinDueno.push(x); return 1; }
    return 1;
  }),
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } },
  ipDe: (r: Request) => r.headers.get('x-real-ip'), json: vi.fn(), resumenError: String,
}));
vi.mock('@/lib/archivos', () => ({ guardarArchivo: vi.fn() }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
const oficina = { tipo: 'fijo', turno: 'Oficina', inicio_ciclo: '2026-12-14', sucursal_id: 1,
  dias: Array(7).fill({ trabaja: true, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 }) };
vi.mock('../src/modulos/ponche/comun', async (o) => ({
  ...(await o<typeof import('../src/modulos/ponche/comun')>()),
  asignaciones: vi.fn(async (_f: string, e: number) => [{ ...oficina, empleado_id: e }]),
}));

const { ingresarMarcas } = await import('../src/modulos/ponche/reloj-ingresar');
const RELOJ = { id: 1, nombre: 'Reloj ficticio', sucursal_id: 1, zona: 'America/Santo_Domingo', usa_teclas: false, conexion: 'adms' };
const tipos = (e: number) => db.marcas.filter((m: Marca) => m.empleado_id === e).sort((a, b) => a.ms - b.ms).map((m) => m.tipo);

describe('pon-3a: la entrada única de marcas de los relojes', () => {
  beforeEach(() => { db.marcas = []; db.sinDueno = []; });

  it('deduce la jornada, no duplica, guarda los códigos sin dueño y respeta lo cerrado', async () => {
    const r = await ingresarMarcas(RELOJ, [
      { codigo: '1', hora: '2026-12-15 08:00:00', estado: '0' }, { codigo: '1', hora: '2026-12-15 08:01:00', estado: '0' },
      { codigo: '1', hora: '2026-12-15 12:00:00', estado: '0' }, { codigo: '1', hora: '2026-12-15 13:00:00', estado: '0' },
      { codigo: '1', hora: '2026-12-15 17:05:00', estado: '0' }, { codigo: '99', hora: '2026-12-15 08:00:00', estado: null },
      { codigo: '1', hora: '2026-11-20 08:00:00', estado: null },
    ], 'archivo');
    expect(tipos(1)).toEqual(['entrada', 'almuerzo', 'regreso', 'salida']);
    expect([r.guardadas, r.repetidas, r.sin_dueno, r.cerradas]).toEqual([4, 1, 1, 1]);
    // el mismo archivo otra vez no cambia nada (R5)
    expect((await ingresarMarcas(RELOJ, [{ codigo: '1', hora: '2026-12-15 08:00:00', estado: null }], 'archivo')).repetidas).toBe(1);
  });

  it('BTN-001: con la salida olvidada ayer, la marca de hoy es la entrada', async () => {
    await ingresarMarcas(RELOJ, [{ codigo: '2', hora: '2026-12-15 08:00:00', estado: null }, { codigo: '2', hora: '2026-12-16 07:58:00', estado: null }], 'archivo');
    expect(tipos(2)).toEqual(['entrada', 'entrada']);
  });

  it('la tecla del reloj solo vale si se marcó que la usa', async () => {
    await ingresarMarcas({ ...RELOJ, usa_teclas: true }, [{ codigo: '1', hora: '2026-12-15 08:00:00', estado: '1' }], 'archivo');
    expect(tipos(1)).toEqual(['salida']);
  });
});

describe('pon-3a: protocolo ADMS (ZKTeco y compatibles)', async () => {
  vi.doMock('../src/modulos/ponche/reloj-ingresar', async (o) => ({ ...(await o<object>()), ingresarMarcas: db.ingresar }));
  vi.resetModules();
  const { iclock, lineaAttlog } = await import('../src/modulos/ponche/adms');
  const pedir = (ruta: string, q: string, cuerpo?: string) =>
    iclock(new Request(`http://ecognia.test/iclock/${ruta}?${q}`, { method: cuerpo ? 'POST' : 'GET', body: cuerpo, headers: { 'x-real-ip': '10.0.0.5' } }), ruta);
  beforeEach(() => { db.reloj = { ...RELOJ, activo: true, ip: null }; db.ingresar.mockReset(); db.log.mockClear(); });

  it('saluda con sus opciones, recibe ATTLOG y contesta OK', async () => {
    expect(await (await pedir('cdata', 'SN=CQZ1&options=all')).text()).toContain('GET OPTION FROM: CQZ1');
    const r = await pedir('cdata', 'SN=CQZ1&table=ATTLOG', '0012\t2026-12-15 08:03:11\t0\t1\t0\t0\nbasura\n');
    expect(await r.text()).toBe('OK: 1');
    expect(db.ingresar).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), [{ codigo: '12', hora: '2026-12-15 08:03:11', estado: '0' }], 'vivo');
    expect(await (await pedir('cdata', 'SN=CQZ1&table=OPERLOG', 'OPLOG 4\t0')).text()).toBe('OK');
    expect(await (await pedir('getrequest', 'SN=CQZ1')).text()).toBe('OK');
    expect(db.ingresar).toHaveBeenCalledTimes(1);
  });

  it('rechaza el reloj desconocido, el desactivado y el de otra IP, y lo anota (R6)', async () => {
    db.reloj = undefined;
    expect((await pedir('cdata', 'SN=OTRO')).status).toBe(403);
    db.reloj = { ...RELOJ, activo: false, ip: null };
    expect((await pedir('cdata', 'SN=CQZ1')).status).toBe(403);
    db.reloj = { ...RELOJ, activo: true, ip: '200.1.1.1' };
    expect((await pedir('cdata', 'SN=CQZ1&table=ATTLOG', '1\t2026-12-15 08:00:00\t0')).status).toBe(403);
    expect(db.ingresar).not.toHaveBeenCalled();
    expect(db.log).toHaveBeenCalledTimes(3);
    expect(lineaAttlog('1 2\t2026-12-15 08:00:00')).toBeNull();
  });
});
