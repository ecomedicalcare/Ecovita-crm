import { describe, expect, it } from 'vitest';
import {
  ausenciaSchema, calcularRecibo, diasAusencia, diasPagoVacaciones, lineasAusencias, mesesCumplidos, paramsVacaciones, saldoVacaciones,
  subsidioEsperado, type ParametrosCalculo,
} from '../src/index.js';

// nom-8v (D1–D8 de docs/propuesta-nom-vacaciones.md): días por antigüedad, saldo, días laborables y líneas del recibo.
const P = paramsVacaciones([], '2026-12-15'); // sin filas: los valores por defecto (14, 18/18, escala 6–12)
const CAL = { feriados: ['2026-12-25'], sabado: false };

describe('días de vacaciones por antigüedad (CT arts. 177 y 180)', () => {
  it('meses cumplidos', () => {
    expect(mesesCumplidos('2026-01-15', '2026-06-14')).toBe(4);
    expect(mesesCumplidos('2026-01-15', '2026-06-15')).toBe(5);
  });
  it('4 meses: nada; 5 meses: 6; 11 meses: 12 (proporcional del primer año)', () => {
    expect(saldoVacaciones('2026-08-01', '2026-12-15', 0, P).disponible).toBe(0);
    expect(saldoVacaciones('2026-07-01', '2026-12-15', 0, P).disponible).toBe(6);
    expect(saldoVacaciones('2026-01-10', '2026-12-15', 0, P).periodos[0]).toMatchObject({ derecho: 12, estado: 'ganandose' });
  });
  it('1 año: 14; 4 años acumula; 5 años: 18 en el 5.º período', () => {
    expect(saldoVacaciones('2025-12-01', '2026-12-15', 0, P).disponible).toBe(14);
    const s5 = saldoVacaciones('2021-12-01', '2026-12-15', 4 * 14, P);
    expect(s5.periodos.at(-1)).toMatchObject({ numero: 5, derecho: 18, saldo: 18 });
    expect(s5.disponible).toBe(18);
  });
  it('lo tomado sale del período más viejo y el vencido avisa', () => {
    const s = saldoVacaciones('2023-12-01', '2026-12-15', 20, P); // 3 períodos de 14 = 42
    expect(s.periodos.map((x) => x.saldo)).toEqual([0, 8, 14]);
    expect(s.periodos[1]!.estado).toBe('vencido');
    expect(s.avisos[0]).toMatch(/período 2 venció/);
  });
  it('si tras 5 años se pagan más días que los que se descansan, el pago va en proporción', () => {
    const p = { ...P, dias5: 14, pago5: 18 };
    const s = saldoVacaciones('2021-12-01', '2026-12-15', 56, p);
    expect(diasPagoVacaciones(7, s)).toBe(9);
  });
});

describe('días laborables (D3)', () => {
  it('sin domingos ni feriados; el sábado solo si el centro abre', () => {
    expect(diasAusencia('2026-12-21', '2026-12-27', CAL)).toBe(4); // lun–vie menos el 25
    expect(diasAusencia('2026-12-21', '2026-12-27', { ...CAL, sabado: true })).toBe(5);
    expect(diasAusencia('2026-12-27', '2026-12-27', CAL)).toBe(0);
  });
});

describe('líneas del recibo (D4–D6)', () => {
  const diario = 1000;
  it('vacaciones: se pagan antes y se restan del salario de los días que descansa', () => {
    const l = lineasAusencias([{ id: 1, modo: 'vac_pago', dias: 10, horas: null, rango: 'x' }, { id: 1, modo: 'vac_descanso', dias: 4, horas: null, rango: 'x' }], diario, 15000);
    expect(l.map((x) => [x.clave, x.monto])).toEqual([['vacaciones', 10000], ['vacaciones_pagadas', -4000]]);
  });
  it('permiso sin goce por horas y lo restado nunca pasa del salario', () => {
    expect(lineasAusencias([{ id: 2, modo: 'sin_goce', dias: 0, horas: 4, rango: 'x' }], diario, 15000)[0]!.monto).toBe(-500);
    expect(lineasAusencias([{ id: 3, modo: 'subsidio', dias: 20, horas: null, rango: 'x' }], diario, 15000)[0]!.monto).toBe(-15000);
  });
  it('entran al recibo y mueven lo cotizable y lo gravable', () => {
    const p: ParametrosCalculo = { afpEmpleado: 2.87, sfsEmpleado: 3.04, afpEmpleador: 7.1, sfsEmpleador: 7.09, srl: 1.1, infotep: 1,
      topeAfp: 999999, topeSfs: 999999, topeSrl: 999999, costoDependiente: 0, divisorDiario: 23.83, escala: [], minimo: null };
    const base = { quincena: '2026-12-01', salarioMensual: 47660, ingreso: '2020-01-01', salida: null, dependientes: 0, novedades: [], cuotas: [], primera: null, p };
    const sin = calcularRecibo(base);
    const con = calcularRecibo({ ...base, ausencias: [{ id: 9, modo: 'sin_goce', dias: 2, horas: null, rango: '01/12/2026 al 02/12/2026' }] });
    expect(con.cotizable).toBe(sin.cotizable - 4000);
    expect(con.lineas.find((x) => x.clave === 'permiso_sin_goce')).toMatchObject({ monto: -4000, origen: { tipo: 'ausencia', id: 9 } });
  });
});

describe('subsidio del SFS y validación', () => {
  it('enfermedad: desde el 4.º día al 60 %; menos de 4 días, 0', () => {
    expect(subsidioEsperado('enfermedad', '2026-12-01', '2026-12-10', 30000, false, P)).toBe(4200); // 7 días × 1000 × 60 %
    expect(subsidioEsperado('enfermedad', '2026-12-01', '2026-12-03', 30000, false, P)).toBe(0);
    expect(subsidioEsperado('vacaciones', '2026-12-01', '2026-12-10', 30000, false, P)).toBeNull();
  });
  it('por horas solo un permiso de un día', () => {
    const r = ausenciaSchema.safeParse({ empleado_id: 1, tipo: 'vacaciones', desde: '2026-12-01', hasta: '2026-12-01', horas: 2 });
    expect(r.success).toBe(false);
  });
});
