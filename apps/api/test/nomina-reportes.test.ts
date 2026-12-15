/** nom-9 · reportes de Nómina: permisos de D5, rango de meses y solo corridas aprobadas (D2). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ sql: [] as string[], params: [] as Record<string, unknown>[], permisos: [] as string[] }));
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async (q: string, p: Record<string, unknown>) => { db.sql.push(q); db.params.push(p); return []; }) }));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(public status: number, m: string, public codigo?: string) { super(m); }
  },
}));
vi.mock('../src/modulos/nomina/comun', () => ({
  hoyRD: () => '2026-12-15', puede: (_q: unknown, x: string) => db.permisos.includes(x),
  veDetalle: () => db.permisos.includes('puede_calcular_nomina') || db.permisos.includes('puede_aprobar_nomina'),
  validar: (s: { parse: (i: unknown) => unknown }, i: unknown) => s.parse(i),
}));
vi.mock('../src/modulos/nomina/ausencias-datos', () => ({ paramsVac: vi.fn(async () => ({ dias1: 14, dias5: 18, pago5: 18, escala: [6, 7, 8, 9, 10, 11, 12], subsidio: {} })) }));
vi.mock('../src/modulos/nomina/especiales-datos', () => ({ salarios: vi.fn(async () => []), params: vi.fn(async () => ({ v: () => null, minimo: null })) }));

const { verReporte } = await import('../src/modulos/nomina/reportes');
const q = {} as never;
const s = (x: Record<string, string>) => new URLSearchParams(x);

describe('nom-9: reportes de Nómina', () => {
  beforeEach(() => { db.sql = []; db.params = []; db.permisos = []; });
  it('D5: quien solo ve Nómina no agrupa por empleado ni por médico', async () => {
    await expect(verReporte(q, s({ tipo: 'costo', por: 'empleado' }))).rejects.toMatchObject({ status: 403 });
    await expect(verReporte(q, s({ tipo: 'costo', por: 'medico' }))).rejects.toMatchObject({ status: 403 });
    await expect(verReporte(q, s({ tipo: 'costo', por: 'departamento' }))).resolves.toMatchObject({ tipo: 'costo', detalle: false });
  });
  it('D5: vacaciones y vencimientos son por persona; las provisiones llegan sin nombres', async () => {
    await expect(verReporte(q, s({ tipo: 'vacaciones' }))).rejects.toMatchObject({ status: 403 });
    await expect(verReporte(q, s({ tipo: 'vencimientos' }))).rejects.toMatchObject({ status: 403 });
    const r = await verReporte(q, s({ tipo: 'provisiones' }));
    expect(r.tipo === 'provisiones' && r.provisiones.filas).toEqual([]);
  });
  it('quien aprueba ve el detalle', async () => {
    db.permisos = ['puede_aprobar_nomina'];
    await expect(verReporte(q, s({ tipo: 'costo', por: 'empleado' }))).resolves.toMatchObject({ detalle: true });
    await expect(verReporte(q, s({ tipo: 'vencimientos' }))).resolves.toMatchObject({ tipo: 'vencimientos' });
  });
  it('D2: solo corridas aprobadas, del primer día del mes inicial al último del final', async () => {
    await verReporte(q, s({ tipo: 'costo', desde: '2026-02', hasta: '2026-02' }));
    expect(db.sql[0]).toContain("p.estado <> 'calculada'");
    expect(db.params[0]).toEqual({ d: '2026-02-01', h: '2026-02-28' });
  });
  it('rango no válido', async () => {
    await expect(verReporte(q, s({ desde: '2026-06', hasta: '2026-01' }))).rejects.toBeTruthy();
  });
});
