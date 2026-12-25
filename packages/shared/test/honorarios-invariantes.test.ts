/**
 * hon-4c2 · invariantes de dinero de las liquidaciones de honorarios (L4, L7, L8, L10 de docs/propuesta-hon3.md): se
 * recorren muchos brutos y tasas. neto + retención = bruto, la retención del pago (retencionNueva) es la misma que la de la
 * liquidación (totalesLiqHonorario), a la sociedad no se le retiene y el mínimo solo completa lo del mes. Datos ficticios.
 */
import { describe, expect, it } from 'vitest';
import { finDeMes, mesAnterior, montoHonorario, motivoNoAprobarLiq, retencionNueva, totalesLiqHonorario } from '../src';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const BRUTOS = [0.01, 0.05, 1, 33.33, 99.99, 1234.565, 10000, 10000.05, 15333.33, 87654.321, 250000.995, 1_000_000];
const TASAS = [10, 15];

describe('hon-4c2: retención y neto de la liquidación', () => {
  for (const tasa of TASAS) {
    it.each(BRUTOS)(`persona física al ${tasa} %: bruto %d → neto + retención = bruto, a centavos`, (produccion) => {
      const t = totalesLiqHonorario({ produccion, ajustes_previos: 0, minimo: null, manuales: 0, persona: 'fisica', tasa });
      expect(r2(t.neto + t.retencion)).toBe(t.bruto);
      expect(t.retencion).toBe(r2((t.bruto * tasa) / 100));
      expect(Math.abs(t.retencion * 100 - Math.round(t.retencion * 100))).toBeLessThan(1e-6);
    });
    it.each(BRUTOS)(`al ${tasa} %: la retención del pago es la misma que la de la liquidación (bruto %d)`, (produccion) => {
      const t = totalesLiqHonorario({ produccion, ajustes_previos: 0, minimo: null, manuales: 0, persona: 'fisica', tasa });
      const p = retencionNueva(t.bruto, 'fisica', tasa);
      expect(p.retencion).toBe(t.retencion);
      expect(p.neto).toBe(t.neto);
    });
  }

  it('a la sociedad no se le retiene nada, ni en la liquidación ni en el pago', () => {
    for (const b of BRUTOS) {
      const t = totalesLiqHonorario({ produccion: b, ajustes_previos: 0, minimo: null, manuales: 0, persona: 'sociedad', tasa: 15 });
      expect(t).toMatchObject({ retencion_pct: 0, retencion: 0, neto: t.bruto });
      expect(retencionNueva(b, 'sociedad', 15)).toMatchObject({ retencion: 0, neto: r2(b) });
    }
  });

  it('bruto cero o negativo (ajustes que se comen el mes): no se retiene y el neto es el bruto', () => {
    for (const ajustes_previos of [-10000, -15000.5]) {
      const t = totalesLiqHonorario({ produccion: 10000, ajustes_previos, minimo: null, manuales: 0, persona: 'fisica', tasa: 15 });
      expect(t.retencion).toBe(0);
      expect(t.neto).toBe(t.bruto);
    }
    expect(retencionNueva(-50, 'fisica', 15)).toMatchObject({ retencion: 0, neto: -50 });
  });

  it('el mínimo completa solo lo del mes: los ajustes de meses anteriores y los manuales van aparte', () => {
    const t = totalesLiqHonorario({ produccion: 30000, ajustes_previos: -2000, minimo: 50000, manuales: 500, persona: 'fisica', tasa: 15 });
    expect(t.complemento).toBe(20000);
    expect(t.bruto).toBe(48500);
    // Producción negativa (devoluciones): el complemento llega al mínimo desde 0, no desde el negativo
    const n = totalesLiqHonorario({ produccion: -1000, ajustes_previos: 0, minimo: 50000, manuales: 0, persona: 'fisica', tasa: 15 });
    expect(n.complemento).toBe(50000);
    // Si la producción pasa el mínimo, no hay complemento
    expect(totalesLiqHonorario({ produccion: 60000, ajustes_previos: 0, minimo: 50000, manuales: 0, persona: 'fisica', tasa: 15 }).complemento).toBe(0);
  });

  it('un bruto de cero no se aprueba (nada que pagar) aunque lo apruebe otra persona', () => {
    const t = totalesLiqHonorario({ produccion: 0, ajustes_previos: 0, minimo: null, manuales: 0, persona: 'fisica', tasa: 15 });
    expect(motivoNoAprobarLiq({ estado: 'calculada', calculada_por: 1, objeciones: 0, bruto: t.bruto }, 2, true)).toContain('no es positivo');
  });

  it('separación de funciones va antes que las objeciones: quien la calculó no la aprueba aunque esté limpia', () => {
    expect(motivoNoAprobarLiq({ estado: 'calculada', calculada_por: 7, objeciones: 0, bruto: 5000 }, 7, true)).toContain('otra persona');
    for (const estado of ['aprobada', 'pagada', 'anulada'] as const)
      expect(motivoNoAprobarLiq({ estado, calculada_por: 1, objeciones: 0, bruto: 5000 }, 2, true)).toBe('Ya no está calculada.');
  });
});

describe('hon-4c2: monto por regla', () => {
  it('porcentaje de cero o de un cobro cero no paga; nunca sale negativo con cantidad 0', () => {
    const regla = { modelo: 'porcentaje', porcentaje: 50, fijo: null } as never;
    expect(montoHonorario(regla, 0, 1)).toBe(0);
    expect(montoHonorario({ modelo: 'fijo', porcentaje: null, fijo: 300 } as never, 1000, 0)).toBe(0);
  });
});

describe('hon-4c2: meses de la liquidación', () => {
  it.each([['2026-01-31', '2025-12'], ['2026-03-01', '2026-02'], ['2026-12-31', '2026-11']])('mesAnterior(%s) = %s', (h, m) => expect(mesAnterior(h)).toBe(m));
  it.each([['2026-02', '2026-02-28'], ['2028-02', '2028-02-29'], ['2100-02', '2100-02-28'], ['2026-12', '2026-12-31'], ['2026-04', '2026-04-30']])(
    'finDeMes(%s) = %s', (m, f) => expect(finDeMes(m)).toBe(f));
});
