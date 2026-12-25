/** Nómina nom-2: quincenas, tabla de cuotas sin intereses, tope del 30 % del neto y topes de los arts. 200 y 201. */
import { describe, expect, it } from 'vitest';
import type { TramoIsr } from '../src/nomina';
import {
  cuotaMaxima, cuotasNecesarias, netoEstimadoQuincena, nombreQuincena, novedadAplica, novedadSchema, prestamoSchema,
  quincenaDe, revisarDescuento, sumarQuincenas, tablaCuotas,
} from '../src/nomina-prestamos';

const ESCALA: TramoIsr[] = [
  { vigenteDesde: '2026-01-01', desde: 0, tasa: 0, fijo: 0, verificacion: 'oficial' },
  { vigenteDesde: '2026-01-01', desde: 416220.01, tasa: 15, fijo: 0, verificacion: 'oficial' },
];

describe('quincenas', () => {
  it('nombra la quincena por su primer día', () => {
    expect(quincenaDe('2027-01-15')).toBe('2027-01-01');
    expect(quincenaDe('2027-01-16')).toBe('2027-01-16');
    expect(quincenaDe('2027-02-28')).toBe('2027-02-16');
  });
  it('suma y resta quincenas cruzando meses y años', () => {
    expect(sumarQuincenas('2026-12-16', 1)).toBe('2027-01-01');
    expect(sumarQuincenas('2027-01-01', 3)).toBe('2027-02-16');
    expect(sumarQuincenas('2027-01-01', -1)).toBe('2026-12-16');
    expect(nombreQuincena('2027-01-16')).toBe('2.ª quincena de enero de 2027');
  });
  it('una novedad fija aplica entre sus quincenas; la única solo en la suya', () => {
    expect(novedadAplica({ repeticion: 'unica', desde: '2027-01-01', hasta: null }, '2027-01-16')).toBe(false);
    expect(novedadAplica({ repeticion: 'fija', desde: '2027-01-01', hasta: null }, '2027-06-16')).toBe(true);
    expect(novedadAplica({ repeticion: 'fija', desde: '2027-01-01', hasta: '2027-02-01' }, '2027-02-16')).toBe(false);
  });
});

describe('préstamos sin intereses', () => {
  it('reparte en cuotas iguales y el ajuste de centavos va en la última', () => {
    const t = tablaCuotas(1000, 3, '2027-01-16');
    expect(t.map((c) => c.monto)).toEqual([333.33, 333.33, 333.34]);
    expect(t.map((c) => c.quincena)).toEqual(['2027-01-16', '2027-02-01', '2027-02-16']);
    expect(t.reduce((s, c) => s + c.monto, 0)).toBeCloseTo(1000, 2);
  });
  it('trabaja en centavos: sin error de coma flotante', () => {
    expect(tablaCuotas(8.7, 2, '2027-01-01').map((c) => c.monto)).toEqual([4.35, 4.35]);
    expect(tablaCuotas(0.1 + 0.2, 3, '2027-01-01').map((c) => c.monto)).toEqual([0.1, 0.1, 0.1]);
  });
  it('el avance es una sola cuota (D4)', () => {
    const p = prestamoSchema.parse({ empleado_id: 1, tipo: 'avance', monto: 5000, cuotas: 4, primera: '2027-01-01' });
    expect(p.cuotas).toBe(1);
  });
  it('tope del 30 % del neto y cuotas que hacen falta', () => {
    const neto = netoEstimadoQuincena(30000, 2.87, 3.04, ESCALA);
    expect(neto).toBeCloseTo((30000 - 1773) / 2, 2); // sin ISR: renta anual menor que el primer tramo
    expect(cuotaMaxima(10000)).toBe(3000);
    expect(cuotasNecesarias(10000, 3000)).toBe(4);
    expect(cuotasNecesarias(9000, 3000)).toBe(3);
    expect(cuotasNecesarias(100, 0)).toBeNull();
  });
  it('rechaza una quincena que no empieza el 1 o el 16', () => {
    expect(prestamoSchema.safeParse({ empleado_id: 1, tipo: 'prestamo', monto: 1, cuotas: 2, primera: '2027-01-05' }).success).toBe(false);
  });
});

describe('descuentos permitidos (arts. 200 y 201)', () => {
  const base = { monto: 1000, repeticion: 'unica' as const, salarioMensual: 30000, autorizacion: false, ordenMenores: false };
  it('sin numeral del art. 201 no se guarda', () => {
    expect(revisarDescuento({ ...base, base: null })).toMatch(/art\. 201/);
  });
  it('la cuota sindical pide la autorización escrita', () => {
    expect(revisarDescuento({ ...base, base: 'sindical' })).toMatch(/autorización/);
    expect(revisarDescuento({ ...base, base: 'sindical', autorizacion: true })).toBeNull();
  });
  it('crédito bancario hasta 1/6 del salario mensual; fijo cuenta dos veces al mes', () => {
    expect(revisarDescuento({ ...base, base: 'credito_bancario', monto: 5000 })).toBeNull();
    expect(revisarDescuento({ ...base, base: 'credito_bancario', monto: 5000, repeticion: 'fija' })).toMatch(/1\/6/);
  });
  it('embargo hasta 1/3 salvo orden por menores', () => {
    expect(revisarDescuento({ ...base, base: 'embargo_alimentario', monto: 10001 })).toMatch(/1\/3/);
    expect(revisarDescuento({ ...base, base: 'embargo_alimentario', monto: 15000, ordenMenores: true })).toBeNull();
  });
  it('la novedad fija no termina antes de empezar', () => {
    const r = novedadSchema.safeParse({ empleado_id: 1, concepto_id: 2, repeticion: 'fija', desde: '2027-02-01', hasta: '2027-01-16', monto: 100 });
    expect(r.success).toBe(false);
  });
});
