/** Nómina nom-0: parámetros con vigencia, escala del ISR (DGII 2026 y Ley 30-26) y categoría de la empresa (Ley 187-17). */
import { describe, expect, it } from 'vitest';
import { clasificarEmpresa, escalaVigente, isrAnual, parametroVigente, type ParametroNomina, type TramoIsr, type UmbralesMipyme } from '../src/nomina';

const p = (clave: string, valor: number, vigenteDesde: string): ParametroNomina =>
  ({ clave, valor, unidad: 'pct', vigenteDesde, fuente: 'prueba', verificacion: 'oficial', nota: null });
const t = (vigenteDesde: string, desde: number, tasa: number, fijo: number): TramoIsr => ({ vigenteDesde, desde, tasa, fijo, verificacion: 'oficial' });

const ESCALAS = [
  t('2026-01-01', 0, 0, 0), t('2026-01-01', 416220.01, 15, 0), t('2026-01-01', 624329.01, 20, 31216), t('2026-01-01', 867123.01, 25, 79776),
  t('2027-01-01', 0, 0, 0), t('2027-01-01', 480000.01, 15, 0), t('2027-01-01', 685000.01, 20, 30750), t('2027-01-01', 910000.01, 25, 75750),
  t('2027-01-01', 4800000.01, 27, 1048250),
];

describe('parametroVigente', () => {
  const lista = [p('retencion_honorarios_pf', 10, '2026-01-01'), p('retencion_honorarios_pf', 15, '2026-07-01')];
  it('antes de la Ley 30-26 rige el 10 %', () => expect(parametroVigente(lista, 'retencion_honorarios_pf', '2026-06-30')?.valor).toBe(10));
  it('desde el 1-jul-2026 rige el 15 % (cuenta la fecha del pago)', () => expect(parametroVigente(lista, 'retencion_honorarios_pf', '2026-07-01')?.valor).toBe(15));
  it('sin fila vigente devuelve null', () => expect(parametroVigente(lista, 'retencion_honorarios_pf', '2025-12-31')).toBeNull());
});

describe('ISR anual de asalariados', () => {
  const e26 = escalaVigente(ESCALAS, '2026-12-15');
  const e27 = escalaVigente(ESCALAS, '2027-01-15');
  it('toma la escala del año de la fecha', () => { expect(e26).toHaveLength(4); expect(e27).toHaveLength(5); });
  it('2026: exento hasta 416,220', () => expect(isrAnual(416220, e26)).toBe(0));
  it('2026: 15 % del excedente', () => expect(isrAnual(500000, e26)).toBe(red((500000 - 416220.01) * 0.15)));
  it('2026: tramo del 25 % con su fijo (DGII)', () => expect(isrAnual(1000000, e26)).toBe(red(79776 + (1000000 - 867123.01) * 0.25)));
  it('2027: exento hasta 480,000 (Ley 30-26)', () => expect(isrAnual(480000, e27)).toBe(0));
  it('2027: 27 % sobre 4.8 millones', () => expect(isrAnual(5000000, e27)).toBe(red(1048250 + (5000000 - 4800000.01) * 0.27)));
});

describe('clasificarEmpresa (Ley 187-17: predomina la superior)', () => {
  const u: UmbralesMipyme = { microTrabajadores: 10, pequenaTrabajadores: 50, medianaTrabajadores: 150, microVentas: 11419854.62, pequenaVentas: 54e6, medianaVentas: 202e6 };
  it('3 trabajadores y ventas bajas: micro', () => expect(clasificarEmpresa(3, 8e6, u)).toBe('micro'));
  it('3 trabajadores pero ventas de 15 millones: pequeña', () => expect(clasificarEmpresa(3, 15e6, u)).toBe('pequena'));
  it('60 trabajadores y ventas de micro: mediana', () => expect(clasificarEmpresa(60, 5e6, u)).toBe('mediana'));
  it('más de 150 trabajadores: grande', () => expect(clasificarEmpresa(151, 0, u)).toBe('grande'));
});

function red(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }
