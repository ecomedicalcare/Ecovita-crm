/**
 * hon-4c2 · invariantes de dinero de la quincena (nom-3 D1/D2, docs/modulos/nomina.md): se recorren muchos salarios y
 * fechas, no un caso suelto. El mes de la TSS y del ISR cuadra con el cálculo mensual, el neto es bruto − descuentos, todo
 * va a centavos y las fechas de fin de mes (febrero bisiesto) salen bien. Parámetros y salarios ficticios.
 */
import { describe, expect, it } from 'vitest';
import { calcularRecibo, diasLaborables, finQuincena, isrAnual, salarioQuincena, type EntradaRecibo, type ParametrosCalculo, type TramoIsr } from '../src';

const E26: TramoIsr[] = [
  { vigenteDesde: '2026-01-01', desde: 0, tasa: 0, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 416220.01, tasa: 15, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 624329.01, tasa: 20, fijo: 31216, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 867123.01, tasa: 25, fijo: 79776, verificacion: 'oficial' },
];
const P: ParametrosCalculo = {
  afpEmpleado: 2.87, sfsEmpleado: 3.04, afpEmpleador: 7.1, sfsEmpleador: 7.09, srl: 1.1, infotep: 1,
  topeAfp: 464460, topeSfs: 232230, topeSrl: 92892, costoDependiente: null, divisorDiario: 23.83, escala: E26, minimo: 16993.2,
};
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const centavos = (n: number) => expect(Math.abs(n * 100 - Math.round(n * 100))).toBeLessThan(1e-6);
const base = (x: Partial<EntradaRecibo>): EntradaRecibo => ({
  quincena: '2026-11-01', salarioMensual: 30000, ingreso: '2020-01-01', salida: null, dependientes: 0, novedades: [], cuotas: [], primera: null, p: P, ...x,
});
const linea = (r: ReturnType<typeof calcularRecibo>, c: string) => r.lineas.find((l) => l.clave === c)?.monto ?? 0;
/** El mes completo: 1.ª quincena y la 2.ª con lo retenido en la 1.ª. */
function mes(salario: number, mesIso = '2026-11') {
  const q1 = calcularRecibo(base({ quincena: `${mesIso}-01`, salarioMensual: salario }));
  const q2 = calcularRecibo(base({ quincena: `${mesIso}-16`, salarioMensual: salario, primera: { cotizable: q1.cotizable, gravable: q1.gravable, ...q1.retenido } }));
  return { q1, q2 };
}
const SALARIOS = [16993.2, 25000, 34685.01, 45000.55, 52027.42, 77000, 116115, 150000, 232230, 300000, 464460, 600000];

describe('hon-4c2: el mes de la quincena cuadra (D2)', () => {
  it.each(SALARIOS)('salario %d: AFP y SFS del mes = tasa × min(salario, tope)', (s) => {
    const { q1, q2 } = mes(s);
    expect(r2(linea(q1, 'afp') + linea(q2, 'afp'))).toBeCloseTo(r2((Math.min(s, P.topeAfp) * P.afpEmpleado) / 100), 2);
    expect(r2(linea(q1, 'sfs') + linea(q2, 'sfs'))).toBeCloseTo(r2((Math.min(s, P.topeSfs) * P.sfsEmpleado) / 100), 2);
  });

  it.each(SALARIOS)('salario %d: el ISR del mes = escala anual sobre (salario − TSS) × 12 ÷ 12', (s) => {
    const { q1, q2 } = mes(s);
    const tss = linea(q1, 'afp') + linea(q2, 'afp') + linea(q1, 'sfs') + linea(q2, 'sfs');
    const esperado = isrAnual(Math.max(0, r2((s - tss) * 12)), E26) / 12;
    expect(Math.abs(linea(q1, 'isr') + linea(q2, 'isr') - esperado)).toBeLessThanOrEqual(0.02);
  });

  it.each(SALARIOS)('salario %d: neto = bruto − descuentos, todo a centavos, sin líneas negativas salvo la devolución del ISR', (s) => {
    for (const r of Object.values(mes(s))) {
      expect(r.neto).toBe(r2(r.bruto - r.descuentos));
      expect(r.bruto).toBe(r2(s / 2));
      for (const l of r.lineas) { centavos(l.monto); if (l.clave !== 'isr') expect(l.monto).toBeGreaterThan(0); }
      centavos(r.costo.total);
      expect(r.costo.total).toBe(r2(r.costo.afp + r.costo.sfs + r.costo.srl + r.costo.infotep));
    }
  });

  it('el costo del empleador del mes respeta los topes de AFP, SFS y SRL', () => {
    const { q1, q2 } = mes(600000);
    expect(r2(q1.costo.afp + q2.costo.afp)).toBeCloseTo(r2((P.topeAfp * P.afpEmpleador) / 100), 2);
    expect(r2(q1.costo.sfs + q2.costo.sfs)).toBeCloseTo(r2((P.topeSfs * P.sfsEmpleador) / 100), 2);
    expect(r2(q1.costo.srl + q2.costo.srl)).toBeCloseTo(r2((P.topeSrl * P.srl) / 100), 2);
  });

  it('salario cero: nada que retener, neto 0 y el aviso del mínimo bloquea', () => {
    const r = calcularRecibo(base({ salarioMensual: 0 }));
    expect(r.neto).toBe(0);
    expect(r.descuentos).toBe(0);
    expect(r.avisos.find((a) => a.clave === 'minimo')?.bloquea).toBe(true);
  });

  it('una cuota mayor que el neto no deja el neto negativo: pasa al final', () => {
    const r = calcularRecibo(base({ cuotas: [{ id: 1, prestamo_id: 1, numero: 3, monto: 999999, tipo: 'prestamo' }] }));
    expect(r.neto).toBeGreaterThan(0);
    expect(r.cuotasCorridas).toEqual([{ prestamo_id: 1, numero: 3 }]);
  });
});

