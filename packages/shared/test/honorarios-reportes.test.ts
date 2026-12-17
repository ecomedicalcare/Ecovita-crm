import { describe, expect, it } from 'vitest';
import { pctHonorario, reporteHonSchema, totalesRepHon } from '../src/honorarios-reportes';

// hon-4c (P10): totales y filtro de los reportes de honorarios, con datos ficticios
describe('reportes de honorarios', () => {
  it('saca el % de honorario sobre lo cobrado, y nada sin cobrado', () => {
    expect(pctHonorario(250, 1000)).toBe(25);
    expect(pctHonorario(1, 3)).toBe(33.33);
    expect(pctHonorario(100, 0)).toBeNull();
  });
  it('suma los totales por médico y por estudio', () => {
    const t = totalesRepHon(
      [{ medico_id: 1, medico: 'A', liquidaciones: 2, bruto: 1000, retencion: 100, neto: 900, pagado: 500, saldo: 400 },
        { medico_id: 2, medico: 'B', liquidaciones: 1, bruto: 500.5, retencion: 0, neto: 500.5, pagado: 500.5, saldo: 0 }],
      [{ servicio: 'Sono', veces: 3, cobrado: 3000, honorario: 900, pct: 30 }, { servicio: 'Eco', veces: 1, cobrado: 1000, honorario: 600.5, pct: 60.05 }]);
    expect(t).toMatchObject({ liquidaciones: 3, bruto: 1500.5, retencion: 100, neto: 1400.5, pagado: 1000.5, saldo: 400, veces: 4, cobrado: 4000, honorario: 1500.5 });
    expect(t.pct).toBe(37.51);
  });
  it('pide un rango de meses válido y de hasta 24 meses', () => {
    expect(reporteHonSchema.safeParse({ desde: '2026-01', hasta: '2026-12' }).success).toBe(true);
    expect(reporteHonSchema.safeParse({ desde: '2026-12', hasta: '2026-01' }).success).toBe(false);
    expect(reporteHonSchema.safeParse({ desde: '2024-12', hasta: '2026-12' }).success).toBe(false);
    expect(reporteHonSchema.safeParse({ desde: '2025-01', hasta: '2026-12' }).success).toBe(true);
    expect(reporteHonSchema.safeParse({ desde: '2026-1', hasta: '2026-12' }).success).toBe(false);
  });
});
