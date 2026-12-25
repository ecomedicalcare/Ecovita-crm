import { describe, expect, it } from 'vitest';
import {
  antiguedadSalida, asientoQuincena, calcularLiquidacion, diasCesantia, diasPreaviso, nombrePeriodo, plazoDgt, prestacionesDe, salarioPromedio,
  salidaSchema, vacacionesPendientes, type EntradaLiquidacion, type ParametrosCalculo, type ParamsLiquidacion,
} from '../src/index.js';

// nom-8: salidas y liquidación (docs/propuesta-nom-salidas.md, aprobada por Carlos el 15-dic-2026). Datos ficticios.
const PL: ParamsLiquidacion = { divisor: 23.83, plazoDias: 10, preaviso: [7, 14, 28], cesantia: { m3: 6, m6: 13, anio: 21, anio5: 23 } };
const P: ParametrosCalculo = {
  afpEmpleado: 2.87, sfsEmpleado: 3.04, afpEmpleador: 7.1, sfsEmpleador: 7.09, srl: 1.1, infotep: 1,
  topeAfp: 464460, topeSfs: 232230, topeSrl: 92892, costoDependiente: null, divisorDiario: 23.83, minimo: 16993.2,
  escala: [{ vigenteDesde: '2026-01-01', desde: 0, tasa: 0, fijo: 0, verificacion: 'oficial' }],
};
const PV = { dias1: 14, dias5: 18, pago5: 18, escala: [6, 7, 8, 9, 10, 11, 12], subsidio: { enfermedad: 60, hospital: 40, maternidad: 100 } };
const ces = (ingreso: string, salida: string) => diasCesantia(antiguedadSalida(ingreso, salida), PL).dias;

describe('antigüedad, preaviso y cesantía (arts. 76 y 80)', () => {
  it('cuenta el último día trabajado', () => {
    expect(antiguedadSalida('2026-01-01', '2026-12-31')).toMatchObject({ meses: 12, anios: 1, resto: 0, texto: '1 año' });
    expect(antiguedadSalida('2026-10-01', '2026-11-15').texto).toBe('1 mes');
  });
  it('tramos de 2, 5 y 11 meses', () => {
    expect([diasPreaviso(2, PL), diasPreaviso(5, PL), diasPreaviso(11, PL), diasPreaviso(30, PL)]).toEqual([0, 7, 14, 28]);
    expect([ces('2026-10-01', '2026-11-30'), ces('2026-07-01', '2026-11-30'), ces('2026-01-01', '2026-11-30')]).toEqual([0, 6, 13]);
  });
  it('3 años con fracción de 9 meses: 21 por año y la fracción por su tramo', () => {
    const c = diasCesantia(antiguedadSalida('2023-03-01', '2026-11-30'), PL);
    expect(c.dias).toBe(3 * 21 + 13);
    expect(c.explica).toContain('13 días por 9 meses');
  });
  it('más de 5 años: 23 días por año', () => expect(ces('2019-12-01', '2026-11-30')).toBe(7 * 23));
});

describe('causas (D1, D3, D5) y plazos', () => {
  it('solo el desahucio y la dimisión dan prestaciones', () => {
    expect(prestacionesDe('desahucio', false)).toEqual({ preaviso: true, cesantia: true });
    expect(prestacionesDe('desahucio', true)).toEqual({ preaviso: false, cesantia: true });
    expect(prestacionesDe('dimision', false)).toEqual({ preaviso: true, cesantia: true });
    for (const c of ['renuncia', 'despido', 'mutuo'] as const) expect(prestacionesDe(c, false)).toEqual({ preaviso: false, cesantia: false });
  });
  it('Trabajo: 48 horas el despido, 3 días el desahucio; la dimisión la comunica el trabajador', () => {
    expect(plazoDgt('despido', '2026-12-01')).toBe('2026-12-03');
    expect(plazoDgt('desahucio', '2026-12-01')).toBe('2026-12-04');
    expect(plazoDgt('dimision', '2026-12-01')).toBeNull();
  });
  it('el formulario pide la nota de lo pactado y un último día después del aviso', () => {
    const d = { empleado: 1, causa: 'mutuo', aviso: '2026-12-10', salida: '2026-12-01', motivo: 'Acuerdo', pactado: 5000, nota_pactado: 'x' };
    const r = salidaSchema.safeParse(d);
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path[0]).sort()).toEqual(['nota_pactado', 'salida']);
  });
  it('nombre de la corrida', () => expect(nombrePeriodo('liquidacion', '2026-12-16', 2026, 'Ana Ficticia')).toBe('liquidación de Ana Ficticia'));
});

