/** Módulo 13: formatos puros de Reportes (piezas.tsx) y de Mi perfil (formato.ts). */
import { describe, expect, it, vi } from 'vitest';
import type { KpiRep } from '@ecovita/shared';

// piezas.tsx trae componentes con el alias «@/» (que vitest no resuelve): se simulan; `nf` es el real del kit.
vi.mock('@/components/ecognia/Bloques', () => ({}));
vi.mock('@/components/ecognia/Chips', () => ({}));
vi.mock('@/components/ecognia/Insignias', () => ({}));
vi.mock('@/kit', async () => ({ nf: (await import('../src/kit/formato')).nf }));
vi.mock('@/kit/graficas', () => ({}));
vi.mock('@/lib/utils', () => ({ cn: () => '' }));

const { corto, etqFecha, rd, valorKpi } = await import('../src/modulos/reportes/piezas');
const { fecha, fechaHora } = await import('../src/modulos/perfil/formato');

const kpi = (v: number, fmt: KpiRep['fmt']): KpiRep => ({ v, prev: null, delta: null, serie: null, fmt, inv: false });
/** Quita los espacios duros que pone Intl para comparar sin depender de la versión de ICU. */
const plano = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('Reportes · corto (cifras de ejes y burbujas)', () => {
  it('menos de mil: entero redondeado', () => {
    expect(corto(0)).toBe('0');
    expect(corto(999)).toBe('999');
    expect(corto(12.6)).toBe('13');
  });
  it('miles: «N mil» redondeado', () => {
    expect(corto(1000)).toBe('1 mil');
    expect(corto(1499)).toBe('1 mil');
    expect(corto(1500)).toBe('2 mil');
    expect(corto(250_000)).toBe('250 mil');
  });
  it('millones: un decimal y «M»', () => {
    expect(corto(1_000_000)).toBe('1.0 M');
    expect(corto(2_345_678)).toBe('2.3 M');
  });
  it('negativos usan el valor absoluto para elegir la escala', () => {
    expect(corto(-1600)).toBe('-2 mil');
    expect(corto(-2_500_000)).toBe('-2.5 M');
    expect(corto(-12)).toBe('-12');
  });
});

describe('Reportes · rd y valorKpi', () => {
  it('rd: dinero con dos decimales y separador de miles', () => {
    expect(rd(0)).toBe('RD$ 0.00');
    expect(rd(1234.5)).toBe('RD$ 1,234.50');
    expect(rd(-50)).toBe('RD$ -50.00');
  });
  it('valorKpi según su formato', () => {
    expect(valorKpi(kpi(1234.5, 'money'))).toBe('RD$ 1,234.50');
    expect(valorKpi(kpi(87.25, 'pct'))).toBe('87.3 %');
    expect(valorKpi(kpi(0, 'pct'))).toBe('0.0 %');
    expect(valorKpi(kpi(1500, 'num'))).toBe('1,500');
    expect(valorKpi(kpi(2.345, 'num'))).toBe('2.35');
  });
});

describe('Reportes · etqFecha (etiqueta del eje según la agrupación)', () => {
  it('por mes: «mes AA»', () => {
    expect(etqFecha('2026-01-01', 'mes')).toBe('ene 26');
    expect(etqFecha('2026-12', 'mes')).toBe('dic 26');
    expect(etqFecha('2027-02-01', 'mes')).toBe('feb 27');
  });
  it('por día y por semana: «D mes» sin cero a la izquierda', () => {
    expect(etqFecha('2026-03-05', 'dia')).toBe('5 mar');
    expect(etqFecha('2026-12-31', 'dia')).toBe('31 dic');
    expect(etqFecha('2026-02-28', 'semana')).toBe('28 feb');
    expect(etqFecha('2028-02-29', 'dia')).toBe('29 feb');
  });
});

describe('Mi perfil · fecha y fechaHora (hora de Santo Domingo)', () => {
  it('sin fecha: guion y «Nunca»', () => {
    expect(fecha(null)).toBe('—');
    expect(fecha('')).toBe('—');
    expect(fechaHora(null)).toBe('Nunca');
  });
  it('fecha en dd/mm/aaaa', () => {
    expect(fecha('2026-07-15T12:00:00Z')).toBe('15/07/2026');
  });
  it('la medianoche UTC todavía es el día anterior en Santo Domingo (UTC−4)', () => {
    expect(fecha('2026-01-01T02:30:00Z')).toBe('31/12/2025');
    expect(fecha('2026-03-01T03:59:00Z')).toBe('28/02/2026');
    expect(fecha('2026-03-01T04:00:00Z')).toBe('01/03/2026');
  });
  it('fechaHora con hora de 12 horas en Santo Domingo', () => {
    const t = plano(fechaHora('2026-07-15T18:05:00Z'));
    expect(t).toMatch(/^15\/07\/2026/);
    expect(t).toMatch(/02:05/);
    expect(t).toMatch(/p\.?\s?m\.?/i);
    expect(plano(fechaHora('2026-07-15T13:30:00Z'))).toMatch(/09:30\s?a\.?\s?m\.?/i);
  });
});
