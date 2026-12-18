/**
 * hon-4c2 · bordes de dinero de la salida (preaviso y cesantía, arts. 76 y 80), la bonificación (art. 223) y las
 * propuestas del ponche (horas extra y nocturno, pon-4a A5–A8). Cada borde exacto de tramo, cero y año bisiesto.
 * Parámetros y personas ficticios.
 */
import { describe, expect, it } from 'vitest';
import {
  antiguedadSalida, avisoTope, diasCesantia, diasPreaviso, isrBonificacion, propuestas, repartirBonificacion, valorHora,
  type ParamsLiquidacion, type TramoIsr,
} from '../src/index.js';

const PL: ParamsLiquidacion = { divisor: 23.83, plazoDias: 10, preaviso: [7, 14, 28], cesantia: { m3: 6, m6: 13, anio: 21, anio5: 23 } };
const ces = (ingreso: string, salida: string) => diasCesantia(antiguedadSalida(ingreso, salida), PL).dias;

describe('hon-4c2: preaviso y cesantía en el borde exacto de cada tramo', () => {
  it.each([[0, 0], [2, 0], [3, 7], [5, 7], [6, 14], [11, 14], [12, 28], [240, 28]])('%i meses → %i días de preaviso', (m, d) =>
    expect(diasPreaviso(m, PL)).toBe(d));

  it('cesantía: el día antes de cumplir el tramo no lo cuenta; el último día trabajado sí', () => {
    expect(ces('2026-01-01', '2026-03-30')).toBe(0); // 2 meses y 30 días
    expect(ces('2026-01-01', '2026-03-31')).toBe(6); // 3 meses justos
    expect(ces('2026-01-01', '2026-06-29')).toBe(6);
    expect(ces('2026-01-01', '2026-06-30')).toBe(13); // 6 meses
    expect(ces('2025-01-01', '2025-12-30')).toBe(13);
    expect(ces('2025-01-01', '2025-12-31')).toBe(21); // 1 año
  });

  it('5 años justos todavía van a 21 por año; pasado el quinto año, 23 por cada año', () => {
    expect(ces('2021-01-01', '2025-12-31')).toBe(5 * 21);
    expect(ces('2021-01-01', '2026-01-31')).toBe(5 * 23);
  });

  it('ingreso un 29 de febrero: la antigüedad se cuenta sin perder ni ganar un mes', () => {
    expect(antiguedadSalida('2024-02-29', '2025-02-28').meses).toBe(12);
    expect(antiguedadSalida('2024-02-29', '2024-05-27').meses).toBe(2);
    expect(antiguedadSalida('2024-02-29', '2024-05-28').meses).toBe(3); // el 28 trabajado cierra el 3.er mes
  });
});

describe('hon-4c2: la bonificación nunca reparte más de lo que hay', () => {
  const p = { pct: 10, diasMenos3: 45, dias3Mas: 60, divisor: 23.83 };
  const emps = [
    { empleadoId: 1, nombre: 'Ana Ficticia', salario: 30000, ingreso: '2018-03-01', salida: null },
    { empleadoId: 2, nombre: 'Luis Ficticio', salario: 85000.5, ingreso: '2024-02-29', salida: null },
    { empleadoId: 3, nombre: 'Rosa Ficticia', salario: 22000, ingreso: '2023-06-15', salida: '2024-09-30' },
    { empleadoId: 4, nombre: 'Sin Salario Ficticio', salario: 0, ingreso: '2020-01-01', salida: null },
    { empleadoId: 5, nombre: 'Salió Antes Ficticio', salario: 40000, ingreso: '2020-01-01', salida: '2023-12-31' },
  ];
  it.each([0, 1, 99_999.99, 1_000_000, 25_000_000, 500_000_000])('utilidad %d: repartido ≤ fondo, cada monto ≤ su tope y su parte', (u) => {
    const r = repartirBonificacion(2024, u, emps, p);
    expect(r.fondo).toBe(Math.round(u * 10) / 100);
    expect(r.repartido).toBeLessThanOrEqual(r.fondo + 0.01 * r.filas.length);
    expect(r.sobrante).toBeGreaterThanOrEqual(-0.01 * r.filas.length);
    for (const f of r.filas) { expect(f.monto).toBeLessThanOrEqual(f.tope); expect(f.monto).toBeLessThanOrEqual(f.parte); expect(f.monto).toBeGreaterThanOrEqual(0); }
  });
  it('quien no cobra salario o no trabajó ese año no entra; 2024 es bisiesto (366 días)', () => {
    const r = repartirBonificacion(2024, 10_000_000, emps, p);
    expect(r.filas.map((f) => f.empleadoId)).toEqual([1, 2, 3]);
    expect(r.filas.find((f) => f.empleadoId === 1)?.dias).toBe(366);
    // Tope en proporción a los días del año (art. 225): Rosa trabajó hasta el 30 de septiembre
    const rosa = r.filas.find((f) => f.empleadoId === 3)!;
    expect(rosa.tope).toBe(Math.round((22000 / 23.83) * 45 * (rosa.dias / 366) * 100) / 100);
  });
  it('el ISR de la bonificación no es negativo y no baja si la bonificación sube', () => {
    const E: TramoIsr[] = [
      { vigenteDesde: '2026-01-01', desde: 0, tasa: 0, fijo: 0, verificacion: 'oficial' },
      { vigenteDesde: '2026-01-01', desde: 416220.01, tasa: 15, fijo: 0, verificacion: 'oficial' },
      { vigenteDesde: '2026-01-01', desde: 624329.01, tasa: 20, fijo: 31216, verificacion: 'oficial' },
      { vigenteDesde: '2026-01-01', desde: 867123.01, tasa: 25, fijo: 79776, verificacion: 'oficial' },
    ];
    let antes = 0;
    for (let m = 0; m <= 400_000; m += 12_345.67) {
      const isr = isrBonificacion(m, 45000, 5.91, E);
      expect(isr).toBeGreaterThanOrEqual(antes);
      antes = isr;
    }
    expect(isrBonificacion(0, 45000, 5.91, E)).toBe(0);
  });
});

describe('hon-4c2: horas extra y nocturno que propone el cierre del ponche', () => {
  const g = { recargo_extra1: 35, recargo_extra2: 100, recargo_nocturno: 15, recargo_feriado: 100 };
  const hora = valorHora(23830); // 23,830 ÷ 23.83 ÷ 8 = 125 la hora

  it('la hora vale el diario ÷ 8 y cada propuesta es cantidad × tarifa a centavos', () => {
    expect(hora).toBeCloseTo(125, 10);
    const ps = propuestas({ extra1_min: 90, extra2_min: 60, nocturno_min: 120, especial_min: 0 }, hora, g);
    expect(ps).toEqual([
      { clave: 'horas_extra_35', cantidad: 1.5, tarifa: 168.75, monto: 253.13 },
      { clave: 'horas_extra_100', cantidad: 1, tarifa: 250, monto: 250 },
      { clave: 'recargo_nocturno', cantidad: 2, tarifa: 18.75, monto: 37.5 },
    ]);
  });
  it('sin minutos no propone nada (ni líneas en cero)', () => {
    expect(propuestas({ extra1_min: 0, extra2_min: 0, nocturno_min: 0, especial_min: 0 }, hora, g)).toEqual([]);
  });
  it('el tope trimestral: aviso al 80 % y al llegar; sin tope no avisa', () => {
    expect([avisoTope(63.99, 80), avisoTope(64, 80), avisoTope(79.99, 80), avisoTope(80, 80), avisoTope(500, 0)]).toEqual([null, 'cerca', 'cerca', 'pasado', null]);
  });
});
