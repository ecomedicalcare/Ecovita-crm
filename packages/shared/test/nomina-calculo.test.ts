import { describe, expect, it } from 'vitest';
import { calcularRecibo, diasLaborables, isrAnual, finQuincena, type EntradaRecibo, type ParametrosCalculo, type TramoIsr } from '../src';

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
const base = (x: Partial<EntradaRecibo>): EntradaRecibo => ({
  quincena: '2026-12-01', salarioMensual: 30000, ingreso: '2020-01-01', salida: null, dependientes: 0,
  novedades: [], cuotas: [], primera: null, p: P, ...x,
});
const linea = (r: ReturnType<typeof calcularRecibo>, c: string) => r.lineas.find((l) => l.clave === c)?.monto ?? 0;
const primeraDe = (r: ReturnType<typeof calcularRecibo>) => ({ cotizable: r.cotizable, gravable: r.gravable, ...r.retenido });

describe('quincena', () => {
  it('fechas y días laborables (sábado medio día)', () => {
    expect(finQuincena('2026-12-16')).toBe('2026-12-31');
    expect(finQuincena('2027-02-16')).toBe('2027-02-28');
    expect(diasLaborables('2027-01-11', '2027-01-16')).toBe(5.5);
  });
  it('salario exento de ISR: solo TSS', () => {
    const r = calcularRecibo(base({}));
    expect([linea(r, 'salario'), linea(r, 'afp'), linea(r, 'sfs'), linea(r, 'isr')]).toEqual([15000, 430.5, 456, 0]);
    expect(r.neto).toBe(14113.5);
  });
  it('ISR del 20 %: la 2.ª quincena ajusta y el mes cuadra con el cálculo mensual', () => {
    const q1 = calcularRecibo(base({ salarioMensual: 60000 }));
    const q2 = calcularRecibo(base({ salarioMensual: 60000, quincena: '2026-12-16', primera: primeraDe(q1) }));
    // Mensual: (60,000 − 3,546) × 12 = 677,448 → 31,216 + 20 % de 53,118.99 = 41,839.80 ÷ 12 = 3,486.65
    expect(Math.round((linea(q1, 'isr') + linea(q2, 'isr')) * 100) / 100).toBe(3486.65);
  });
  it('topes de la TSS al mes', () => {
    const q1 = calcularRecibo(base({ salarioMensual: 600000 }));
    expect(linea(q1, 'afp')).toBe(6665);
    const q2 = calcularRecibo(base({ salarioMensual: 600000, quincena: '2026-12-16', primera: primeraDe(q1) }));
    expect(linea(q1, 'afp') + linea(q2, 'afp')).toBe(13330);
    expect(linea(q1, 'sfs') + linea(q2, 'sfs')).toBeCloseTo(7059.79, 2);
  });
  it('D1: entra a mitad de quincena → diario × días laborables', () => {
    const r = calcularRecibo(base({ quincena: '2027-01-01', salarioMensual: 23830, ingreso: '2027-01-11' }));
    expect(r.dias).toBe(5);
    expect(linea(r, 'salario')).toBe(5000);
  });
  it('D4: orden de descuentos y la cuota que no cabe pasa al final', () => {
    const r = calcularRecibo(base({
      novedades: [
        { id: 1, concepto_id: 9, nombre: 'Embargo', tipo: 'descuento', cotiza_tss: false, grava_isr: false, base_legal: 'embargo_alimentario', monto: 4000 },
        { id: 2, concepto_id: 8, nombre: 'Sindical', tipo: 'descuento', cotiza_tss: false, grava_isr: false, base_legal: 'sindical', monto: 9000 },
      ],
      cuotas: [{ id: 51, prestamo_id: 5, numero: 1, monto: 12000, tipo: 'prestamo' }],
    }));
    expect(r.cuotasCorridas).toEqual([{ prestamo_id: 5, numero: 1 }]);
    expect(r.aplicadas).toEqual([{ id: 1, monto: 4000 }, { id: 2, monto: 9000 }]);
    expect(r.neto).toBeCloseTo(1113.5, 2);
    expect(r.neto).toBeGreaterThanOrEqual(0);
  });
  it('avisos que bloquean: salario bajo el mínimo y escala por confirmar', () => {
    const r = calcularRecibo(base({ salarioMensual: 15000, p: { ...P, escala: E26.map((t, i) => (i ? t : { ...t, verificacion: 'prensa' })) } }));
    expect(r.avisos.filter((a) => a.bloquea).map((a) => a.clave)).toEqual(['minimo', 'escala']);
  });
  it('costo del empleador', () => {
    const r = calcularRecibo(base({}));
    expect(r.costo).toEqual({ afp: 1065, sfs: 1063.5, srl: 165, infotep: 150, total: 2443.5 });
  });
});

describe('D2: devolución de ISR en la 2.ª quincena', () => {
  it('si la 1.ª retuvo de más, la línea de ISR sale negativa con su nombre y el mes cuadra', () => {
    const q1 = calcularRecibo(base({ novedades: [{ id: 1, concepto_id: 2, nombre: 'Comisión', tipo: 'ingreso', cotiza_tss: true, grava_isr: true, base_legal: null, monto: 29000 }] }));
    const q2 = calcularRecibo(base({ quincena: '2026-12-16', primera: primeraDe(q1) }));
    const l = q2.lineas.find((x) => x.clave === 'isr')!;
    expect(l.monto).toBeLessThan(0);
    expect(l.nombre).toContain('devolución');
    const mes = isrAnual((59000 - (q1.retenido.afp + q1.retenido.sfs + q2.retenido.afp + q2.retenido.sfs)) * 12, E26) / 12;
    expect(q1.retenido.isr + q2.retenido.isr).toBeCloseTo(mes, 1);
  });
});

describe('auditoría de finanzas (FIN-1, FIN-2, FIN-3, FIN-5)', () => {
  it('FIN-1: sale en la 1.ª quincena → cierra el mes (tope mensual de la TSS)', () => {
    // 300,000 de la quincena bajo el tope mensual: AFP completa (antes la cortaba a medio tope: 6,665)
    const r = calcularRecibo(base({ salarioMensual: 600000, salida: '2026-12-15' }));
    expect(linea(r, 'afp')).toBe(8610);
  });
  it('FIN-2: el INFOTEP va sobre lo cotizable, no sobre ingresos que no cotizan', () => {
    const r = calcularRecibo(base({ novedades: [{ id: 1, concepto_id: 3, nombre: 'Viático', tipo: 'ingreso', cotiza_tss: false, grava_isr: false, base_legal: null, monto: 5000 }] }));
    expect(r.costo.infotep).toBe(150);
  });
  it('FIN-3: sin escala del ISR el recibo trae un aviso que bloquea', () => {
    const r = calcularRecibo(base({ p: { ...P, escala: [] } }));
    expect(r.avisos.find((a) => a.clave === 'parametro_falta')?.bloquea).toBe(true);
  });
  it('FIN-5: dependientes adicionales: la 2.ª cobra lo que falte del mes', () => {
    const p = { ...P, costoDependiente: 1500 };
    const q1 = calcularRecibo(base({ dependientes: 1, p }));
    const q2 = calcularRecibo(base({ dependientes: 1, p, quincena: '2026-12-16', primera: primeraDe(q1) }));
    expect(linea(q1, 'sfs_dependientes') + linea(q2, 'sfs_dependientes')).toBe(1500);
  });
});
