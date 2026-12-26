/** El ITBIS por pagar resta las notas de crédito de hasta 30 días (art. 338 del Código Tributario; Reglamento 293-11, arts. 8 y 28). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ sql: '', fila: {} as Record<string, unknown> }));
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async (q: string) => { m.sql = q; return [m.fila]; }), uno: vi.fn(async () => null), ej: vi.fn(), tx: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async () => 0) }));
const { itbis } = await import('../src/modulos/contabilidad/reportes2');
const q = { uid: 1, claims: { rol: 'superadmin', permisos: [] } } as never;
beforeEach(() => { m.fila = { mes: '2026-12', facturado: 0, ventas: 0, adelantado: 0, compras: 0, sin_ncf: 0, retenido: 0 }; });

describe('reporte de ITBIS', () => {
  it('cuenta facturas y notas de crédito a tiempo, en pesos, con las notas en negativo', async () => {
    await itbis(q, new URLSearchParams({ desde: '2026-12-01', hasta: '2026-12-31' }));
    const v = m.sql.slice(m.sql.indexOf('WITH v'), m.sql.indexOf('c AS'));
    expect(v).toContain("d.tipo = 'nota_credito' THEN -1");
    expect(v).toContain("d.tipo = 'nota_credito' AND d.fecha - o.fecha <= 30");
    expect(v).toContain('tasa_cambio');
  });
  it('un mes en que las notas pasan a las facturas no da un pago negativo', async () => {
    Object.assign(m.fila, { facturado: -180, adelantado: 50, retenido: 10 });
    expect((await itbis(q, new URLSearchParams({ desde: '2026-12-01', hasta: '2026-12-31' }))).total).toMatchObject({ facturado: -180, a_pagar: 10 });
  });
});
