/** Pendientes de la auditoría de finanzas de nom-3 (FIN-2b, FIN-6, FIN-8), con datos ficticios. */
import { describe, expect, it } from 'vitest';
import { calcularRecibo, type EntradaRecibo, type NovedadCalculo, type ParametrosCalculo, type TramoIsr } from '../src';

const E26: TramoIsr[] = [
  { vigenteDesde: '2026-01-01', desde: 0, tasa: 0, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 416220.01, tasa: 15, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 624329.01, tasa: 20, fijo: 31216, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 867123.01, tasa: 25, fijo: 79776, verificacion: 'oficial' },
];
const P: ParametrosCalculo = {
  afpEmpleado: 2.87,
  sfsEmpleado: 3.04,
  afpEmpleador: 7.1,
  sfsEmpleador: 7.09,
  srl: 1.1,
  infotep: 1,
  topeAfp: 464460,
  topeSfs: 232230,
  topeSrl: 92892,
  costoDependiente: null,
  divisorDiario: 23.83,
  escala: E26,
  minimo: 16993.2,
  infotepBonificacion: 0.5,
};
const base = (x: Partial<EntradaRecibo>): EntradaRecibo => ({
  quincena: '2026-12-01',
  salarioMensual: 30000,
  ingreso: '2020-01-01',
  salida: null,
  dependientes: 0,
  novedades: [],
  cuotas: [],
  primera: null,
  p: P,
  ...x,
});
const linea = (r: ReturnType<typeof calcularRecibo>, c: string) => r.lineas.find((l) => l.clave === c)?.monto ?? 0;
const bonificacion: NovedadCalculo = {
  id: 9,
  concepto_id: 19,
  clave: 'bonificacion',
  nombre: 'Bonificación',
  tipo: 'ingreso',
  cotiza_tss: false,
  grava_isr: true,
  base_legal: null,
  monto: 40000,
};

describe('nom-3, pendientes FIN', () => {
  it('FIN-2b: retiene el 0,5 % del INFOTEP de la bonificación, que no cotiza a la TSS', () => {
    const r = calcularRecibo(base({ novedades: [bonificacion] }));
    expect(linea(r, 'infotep_bonificacion')).toBe(200);
    expect(r.cotizable).toBe(15000);
    expect(r.gravable).toBe(55000);
    expect(r.neto).toBe(Math.round((r.bruto - r.descuentos) * 100) / 100);
  });
  it('FIN-2b: sin bonificación no hay línea del INFOTEP', () => {
    expect(calcularRecibo(base({})).lineas.some((l) => l.clave === 'infotep_bonificacion')).toBe(false);
  });
  it('FIN-6: la línea de la cuota apunta al id de la cuota y lleva su número', () => {
    const r = calcularRecibo(base({ cuotas: [{ id: 77, prestamo_id: 5, numero: 3, monto: 1000, tipo: 'prestamo' }] }));
    expect(r.lineas.find((l) => l.clave === 'cuota_prestamo')?.origen).toEqual({ tipo: 'cuota', id: 77, numero: 3 });
    expect(r.cuotasCobradas).toEqual([{ prestamo_id: 5, numero: 3, monto: 1000 }]);
  });
  it('FIN-8: quien entra en la 2.ª quincena cobra sus días y la quincena cierra el mes sin 1.ª', () => {
    const r = calcularRecibo(base({ quincena: '2026-12-16', ingreso: '2026-12-21' }));
    expect(r.dias).not.toBeNull();
    expect(linea(r, 'salario')).toBeLessThan(15000);
    // Sin 1.ª quincena, la AFP es la del mes sobre lo que cobró
    expect(linea(r, 'afp')).toBe(Math.round(linea(r, 'salario') * 2.87) / 100);
  });
  it('FIN-8: sin escala del ISR bloquea con «parametro_falta»', () => {
    const r = calcularRecibo(base({ p: { ...P, escala: [] } }));
    expect(r.avisos.find((a) => a.clave === 'parametro_falta')?.bloquea).toBe(true);
  });
});
