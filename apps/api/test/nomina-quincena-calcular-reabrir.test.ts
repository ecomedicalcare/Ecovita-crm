/** nom-3 (D5, D7) · calcular y reabrir una quincena: permiso por acción, fechas futuras, orden de las quincenas, la nota
 * obligatoria para reabrir, nada se reabre después de pagar y reabrir deshace cuotas, novedades y asiento. Ficticio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  per: null as Record<string, unknown> | null,
  posterior: false, suyo: false, pagado: false,
  movs: [] as Record<string, unknown>[],
  ej: [] as [string, Record<string, unknown>][],
}));
const arm = vi.hoisted(() => ({ recibos: [] as unknown[], avisos: [] as unknown[], firma: 'F1' }));
const otros = vi.hoisted(() => ({ desasentar: vi.fn(async () => undefined), log: vi.fn(async () => undefined), regresar: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  sel: vi.fn(async (s: string) => (s.includes('prestamo_movimientos') ? db.movs : [])),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => {
    if (s.includes('FOR UPDATE')) return db.per;
    if (s.includes('quincena > :q::date')) return db.posterior ? { x: 1 } : null;
    if (s.includes('e.usuario_id = :u')) return db.suyo ? { x: 1 } : null;
    if (s.includes('pagado_en IS NOT NULL')) return db.pagado ? { x: 1 } : null;
    if (s.includes('asiento_id::int AS a')) return { a: 600 };
    if (s.includes('INSERT INTO nomina.recibos')) return { id: 1 };
    return null;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: otros.log }));
vi.mock('../src/modulos/nomina/prestamos-escribir', () => ({ alFinal: vi.fn(), regresarCorridas: otros.regresar }));
vi.mock('../src/modulos/nomina/quincenas-datos', () => ({ armarQuincena: vi.fn(async () => arm) }));
vi.mock('../src/modulos/nomina/quincenas-asiento', () => ({ asentarQuincena: vi.fn(), desasentarQuincena: otros.desasentar }));
vi.mock('../src/modulos/nomina/especiales-datos', () => ({ armarEspecial: vi.fn() }));
vi.mock('../src/modulos/nomina/liquidacion-datos', () => ({ armarLiquidacion: vi.fn(), bajaPorLiquidacion: vi.fn() }));
vi.mock('../src/modulos/nomina/comun', async () => {
  const real = await vi.importActual<typeof import('../src/modulos/nomina/comun')>('../src/modulos/nomina/comun');
  return { ...real, hoyRD: () => '2026-12-15' };
});
import { calcularQuincena, reabrirQuincena } from '../src/modulos/nomina/quincenas-escribir';

const quien = (...permisos: string[]) => ({ uid: 5, claims: { rol: 'recepcion', permisos: ['puede_ver_nomina', ...permisos] } as never });
const CALCULA = quien('puede_calcular_nomina'), APRUEBA = quien('puede_aprobar_nomina');
const P = { ip: '127.0.0.1', ua: 'prueba' } as never;
const NOTA = 'Se corrige un salario mal cargado';
const recibo = {
  empleadoId: 3, nombre: 'Ana Prueba', salario: 40000, usuarioId: null,
  r: {
    dias: 15, bruto: 20000, cotizable: 20000, gravable: 18000, descuentos: 2000, neto: 18000, avisos: [], lineas: [],
    retenido: { afp: 574, sfs: 608, dependientes: 0, isr: 0 }, costo: { afp: 1420, sfs: 1418, srl: 220, infotep: 200, total: 3258 },
  },
};
const sqls = () => db.ej.map(([s]) => s);

beforeEach(() => {
  db.per = { id: 7, quincena: '2026-12-01', estado: 'calculada', calculado_por: null, tipo: 'quincena', anio: null };
  db.posterior = false; db.suyo = false; db.pagado = false; db.movs = []; db.ej = [];
  arm.recibos = [recibo]; arm.avisos = []; arm.firma = 'F1';
  vi.clearAllMocks();
});

describe('calcular quincena', () => {
  it('sin puede_calcular_nomina no se calcula (403), aunque apruebe', async () => {
    await expect(calcularQuincena(APRUEBA, { quincena: '2026-12-01' }, P)).rejects.toMatchObject({ status: 403 });
    expect(db.ej).toHaveLength(0);
  });

  it('solo quincenas del día 1 o 16', async () => {
    await expect(calcularQuincena(CALCULA, { quincena: '2026-12-10' }, P)).rejects.toMatchObject({ status: 400, codigo: 'quincena' });
  });

  it('se calcula la actual o la siguiente, nunca una que todavía no llega', async () => {
    await expect(calcularQuincena(CALCULA, { quincena: '2027-01-01' }, P)).rejects.toMatchObject({ status: 400, codigo: 'quincena' });
    await expect(calcularQuincena(CALCULA, { quincena: '2026-12-16' }, P)).resolves.toMatchObject({ id: 7 });
  });

  it('con una quincena posterior aprobada no se calcula una anterior (409)', async () => {
    db.posterior = true;
    await expect(calcularQuincena(CALCULA, { quincena: '2026-12-01' }, P)).rejects.toMatchObject({ status: 409 });
  });

  it('una quincena aprobada no se recalcula: hay que reabrirla (409)', async () => {
    db.per = { ...db.per!, estado: 'aprobada' };
    await expect(calcularQuincena(CALCULA, { quincena: '2026-12-01' }, P)).rejects.toMatchObject({ status: 409, codigo: 'estado' });
  });

  it('sin empleados con salario no se calcula (409)', async () => {
    arm.recibos = [];
    await expect(calcularQuincena(CALCULA, { quincena: '2026-12-01' }, P)).rejects.toMatchObject({ status: 409, codigo: 'empleados' });
  });

  it('rehace los recibos, guarda los totales y anota quién la calculó', async () => {
    const r = await calcularQuincena(CALCULA, { quincena: '2026-12-01' }, P);
    expect(r.mensaje).toMatch(/1 recibos/);
    expect(sqls().findIndex((s) => s.includes('DELETE FROM nomina.recibos'))).toBeLessThan(sqls().findIndex((s) => s.includes('SET empleados')));
    expect(db.ej.find(([s]) => s.includes('SET empleados'))?.[1]).toMatchObject({ n: 1, b: 20000, ne: 18000, co: 3258, firma: 'F1' });
    expect(db.ej.find(([s]) => s.includes('calculado_por = :u'))?.[1]).toMatchObject({ u: 5, id: 7 });
  });

  it('un neto negativo se guarda en cero en el recibo y en el total', async () => {
    arm.recibos = [{ ...recibo, r: { ...recibo.r, neto: -300 } }];
    await calcularQuincena(CALCULA, { quincena: '2026-12-01' }, P);
    expect(db.ej.find(([s]) => s.includes('SET empleados'))?.[1]).toMatchObject({ ne: 0 });
  });
});

describe('reabrir quincena: reglas', () => {
  beforeEach(() => { db.per = { ...db.per!, estado: 'aprobada' }; });

  it('sin puede_aprobar_nomina no se reabre (403)', async () => {
    await expect(reabrirQuincena(CALCULA, { id: 7, nota: NOTA }, P)).rejects.toMatchObject({ status: 403, codigo: 'sin_permiso' });
  });

  it('pide una nota de al menos 10 letras (D5)', async () => {
    await expect(reabrirQuincena(APRUEBA, { id: 7 }, P)).rejects.toMatchObject({ status: 400, codigo: 'nota' });
    await expect(reabrirQuincena(APRUEBA, { id: 7, nota: 'corta' }, P)).rejects.toMatchObject({ status: 400, codigo: 'nota' });
    expect(db.ej).toHaveLength(0);
  });

  it('quien cobra en la quincena no la reabre (403)', async () => {
    db.suyo = true;
    await expect(reabrirQuincena(APRUEBA, { id: 7, nota: NOTA }, P)).rejects.toMatchObject({ status: 403, codigo: 'reabrir' });
  });

  it('una quincena pagada no se reabre: la corrección va como novedad (409)', async () => {
    db.per = { ...db.per!, estado: 'pagada' };
    await expect(reabrirQuincena(APRUEBA, { id: 7, nota: NOTA }, P)).rejects.toMatchObject({ status: 409, message: /novedad/ });
  });

  it('con un solo recibo pagado ya no se reabre (D7)', async () => {
    db.pagado = true;
    await expect(reabrirQuincena(APRUEBA, { id: 7, nota: NOTA }, P)).rejects.toMatchObject({ status: 409, message: /al menos un recibo/ });
    expect(otros.desasentar).not.toHaveBeenCalled();
  });

  it('una quincena solo calculada no se reabre (409)', async () => {
    db.per = { ...db.per!, estado: 'calculada' };
    await expect(reabrirQuincena(APRUEBA, { id: 7, nota: NOTA }, P)).rejects.toMatchObject({ status: 409 });
  });

  it('con una posterior aprobada se reabre primero esa (409)', async () => {
    db.posterior = true;
    await expect(reabrirQuincena(APRUEBA, { id: 7, nota: NOTA }, P)).rejects.toMatchObject({ status: 409, message: /posterior/ });
  });
});

describe('reabrir quincena: deshace lo de aprobar', () => {
  beforeEach(() => { db.per = { ...db.per!, estado: 'aprobada' }; });

  it('devuelve las cuotas cobradas al saldo, suelta las novedades, revierte el asiento y vuelve a «calculada»', async () => {
    db.movs = [{ id: 1, prestamo_id: 4, cuota_id: 91, monto: '1500.00' }];
    const r = await reabrirQuincena(APRUEBA, { id: 7, nota: NOTA }, P);
    expect(r.mensaje).toMatch(/reabierta/);
    expect(db.ej.find(([s]) => s.includes('UPDATE nomina.prestamo_cuotas'))?.[1]).toMatchObject({ m: '1500.00', k: 91 });
    expect(db.ej.find(([s]) => s.includes('saldo = saldo + :m'))?.[1]).toMatchObject({ m: '1500.00', pr: 4 });
    expect(sqls().some((s) => s.includes("DELETE FROM nomina.prestamo_movimientos WHERE periodo_id = :id AND tipo = 'cuota'"))).toBe(true);
    expect(sqls().some((s) => s.includes('SET aplicada_periodo_id = NULL'))).toBe(true);
    expect(sqls().some((s) => s.includes('origen_periodo_id = :id') && s.includes('deleted_at = now()'))).toBe(true);
    // FIN-6: las cuotas que esta corrida pasó al final vuelven a su quincena
    expect(otros.regresar).toHaveBeenCalledWith({}, 7);
    expect(otros.desasentar).toHaveBeenCalledWith({}, 600, NOTA, 5);
    expect(db.ej.find(([s]) => s.includes("estado = 'calculada'"))?.[1]).toMatchObject({ u: 5, nota: NOTA, id: 7 });
    expect(otros.log).toHaveBeenCalledWith(5, 'reabrir_quincena', 'nomina', expect.stringContaining(NOTA), P, { referencia: 7 });
  });
});