describe('hon-4c2: fechas de fin de mes y días', () => {
  it.each([
    ['2026-02-16', '2026-02-28'], ['2028-02-16', '2028-02-29'], ['2100-02-16', '2100-02-28'], ['2000-02-16', '2000-02-29'],
    ['2026-04-16', '2026-04-30'], ['2026-12-16', '2026-12-31'], ['2026-12-01', '2026-12-15'],
  ])('finQuincena(%s) = %s', (q, fin) => expect(finQuincena(q)).toBe(fin));

  it('un mes de días laborables ronda los 23.83 del divisor (lunes a viernes 1, sábado ½)', () => {
    let total = 0;
    for (let m = 1; m <= 12; m++) total += diasLaborables(`2026-${String(m).padStart(2, '0')}-01`, finQuincena(`2026-${String(m).padStart(2, '0')}-16`));
    expect(total / 12).toBeCloseTo(23.83, 0);
  });

  it('salarioQuincena: salió antes o entró después de la quincena → 0; nunca pasa de la mitad del mensual', () => {
    expect(salarioQuincena({ quincena: '2026-11-16', salarioMensual: 30000, ingreso: '2020-01-01', salida: '2026-11-10' }, 23.83).monto).toBe(0);
    expect(salarioQuincena({ quincena: '2026-11-01', salarioMensual: 30000, ingreso: '2026-11-20', salida: null }, 23.83).monto).toBe(0);
    // Del 2 al 15 de un mes con muchos días hábiles: el diario × días no pasa del medio salario
    for (const ingreso of ['2026-12-02', '2026-03-02', '2027-02-02']) {
      const q = `${ingreso.slice(0, 8)}01`;
      expect(salarioQuincena({ quincena: q, salarioMensual: 30000, ingreso, salida: null }, 23.83).monto).toBeLessThanOrEqual(15000);
    }
  });

  it('el último día del mes de la 2.ª quincena: sale el 28 de febrero → cobra completa', () => {
    const r = salarioQuincena({ quincena: '2026-02-16', salarioMensual: 30000, ingreso: '2020-01-01', salida: '2026-02-28' }, 23.83);
    expect(r).toMatchObject({ monto: 15000, dias: null });
  });
});

describe('hon-4c2: la escala del ISR no salta', () => {
  // Los fijos de la tabla de la DGII vienen redondeados (79,776 en vez de 79,774.80): en el borde el salto es de ~RD$ 1.20 al año
  it('nunca baja al subir la renta, y en cada borde de tramo el salto es menor de RD$ 2 al año', () => {
    let antes = -1;
    for (let renta = 0; renta <= 2_000_000; renta += 997.13) {
      const isr = isrAnual(renta, E26);
      expect(isr).toBeGreaterThanOrEqual(antes);
      antes = isr;
    }
    for (const t of E26.slice(1)) expect(isrAnual(t.desde, E26) - isrAnual(t.desde - 0.01, E26)).toBeLessThan(2);
  });
  it('renta cero o negativa no paga', () => {
    expect(isrAnual(0, E26)).toBe(0);
    expect(isrAnual(-5000, E26)).toBe(0);
  });
});
