/** A1 (docs/plan-pruebas.md): comprobantes fiscales (NCF y e-NCF) y signos de contabilidad y tesorería. */
import { describe, expect, it } from 'vitest';
import { saldoNatural } from '../src/contabilidad';
import { digitosNcf, esNcf, estadoSecuencia, formatoNcf, maxNcf, numeroDeNcf } from '../src/finanzas-ncf';
import { signoMov } from '../src/tesoreria';

describe('NCF y e-NCF', () => {
  it('B lleva 8 dígitos y E lleva 10', () => {
    expect(digitosNcf('B01')).toBe(8);
    expect(digitosNcf('e31')).toBe(10);
  });
  it('formato con relleno de ceros', () => {
    expect(formatoNcf('b02', 15)).toBe('B0200000015');
    expect(formatoNcf('E31', 1)).toBe('E310000000001');
  });
  it('ida y vuelta: el número que se formatea es el que se lee', () => {
    for (const [s, n] of [['B01', 1], ['B14', 99999999], ['E32', 1234567890]] as const) expect(numeroDeNcf(formatoNcf(s, n))).toBe(n);
  });
  it('reconoce NCF válidos y rechaza los mal formados', () => {
    expect(esNcf('B0100000001')).toBe(true);
    expect(esNcf('e310000000001')).toBe(true);
    expect(esNcf('B010000001')).toBe(false);
    expect(esNcf('E3100000001')).toBe(false);
    expect(esNcf('A0100000001')).toBe(false);
  });
  it('tope de la serie', () => {
    expect(maxNcf('B01')).toBe(99_999_999);
    expect(maxNcf('E31')).toBe(9_999_999_999);
  });
});

describe('estadoSecuencia', () => {
  const sec = { activo: true, disponibles: 500, alerta_agot: 50, vence_el: '2027-12-31' };
  const hoy = '2026-11-30';
  it('activa', () => expect(estadoSecuencia(sec, hoy, 30)).toBe('activa'));
  it('vencida gana a todo', () => expect(estadoSecuencia({ ...sec, disponibles: 0, activo: false, vence_el: '2026-11-29' }, hoy, 30)).toBe('vencida'));
  it('agotada antes que pausada', () => expect(estadoSecuencia({ ...sec, disponibles: 0, activo: false }, hoy, 30)).toBe('agotada'));
  it('pausada', () => expect(estadoSecuencia({ ...sec, activo: false }, hoy, 30)).toBe('pausada'));
  it('por agotarse al llegar a la alerta', () => expect(estadoSecuencia({ ...sec, disponibles: 50 }, hoy, 30)).toBe('por_agotarse'));
  it('por vencer dentro de los días de aviso', () => expect(estadoSecuencia({ ...sec, vence_el: '2026-12-20' }, hoy, 30)).toBe('por_vencer'));
  it('vence hoy: todavía sirve, pero avisa', () => expect(estadoSecuencia({ ...sec, vence_el: hoy }, hoy, 30)).toBe('por_vencer'));
  it('sin fecha de vencimiento', () => expect(estadoSecuencia({ ...sec, vence_el: null }, hoy, 30)).toBe('activa'));
});

describe('signos', () => {
  it('saldo natural: deudora suma el Debe, acreedora el Haber', () => {
    expect(saldoNatural('deudora', 1000, 250)).toBe(750);
    expect(saldoNatural('acreedora', 1000, 250)).toBe(-750);
  });
  it('tesorería: el gasto sale de la caja, el depósito entra al banco', () => {
    expect(signoMov('caja', 'gasto')).toBe(-1);
    expect(signoMov('caja', 'reposicion')).toBe(1);
    expect(signoMov('banco', 'deposito')).toBe(1);
  });
});
