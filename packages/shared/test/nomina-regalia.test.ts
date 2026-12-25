import { describe, expect, it } from 'vitest';
import {
  aniosServicio, asientoQuincena, calcularRegalia, diasEnAnio, isrBonificacion, mesesRegalia, nombrePeriodo, reciboBonificacion,
  reciboRegalia, repartirBonificacion,
} from '../src/index.js';

// nom-7: regalía pascual y bonificación (docs/propuesta-nom-regalia.md, aprobada por Carlos el 15-dic-2026). Datos ficticios.
const base = { anio: 2026, salida: null, divisor: 23.83, devengado: new Map<string, number>() };

describe('regalía: base del año (D1)', () => {
  it('año completo sin quincenas en Ecognia: 12 meses estimados con el salario', () => {
    const m = mesesRegalia({ ...base, ingreso: '2024-01-10', salarios: [{ desde: '2024-01-10', monto: 30000 }] });
    expect(m).toHaveLength(12);
    expect(m.every((x) => x.monto === 30000 && x.fuente === 'estimado')).toBe(true);
    expect(calcularRegalia(m, null, null, 5).monto).toBe(30000);
  });
  it('quien entró en marzo cobra solo lo suyo (proporcional)', () => {
    const m = mesesRegalia({ ...base, ingreso: '2026-03-01', salarios: [{ desde: '2026-03-01', monto: 24000 }] });
    expect(m[0]!.fuente).toBe('fuera');
    expect(m[1]!.monto).toBe(0);
    expect(calcularRegalia(m, null, null, 5).monto).toBe(20000); // 10 meses × 24 000 ÷ 12
  });
  it('usa lo devengado de las quincenas aprobadas y estima el resto con el salario de entonces', () => {
    const devengado = new Map([['2026-12-01', 20000]]);
    const m = mesesRegalia({ ...base, devengado, ingreso: '2025-01-01', salarios: [{ desde: '2025-01-01', monto: 30000 }, { desde: '2026-07-01', monto: 36000 }] });
    expect(m[5]!.monto).toBe(30000);
    expect(m[6]!.monto).toBe(36000);
    expect(m[11]).toEqual({ mes: 12, monto: 38000, fuente: 'mixto' }); // 20 000 real + 18 000 estimado
  });
  it('la base corregida a mano reemplaza la calculada', () => {
    const m = mesesRegalia({ ...base, ingreso: '2024-01-10', salarios: [{ desde: '2024-01-10', monto: 30000 }] });
    const c = calcularRegalia(m, 120000, null, 5);
    expect(c).toMatchObject({ baseCalculada: 360000, base: 120000, ajustada: true, monto: 10000 });
  });
});

describe('regalía: tope y recibo (D3)', () => {
  it('no pasa de 5 salarios mínimos', () => {
    const m = mesesRegalia({ ...base, ingreso: '2020-01-01', salarios: [{ desde: '2020-01-01', monto: 400000 }] });
    const c = calcularRegalia(m, null, 20000, 5);
    expect(c).toMatchObject({ doceavo: 400000, tope: 100000, monto: 100000, topado: true });
    expect(reciboRegalia(c, 5).avisos[0]!.clave).toBe('tope_regalia');
  });
  it('el recibo no lleva descuentos, ISR ni TSS', () => {
    const m = mesesRegalia({ ...base, ingreso: '2024-01-10', salarios: [{ desde: '2024-01-10', monto: 30000 }] });
    const r = reciboRegalia(calcularRegalia(m, null, null, 5), 5);
    expect(r).toMatchObject({ bruto: 30000, neto: 30000, descuentos: 0, cotizable: 0, gravable: 0 });
    expect(r.costo.total).toBe(0);
    expect(r.lineas).toHaveLength(1);
  });
});

describe('bonificación: reparto con topes (D6)', () => {
  const p = { pct: 10, diasMenos3: 45, dias3Mas: 60, divisor: 23.83 };
  it('días y años de servicio', () => {
    expect(diasEnAnio(2025, '2020-01-01', null)).toBe(365);
    expect(diasEnAnio(2025, '2025-07-01', null)).toBe(184);
    expect(aniosServicio('2022-12-31', '2025-12-31')).toBe(3);
    expect(aniosServicio('2023-01-01', '2025-12-31')).toBe(2);
  });
  it('en proporción a salario × días, cada uno hasta su tope de 45 o 60 días; lo que sobra no se reparte', () => {
    const r = repartirBonificacion(2025, 10_000_000, [
      { empleadoId: 1, nombre: 'A', salario: 30000, ingreso: '2020-01-01', salida: null },
      { empleadoId: 2, nombre: 'B', salario: 30000, ingreso: '2024-01-01', salida: null },
    ], p);
    expect(r.fondo).toBe(1_000_000);
    const [a, b] = r.filas;
    expect(a!.topeDias).toBe(60);
    expect(b!.topeDias).toBe(45);
    expect(a!.monto).toBe(Math.round((30000 / 23.83) * 60 * 100) / 100);
    expect(b!.monto).toBe(Math.round((30000 / 23.83) * 45 * 100) / 100);
    expect(r.sobrante).toBeCloseTo(1_000_000 - a!.monto - b!.monto, 2);
  });
  it('sin topes alcanzados se reparte todo el fondo en proporción', () => {
    const r = repartirBonificacion(2025, 300000, [
      { empleadoId: 1, nombre: 'A', salario: 20000, ingreso: '2020-01-01', salida: null },
      { empleadoId: 2, nombre: 'B', salario: 40000, ingreso: '2020-01-01', salida: null },
    ], p);
    expect(r.filas.map((f) => f.monto)).toEqual([10000, 20000]);
    expect(r.sobrante).toBe(0);
  });
  it('quien entró a mitad de año: parte y tope en proporción a sus días', () => {
    const r = repartirBonificacion(2025, 10_000_000, [{ empleadoId: 1, nombre: 'A', salario: 30000, ingreso: '2025-07-01', salida: null }], p);
    expect(r.filas[0]!.dias).toBe(184);
    expect(r.filas[0]!.monto).toBeCloseTo((30000 / 23.83) * 45 * (184 / 365), 1);
  });
  it('sin utilidad no hay fondo', () => {
    expect(repartirBonificacion(2025, -5000, [{ empleadoId: 1, nombre: 'A', salario: 30000, ingreso: '2020-01-01', salida: null }], p).fondo).toBe(0);
  });
});

describe('bonificación: recibo y asiento (D7)', () => {
  const escala = [{ desde: 0, tasa: 0, fijo: 0 }, { desde: 416220, tasa: 15, fijo: 0 }, { desde: 624329, tasa: 20, fijo: 31216 }] as never;
  it('paga ISR (lo que sube el impuesto del año) y 0,5 % de INFOTEP; no cotiza a la TSS', () => {
    const isr = isrBonificacion(60000, 40000, 5.91, escala);
    expect(isr).toBeGreaterThan(0);
    const f = { empleadoId: 1, nombre: 'A', salario: 40000, dias: 365, anios: 5, topeDias: 60, parte: 60000, tope: 100000, monto: 60000 };
    const r = reciboBonificacion(f, isr, 0.5);
    expect(r.cotizable).toBe(0);
    expect(r.gravable).toBe(60000);
    expect(r.neto).toBeCloseTo(60000 - isr - 300, 2);
    const asiento = asientoQuincena([r], 'bonificacion');
    const debe = asiento.reduce((s, l) => s + l.debe, 0), haber = asiento.reduce((s, l) => s + l.haber, 0);
    expect(debe).toBeCloseTo(haber, 2);
    expect(asiento[0]).toMatchObject({ cuenta: 'bonificacion', debe: 60000 });
    expect(asiento.some((l) => l.cuenta === 'tss')).toBe(false);
  });
  it('el asiento de la regalía va contra su gasto y queda por pagar completa', () => {
    const m = mesesRegalia({ ...base, ingreso: '2024-01-10', salarios: [{ desde: '2024-01-10', monto: 30000 }] });
    const a = asientoQuincena([reciboRegalia(calcularRegalia(m, null, null, 5), 5)], 'regalia');
    expect(a).toEqual([
      { cuenta: 'regalia', debe: 30000, haber: 0, desc: 'Regalía pascual' },
      { cuenta: 'por_pagar', debe: 0, haber: 30000, desc: 'Neto por pagar' },
    ]);
  });
  it('nombre de cada corrida', () => {
    expect(nombrePeriodo('regalia', '2026-12-01', 2026)).toBe('regalía pascual 2026');
    expect(nombrePeriodo('bonificacion', '2026-04-01', 2025)).toBe('bonificación 2025');
    expect(nombrePeriodo('quincena', '2026-12-16', null)).toBe('2.ª quincena de diciembre de 2026');
  });
});
