/** nom-4 (D1) · asentarQuincena: sin las cuentas no aprueba; con ellas crea un asiento cuadrado al cierre de la quincena. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calcularRecibo, type ParametrosCalculo } from '@ecovita/shared';

const cfg = vi.hoisted(() => ({ cfgNum: vi.fn() }));
const contab = vi.hoisted(() => ({
  nuevoAsiento: vi.fn(async () => 900),
  periodoDe: vi.fn(async () => ({ id: 3, nombre: 'Dic 2026', cerrado: false })),
  siguienteNumero: vi.fn(async () => 'DG-00001'),
  revertirAsiento: vi.fn(async () => null),
}));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => ({ id: 1, codigo: 'DG' })) }));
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
vi.mock('../src/modulos/acceso/config', () => cfg);
vi.mock('../src/modulos/agenda/contab', () => contab);
import { asentarQuincena } from '../src/modulos/nomina/quincenas-asiento';

const P: ParametrosCalculo = {
  afpEmpleado: 2.87,
  sfsEmpleado: 3.04,
  afpEmpleador: 7.1,
  sfsEmpleador: 7.09,
  srl: 1.1,
  infotep: 1,
  topeAfp: 464460,
  topeSfs: 232230,
  topeSrl: 92892,
  costoDependiente: null,
  divisorDiario: 23.83,
  escala: [],
  minimo: null,
};
const recibo = calcularRecibo({
  quincena: '2026-12-16',
  salarioMensual: 30000,
  ingreso: '2020-01-01',
  salida: null,
  dependientes: 0,
  novedades: [],
  cuotas: [],
  primera: null,
  p: P,
});

describe('nom-4: asiento al aprobar', () => {
  beforeEach(() => {
    cfg.cfgNum.mockReset();
    contab.nuevoAsiento.mockClear();
  });
  it('sin una cuenta configurada, no aprueba y dice cuál falta', async () => {
    cfg.cfgNum.mockImplementation(async (k: string) =>
      k === 'nom_cuenta_isr_id' || k === 'nom_cuenta_tss_id' ? 0 : 5,
    );
    await expect(asentarQuincena({} as never, { id: 1, tipo: 'quincena', quincena: '2026-12-16', anio: null }, [recibo], 7)).rejects.toThrow(/TSS por pagar/);
    expect(contab.nuevoAsiento).not.toHaveBeenCalled();
  });
  it('con las cuentas, un asiento cuadrado con fecha del cierre y referencia de la quincena', async () => {
    cfg.cfgNum.mockImplementation(async () => 5);
    expect(await asentarQuincena({} as never, { id: 1, tipo: 'quincena', quincena: '2026-12-16', anio: null }, [recibo], 7)).toBe(900);
    const [, a, lineas] = contab.nuevoAsiento.mock.calls[0] as unknown as [
      unknown,
      { fecha: string; ref: string; monto: number },
      { debe: number; haber: number }[],
    ];
    expect(a.fecha).toBe('2026-12-31');
    expect(a.ref).toBe('nomina:2026-12-16');
    const d = lineas.reduce((s, l) => s + l.debe, 0),
      h = lineas.reduce((s, l) => s + l.haber, 0);
    expect(Math.round(d * 100)).toBe(Math.round(h * 100));
    expect(a.monto).toBe(Math.round(d * 100) / 100);
  });
});