describe('salario promedio (D2) y vacaciones', () => {
  it('estima con el salario de entonces lo que no está en Ecognia', () => {
    const p = salarioPromedio({ ingreso: '2020-01-01', salida: '2026-11-30', divisor: 23.83, devengado: new Map(),
      salarios: [{ desde: '2020-01-01', monto: 20000 }, { desde: '2026-06-01', monto: 26000 }] });
    expect(p.quincenas).toBe(24);
    expect(p.estimadas).toBe(24);
    expect(p.mensual).toBe(23000); // dic–may a 20 000 y jun–nov a 26 000
    expect(p.diario).toBe(965.17);
  });
  it('usa lo devengado de las quincenas aprobadas', () => {
    const p = salarioPromedio({ ingreso: '2026-11-01', salida: '2026-11-30', divisor: 23.83, salarios: [{ desde: '2026-11-01', monto: 20000 }],
      devengado: new Map([['2026-11-01', 12000], ['2026-11-16', 10000]]) });
    expect(p).toMatchObject({ mensual: 22000, quincenas: 2, estimadas: 0 });
  });
  it('vacaciones: lo que queda del año cumplido más 7 meses del año en curso (art. 180)', () => {
    const v = vacacionesPendientes('2025-01-01', '2026-07-31', 10, PV);
    expect(v).toMatchObject({ vencidas: 4, proporcional: 8, dias: 12 });
  });
});

const entrada = (x: Partial<EntradaLiquidacion>): EntradaLiquidacion => ({
  causa: 'desahucio', preavisoDado: false, pactado: null, notaPactado: '',
  antiguedad: antiguedadSalida('2023-03-01', '2026-11-30'), p: PL,
  promedio: { mensual: 23830, diario: 1000, quincenas: 24, estimadas: 0, explica: '' },
  quincena: { quincena: '2026-11-16', salarioMensual: 23830, ingreso: '2023-03-01', salida: '2026-11-30', dependientes: 0, novedades: [], cuotas: [], primera: null, p: P },
  extras: [], regalia: { monto: 20000, explica: 'Regalía.' }, cuotas: [], ...x,
});
const monto = (l: ReturnType<typeof calcularLiquidacion>, c: string) => l.recibo.lineas.filter((y) => y.clave === c).reduce((s, y) => s + y.monto, 0);

describe('el recibo de la liquidación', () => {
  it('preaviso, cesantía y regalía exentos: no cotizan ni pagan ISR', () => {
    const l = calcularLiquidacion(entrada({}));
    expect(monto(l, 'preaviso')).toBe(28000);
    expect(monto(l, 'cesantia')).toBe(76000);
    expect(monto(l, 'regalia')).toBe(20000);
    expect(l.recibo.cotizable).toBe(monto(l, 'salario'));
    expect(l.renglones.filter((r) => r.exento).map((r) => r.clave)).toEqual(['regalia', 'preaviso', 'cesantia']);
  });
  it('D4: el préstamo sale solo de los derechos adquiridos y lo que no alcanza queda pendiente', () => {
    const l = calcularLiquidacion(entrada({ cuotas: [{ id: 9, prestamo_id: 3, numero: 1, monto: 500000, tipo: 'prestamo', quincena: '2026-12-01' }] }));
    const adquiridos = l.recibo.lineas.filter((y) => y.tipo === 'ingreso' && !['preaviso', 'cesantia'].includes(y.clave)).reduce((s, y) => s + y.monto, 0)
      - l.recibo.lineas.filter((y) => ['afp', 'sfs', 'isr'].includes(y.clave)).reduce((s, y) => s + y.monto, 0);
    expect(monto(l, 'cuota_prestamo')).toBeCloseTo(adquiridos, 2);
    expect(l.recibo.neto).toBeCloseTo(28000 + 76000, 2);
    expect(l.recibo.avisos.some((a) => a.clave === 'saldo_prestamo')).toBe(true);
    expect(l.pendientes).toHaveLength(1);
  });
  it('D5: mutuo acuerdo paga lo pactado y muestra lo legal solo como referencia', () => {
    const l = calcularLiquidacion(entrada({ causa: 'mutuo', pactado: 50000, notaPactado: 'Acuerdo firmado ficticio' }));
    expect(monto(l, 'pactado')).toBe(50000);
    expect(monto(l, 'preaviso') + monto(l, 'cesantia')).toBe(0);
    expect(l.referencia).toEqual({ preaviso: 28000, cesantia: 76000 });
  });
  it('D3: la renuncia sin preaviso se anota y no se descuenta', () => {
    const l = calcularLiquidacion(entrada({ causa: 'renuncia' }));
    expect(l.recibo.avisos.find((a) => a.clave === 'sin_preaviso')?.bloquea).toBe(false);
    expect(l.recibo.lineas.some((y) => y.clave === 'preaviso')).toBe(false);
  });
  it('D8: el asiento cuadra y lleva las prestaciones a su cuenta', () => {
    const a = asientoQuincena([calcularLiquidacion(entrada({})).recibo], 'liquidacion');
    expect(a.reduce((s, x) => s + x.debe, 0)).toBeCloseTo(a.reduce((s, x) => s + x.haber, 0), 2);
    expect(a.find((x) => x.cuenta === 'prestaciones')?.debe).toBe(104000);
    expect(a.find((x) => x.cuenta === 'regalia')?.debe).toBe(20000);
  });
});
