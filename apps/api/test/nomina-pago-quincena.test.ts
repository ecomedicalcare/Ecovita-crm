/** nom-4 (D4–D6, D8) · pago de recibos: control interno, impuesto a las transferencias, asiento y quincena «pagada». */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pagarRecibosSchema } from '@ecovita/shared';

const db = vi.hoisted(() => ({
  per: { id: 7, quincena: '2026-12-01', estado: 'aprobada', aprobo: 2, aprobada: '2026-12-15' } as Record<
    string,
    unknown
  > | null,
  recs: [] as Record<string, unknown>[],
  quedan: 0,
  ej: [] as string[],
}));
const otros = vi.hoisted(() => ({
  mover: vi.fn(async () => undefined),
  registrarLog: vi.fn(async () => undefined),
  nuevoAsiento: vi.fn(async () => 500),
  origenDe: vi.fn(async () => ({ tipo: 'banco', id: 3, nombre: 'Banco Ficticio', saldo: 1e6, cta: 44 })),
}));
vi.mock('@/lib/pg', () => ({
  tx: async (fn: (c: unknown) => unknown) => fn({}),
  uno: vi.fn(async (q: string) =>
    q.includes('nomina.periodos')
      ? db.per
      : q.includes('impuesto_transferencias')
        ? { v: 0.2 }
        : q.includes('count(*)')
          ? { n: db.quedan }
          : { id: 1, codigo: 'CB' },
  ),
  sel: vi.fn(async () => db.recs),
  ej: vi.fn(async (q: string) => {
    db.ej.push(q);
    return 1;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(
      public status: number,
      m: string,
      public codigo?: string,
    ) {
      super(m);
    }
  },
}));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async () => 9) }));
vi.mock('../src/modulos/agenda/contab', () => ({
  nuevoAsiento: otros.nuevoAsiento,
  periodoDe: async () => ({ id: 1, nombre: 'Dic', cerrado: false }),
  siguienteNumero: async () => 'CB-1',
}));
vi.mock('../src/modulos/tesoreria/gastoContab', () => ({ mover: otros.mover }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: otros.registrarLog }));
vi.mock('../src/modulos/nomina/prestamos-dinero', () => ({ origenDe: otros.origenDe }));
vi.mock('../src/modulos/nomina/comun', async () => {
  const { validar } =
    await vi.importActual<typeof import('../src/modulos/nomina/comun')>('../src/modulos/nomina/comun');
  return { validar, hoyRD: () => '2026-12-20', exigir: () => undefined };
});
import { montosPago, pagarRecibos } from '../src/modulos/nomina/quincenas-pago';

const q = (uid: number) => ({ uid, claims: {} as never });
const P = { ip: '127.0.0.1', ua: 'prueba' };
const pedido = {
  periodo: 7,
  ids: [11, 12],
  origen: 'banco:3',
  forma: 'transferencia',
  referencia: '',
  fecha: '2026-12-16',
};

beforeEach(() => {
  db.per = { id: 7, quincena: '2026-12-01', estado: 'aprobada', aprobo: 2, aprobada: '2026-12-15' };
  db.recs = [
    { id: 11, neto: 10000, pagado: null, dueno: 30, nombre: 'Ana Prueba' },
    { id: 12, neto: 5000, pagado: null, dueno: null, nombre: 'Luis Prueba' },
  ];
  db.quedan = 0;
  db.ej = [];
  vi.clearAllMocks();
});

describe('pago de la nómina', () => {
  it('el efectivo no paga impuesto; la transferencia y el cheque sí', () => {
    expect(montosPago([10000, 5000], 'efectivo', 0.2)).toEqual({ total: 15000, impuesto: 0 });
    expect(montosPago([10000, 5000], 'transferencia', 0.2)).toEqual({ total: 15000, impuesto: 30 });
  });

  it('el esquema une la forma con el origen y pide el número del cheque', () => {
    expect(pagarRecibosSchema.safeParse({ ...pedido, forma: 'efectivo' }).success).toBe(false);
    expect(pagarRecibosSchema.safeParse({ ...pedido, origen: 'caja:1' }).success).toBe(false);
    expect(pagarRecibosSchema.safeParse({ ...pedido, forma: 'cheque' }).success).toBe(false);
    expect(pagarRecibosSchema.safeParse({ ...pedido, forma: 'cheque', referencia: '000123' }).success).toBe(true);
  });

  it('quien aprobó la quincena no la paga (D8)', async () => {
    await expect(pagarRecibos(q(2), pedido, P)).rejects.toMatchObject({ status: 403 });
    expect(otros.mover).not.toHaveBeenCalled();
  });

  it('nadie paga su propio recibo (D8)', async () => {
    await expect(pagarRecibos(q(30), pedido, P)).rejects.toMatchObject({ status: 403 });
  });

  it('no paga dos veces el mismo recibo', async () => {
    db.recs[0] = { ...db.recs[0], pagado: '2026-12-15' };
    await expect(pagarRecibos(q(5), pedido, P)).rejects.toMatchObject({ status: 409 });
  });

  it('solo se paga una quincena aprobada', async () => {
    db.per = { ...db.per, estado: 'calculada' };
    await expect(pagarRecibos(q(5), pedido, P)).rejects.toMatchObject({ status: 409 });
  });

  it('asienta, mueve el banco con el impuesto aparte y deja la quincena pagada con el último', async () => {
    const r = await pagarRecibos(q(5), pedido, P);
    const [, , lineas] = otros.nuevoAsiento.mock.calls[0] as unknown as [
      unknown,
      unknown,
      { debe: number; haber: number }[],
    ];
    expect(lineas.reduce((s, l) => s + l.debe, 0)).toBeCloseTo(15030);
    expect(lineas.reduce((s, l) => s + l.haber, 0)).toBeCloseTo(15030);
    expect(otros.mover.mock.calls.map((c) => (c as unknown[])[3])).toEqual([-15000, -30]);
    expect(db.ej.some((x) => x.includes("estado = 'pagada'"))).toBe(true);
    expect(r.mensaje).toMatch(/quedó pagada/);
  });

  it('con recibos pendientes la quincena sigue aprobada', async () => {
    db.quedan = 3;
    await pagarRecibos(q(5), { ...pedido, forma: 'efectivo', origen: 'caja:1' }, P);
    expect(otros.mover).toHaveBeenCalledTimes(1);
    expect(db.ej.some((x) => x.includes("estado = 'pagada'"))).toBe(false);
  });
});
