/** eco-2 · El dinero que dice Eco: que use la cuenta de cada pantalla, no invente cifras y respete el permiso. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ tot: [] as Record<string, number>[], pedidos: [] as string[][], filas: [] as unknown[], una: null as unknown, cuentas: null as unknown, res: null as unknown, itbis: null as unknown, modo: 'electronico', amb: 'produccion', avisos: [] as unknown[], por: [] as unknown[], sql: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => m.una), sel: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); return q.includes('GROUP BY') ? m.filas : m.por; }) }));
vi.mock('../src/modulos/agenda/comun', async () => ({ hoyRd: () => '2026-12-25', sumarDias: (f: string, n: number) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10) }));
vi.mock('../src/modulos/agenda/dinero', () => ({ CTE_DINERO: 'mv AS (SELECT 1)' }));
vi.mock('../src/modulos/reportes/comercial', () => ({ totales: async (d: string, h: string) => { m.pedidos.push([d, h]); return m.tot[m.pedidos.length - 1]; } }));
vi.mock('../src/modulos/contabilidad/reportes', () => ({ res: async () => m.res }));
vi.mock('../src/modulos/contabilidad/reportes2', () => ({ itbis: async () => ({ total: m.itbis }) }));
vi.mock('../src/modulos/fiscal/avisosNcf', () => ({ avisosNcf: async () => m.avisos }));
vi.mock('../src/modulos/fiscal/ecf/estado', () => ({ ajustesEcf: async () => ({ modo: m.modo, ambiente: m.amb }) }));
vi.mock('../src/modulos/tesoreria/comun', () => ({ dinero: (n: number) => `RD$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` }));
vi.mock('../src/modulos/tesoreria/antiguedad', () => ({ cuentasPorCobrar: async () => m.cuentas, cuentasPorPagar: async () => m.cuentas }));
vi.mock('../src/modulos/tesoreria/pulso', () => ({ base: async () => ({ efectivo: -100, bancos: 5000, cajas_n: 1, bancos_n: 2 }) }));
vi.mock('../src/modulos/ventas/desdeCita', () => ({ metodoDe: () => 'transferencia' }));
vi.mock('../src/modulos/reportes/rango', () => ({ rangoRep: (r: string, d: string, h: string) => ({ rango: r, desde: d, hasta_calc: h, prev_desde: '2026-11-01', prev_hasta: '2026-11-25' }) }));

const f = await import('../src/modulos/eco/datos-finanzas');
const q = (permisos: string[] = [], rol = 'superadmin') => ({ uid: 7, claims: { rol, permisos } }) as never;
const NOV = { desde: '2026-11-01', hasta: '2026-11-30', dicho: 'el mes pasado' }, ENERO = { desde: '2027-01-01', hasta: '2027-01-31', dicho: 'el mes que viene' };
const T = (o: Record<string, number>) => ({ facturas: 0, neto: 0, total: 0, itbis: 0, notas: 0, saldo: 0, ...o });
beforeEach(() => { Object.assign(m, { pedidos: [], filas: [], por: [], una: null, avisos: [], modo: 'electronico', amb: 'produccion', sql: [] }); });

describe('ventas', () => {
  it('lo facturado, sin pasarse de hoy, contra el período anterior', async () => {
    m.tot = [T({ facturas: 3, neto: 1200, total: 1200, notas: 300 }), T({ facturas: 2, total: 1000 })];
    const t = await f.facturado(q(), null);
    expect(m.pedidos[0]).toEqual(['2026-12-01', '2026-12-25']);
    expect(t).toContain('**RD$1,200.00** facturados en 3 facturas'); expect(t).toContain('RD$300.00 en notas de crédito'); expect(t).toContain('20 % arriba');
  });
  it('lo de otros meses pide «Ver reportes», y lo que no ha llegado se dice', async () => {
    expect(await f.facturado(q(['puede_ver_facturas'], 'usuario'), NOV)).toContain('Ver reportes');
    expect(await f.cobrado(q(['puede_ver_facturas'], 'usuario'), NOV)).toContain('Ver reportes');
    expect(await f.facturado(q(), ENERO)).toContain('todavía no ha llegado');
    expect(m.pedidos).toEqual([]);
  });
  it('lo cobrado por método, con las anulaciones restadas', async () => {
    m.filas = [{ metodo: 'efectivo', tp: null, monto: 500, cobros: 2 }, { metodo: null, tp: 'x', monto: 250, cobros: 1 }, { metodo: 'tarjeta', tp: null, monto: 0, cobros: 1 }];
    const t = await f.cobrado(q(), null);
    expect(t).toContain('**RD$750.00** cobrados en 4 cobros'); expect(t).toContain('Transferencia RD$250.00'); expect(t).not.toContain('Tarjeta');
    m.filas = [];
    expect(await f.cobrado(q(), null)).toBe('No hay cobros registrados este mes.');
  });
});

describe('tesorería y contabilidad', () => {
  const tramos = { por_vencer: 400, d0_30: 0, d31_60: 0, d61_90: 0, d90: 600 };
  it('por cobrar y por pagar', async () => {
    m.cuentas = { total: 1000, tramos, proveedores: [{ proveedor: 'Ana Ficticia', n: 2, total: 1000 }] };
    expect(await f.porCobrar(q())).toBe('Te deben **RD$1,000.00** en 2 facturas. De eso, RD$600.00 ya cumplió su fecha de pago. Con más de 90 días hay RD$600.00.\nQuién debe: Ana Ficticia (RD$1,000.00).');
    m.cuentas = { total: 0, tramos, proveedores: [] };
    expect(await f.porPagar(q())).toContain('No debes nada');
  });
  it('el saldo negativo se dice', async () => expect(await f.disponible()).toContain('RD$4,900.00** disponibles: RD$5,000.00 en 2 bancos y −RD$100.00 en 1 caja. Ojo'));
  it('la pérdida no se llama ganancia, y sin asientos no hay cifra', async () => {
    m.res = { ingresos: 100, costos: 0, gastos: 300, utilidad_neta: -200, margen: -200 };
    expect(await f.ganancia(q(), null)).toContain('hay una pérdida de **RD$200.00**');
    m.res = { ingresos: 0, costos: 0, gastos: 0, utilidad_neta: 0, margen: null };
    expect(await f.ganancia(q(), null)).toContain('todavía no puedo decirte la ganancia');
  });
  it('el ITBIS avisa que es una guía', async () => { m.itbis = { facturado: 180, adelantado: 80, retenido: 0, a_pagar: 100, sin_ncf: 20 }; const t = await f.itbisDe(q(), null); expect(t).toContain('va en **RD$100.00**'); expect(t).toContain('no la declaración'); expect(t).toContain('no se puede descontar'); });
});

describe('comprobantes y e-CF', () => {
  it('las secuencias que hay que atender van primero', async () => {
    m.filas = [{ serie: 'B02', nombre: 'Consumo', quedan: 1200 }]; m.avisos = [{ serie: 'B01', estado: 'por_agotarse', disponibles: 5, vence: null }];
    expect(await f.comprobantes()).toBe('Atiende esto: a **B01** le quedan 5 números.\nNúmeros que quedan:\n**B02** Consumo: 1,200');
  });
  it('cuenta por estado en el ambiente en uso y nombra las rechazadas', async () => {
    m.filas = [{ estado: 'aceptado', n: 4 }, { estado: 'rechazado', n: 1 }]; m.por = [{ encf: 'E320000000009', estado: 'rechazado' }];
    const t = await f.estadoEcf(q(), null);
    expect(t).toContain('**5 facturas electrónicas** (4 aceptadas, 1 rechazada)'); expect(t).toContain('Por corregir: E320000000009');
    expect(m.sql.every((x) => (x.p.amb ?? x.p.ambiente) === 'produccion')).toBe(true);
  });
  it('dice si está en papel o en pruebas', async () => {
    m.modo = 'papel'; expect(await f.estadoEcf(q(), null)).toContain('NCF de papel');
    Object.assign(m, { modo: 'electronico', amb: 'pruebas' }); expect(await f.estadoEcf(q(), null)).toContain('sin validez fiscal'.replace('sin', 'no tienen'));
  });
});
