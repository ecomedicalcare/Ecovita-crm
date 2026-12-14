/** nom-4 (D1): el asiento de la quincena cuadra al centavo y pone cada cosa en su cuenta. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { asientoQuincena, calcularRecibo, type EntradaRecibo, type ParametrosCalculo, type TramoIsr } from '../src';

const E26: TramoIsr[] = [
  { vigenteDesde: '2026-01-01', desde: 0, tasa: 0, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 416220.01, tasa: 15, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 624329.01, tasa: 20, fijo: 31216, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 867123.01, tasa: 25, fijo: 79776, verificacion: 'oficial' },
];
const P: ParametrosCalculo = {
  afpEmpleado: 2.87, sfsEmpleado: 3.04, afpEmpleador: 7.1, sfsEmpleador: 7.09, srl: 1.1, infotep: 1,
  topeAfp: 464460, topeSfs: 232230, topeSrl: 92892, costoDependiente: 1500, divisorDiario: 23.83, escala: E26,
  minimo: 16993.2, infotepBonificacion: 0.5,
};
const base = (x: Partial<EntradaRecibo>): EntradaRecibo => ({
  quincena: '2026-12-01', salarioMensual: 30000, ingreso: '2020-01-01', salida: null, dependientes: 0,
  novedades: [], cuotas: [], primera: null, p: P, ...x,
});
const total = (ls: ReturnType<typeof asientoQuincena>, k: 'debe' | 'haber') => Math.round(ls.reduce((s, l) => s + l[k], 0) * 100) / 100;

describe('nom-4: asiento de la quincena', () => {
  it('cuadra con varios empleados, préstamo, bonificación, embargo y dependientes', () => {
    const recibos = [
      calcularRecibo(base({})),
      calcularRecibo(base({ salarioMensual: 85000, dependientes: 1,
        cuotas: [{ id: 1, prestamo_id: 1, numero: 1, monto: 2500, tipo: 'prestamo' }],
        novedades: [
          { id: 1, concepto_id: 1, clave: 'bonificacion', nombre: 'Bonificación', tipo: 'ingreso', cotiza_tss: false, grava_isr: true, base_legal: null, monto: 20000 },
          { id: 2, concepto_id: 2, clave: 'embargo_alimentario', nombre: 'Embargo', tipo: 'descuento', cotiza_tss: false, grava_isr: false, base_legal: 'embargo_alimentario', monto: 3000 },
        ] })),
    ];
    const ls = asientoQuincena(recibos);
    expect(total(ls, 'debe')).toBe(total(ls, 'haber'));
    const de = (c: string) => ls.find((l) => l.cuenta === c);
    expect(de('sueldos')?.debe).toBe(Math.round((recibos[0]!.bruto + recibos[1]!.bruto) * 100) / 100);
    expect(de('cxc_empleados')?.haber).toBe(2500);
    expect(de('otros')?.haber).toBe(3000);
    expect(de('infotep')?.haber).toBe(Math.round((recibos[0]!.costo.infotep + recibos[1]!.costo.infotep + 100) * 100) / 100);
    expect(de('por_pagar')?.haber).toBe(Math.round((recibos[0]!.neto + recibos[1]!.neto) * 100) / 100);
  });
  it('sin cuotas ni novedades no deja líneas en cero', () => {
    const ls = asientoQuincena([calcularRecibo(base({}))]);
    expect(ls.map((l) => l.cuenta)).not.toContain('cxc_empleados');
    expect(ls.every((l) => l.debe > 0 || l.haber > 0)).toBe(true);
  });
});
