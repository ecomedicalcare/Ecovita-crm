/** hon-3b · comprobante, compra y pago de una liquidación: reglas puras y permisos. Datos ficticios. */
import { describe, expect, it, vi } from 'vitest';
import { errorNcfMedico, motivoNoPagarLiq, retencionNueva } from '@ecovita/shared';

const db = vi.hoisted(() => ({ liq: null as Record<string, unknown> | null }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => db.liq), ej: vi.fn(async () => 1), sel: vi.fn(async () => []), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => ''), cfgNum: vi.fn(async () => 0) }));
vi.mock('../src/modulos/fiscal/ecf/anecf', () => ({ ANECF_INSERT: { cols: '', vals: '' } }));
vi.mock('../src/modulos/fiscal/ncf', () => ({ tomarNcf: vi.fn(async () => null) }));
vi.mock('../src/modulos/compras/facturas', () => ({ numeroCompraNuevo: vi.fn(async () => 'CP-00001') }));
vi.mock('../src/modulos/compras/contab', () => ({ asentarFactura: vi.fn(async () => ({})), desasentarFactura: vi.fn() }));
vi.mock('../src/modulos/compras/pagos', () => ({ registrarPagoCompra: vi.fn() }));
vi.mock('../src/modulos/agenda/contab', () => ({ periodoDe: vi.fn(async () => ({ cerrado: false })) }));
vi.mock('../src/modulos/honorarios/partes', () => ({ partesCobradas: vi.fn(async () => []) }));
vi.mock('../src/modulos/honorarios/produccion', () => ({ reglasYAcuerdos: vi.fn() }));
vi.mock('../src/modulos/tesoreria/comun', () => ({ dinero: (n: number) => `RD$ ${n}` }));

const { vencePorDia } = await import('../src/modulos/honorarios/liq-compra');
const { pagarLiquidacion } = await import('../src/modulos/honorarios/liq-pagar');
const quien = (permisos: string[]) => ({ uid: 5, claims: { rol: 'admin', permisos } }) as never;
const compra = (o: object = {}) => ({ id: 40, numero: 'CP-00040', estado: 'pendiente', a_pagar: 8500, pagado: 0, saldo: 8500, asiento: 'GA-1', ...o });

describe('hon-3b: comprobante del médico (L9)', () => {
  it('acepta B01 y E31, y rechaza otras series o formatos', () => {
    expect(errorNcfMedico('B0100000123')).toBeNull();
    expect(errorNcfMedico(' e310000000123 ')).toBeNull();
    expect(errorNcfMedico('B0200000123')).toMatch(/B01/);
    expect(errorNcfMedico('B01123')).toMatch(/no es válido/);
    expect(errorNcfMedico('')).toMatch(/Escriba/);
  });
});

describe('hon-3b: pago (L8, L10)', () => {
  it('solo se paga una aprobada con saldo y con el permiso', () => {
    expect(motivoNoPagarLiq({ estado: 'aprobada', compra: compra() }, true)).toBeNull();
    expect(motivoNoPagarLiq({ estado: 'aprobada', compra: compra() }, false)).toMatch(/Pagar nómina/);
    expect(motivoNoPagarLiq({ estado: 'calculada', compra: null }, true)).toMatch(/después de aprobarla/);
    expect(motivoNoPagarLiq({ estado: 'pagada', compra: compra({ saldo: 0 }) }, true)).toMatch(/Ya está pagada/);
    expect(motivoNoPagarLiq({ estado: 'aprobada', compra: compra({ estado: 'anulada' }) }, true)).toMatch(/No tiene compra/);
  });
  it('la retención nueva se calcula sobre el bruto; a la sociedad no se le retiene', () => {
    expect(retencionNueva(10000, 'fisica', 10)).toEqual({ retencion_pct: 10, retencion: 1000, neto: 9000 });
    expect(retencionNueva(10000, 'sociedad', 10)).toEqual({ retencion_pct: 0, retencion: 0, neto: 10000 });
    expect(retencionNueva(3333.33, 'fisica', 15)).toEqual({ retencion_pct: 15, retencion: 500, neto: 2833.33 });
  });
  it('pagar pide «Pagar nómina»', async () => {
    await expect(pagarLiquidacion(quien(['puede_aprobar_nomina']), { id: 1, monto: 10, fecha: '2026-12-01', origen: 'banco:1' }, {} as never))
      .rejects.toMatchObject({ status: 403 });
  });
});

describe('hon-3b: día de pago sugerido (L11)', () => {
  it('es el próximo con ese número, sin pasarse del fin de mes', () => {
    expect(vencePorDia('2026-12-10', 15)).toBe('2026-12-15');
    expect(vencePorDia('2026-12-20', 15)).toBe('2027-01-15');
    expect(vencePorDia('2027-02-01', 31)).toBe('2027-02-28');
    expect(vencePorDia('2026-12-10', 0)).toBeNull();
  });
});
