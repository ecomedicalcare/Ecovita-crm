/** pon-4a · asistencia: jornadas reales, tardanza, falta, incompleta, horas extra por semana, nocturno, feriado y tope. */
import { describe, expect, it } from 'vitest';
import {
  armarJornadas, avisoTope, calcularAsistencia, jornadaDe, lunesDe, minDia, minutosNocturnosReales, propuestas, sumarDias,
  inicioTrimestre, valorHora, type DiaAsis, type MarcaAsis, type TipoMarca,
} from '../src/index.js';

const REGLAS = { tolerancia_min: 10, nocturno_desde: '21:00', nocturno_hasta: '07:00', horas_semana: 44, horas_tramo1: 68 };
const semana = jornadaDe({ trabaja: true, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 }); // 8 h
const sabado = jornadaDe({ trabaja: true, entrada: '08:00', duracion_min: 240, almuerzo_min: 0 }); // 4 h
const descanso = jornadaDe({ trabaja: false, entrada: null, duracion_min: null, almuerzo_min: 0 });
const m = (fecha: string, h: string, tipo: TipoMarca): MarcaAsis => ({ tipo, min: minDia(fecha) + Number(h.slice(0, 2)) * 60 + Number(h.slice(3)) });
const dia = (fecha: string, o: Partial<DiaAsis> = {}): DiaAsis => {
  const w = (new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7;
  return { fecha, jornada: w < 5 ? semana : w === 5 ? sabado : descanso, feriado: false, ausencia: false, ...o };
};
const rango = (desde: string, hasta: string, o: Record<string, Partial<DiaAsis>> = {}) => {
  const out: DiaAsis[] = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) out.push(dia(f, o[f]));
  return out;
};
/** Un día normal de 8:00 a `salida`, con una hora de almuerzo. */
const jornal = (f: string, entra = '08:00', sale = '17:00') => [m(f, entra, 'entrada'), m(f, '12:00', 'almuerzo'), m(f, '13:00', 'regreso'), m(f, sale, 'salida')];

describe('pon-4a: asistencia', () => {
  it('A1: arma la jornada sin el almuerzo y la guardia cuenta para el día en que empezó', () => {
    const [j] = armarJornadas(jornal('2026-12-07'));
    expect(j).toMatchObject({ fecha: '2026-12-07', completa: true });
    expect(j!.tramos.reduce((s, [a, b]) => s + b - a, 0)).toBe(480);
    const [g] = armarJornadas([m('2026-12-07', '19:00', 'entrada'), m('2026-12-08', '07:00', 'salida')]);
    expect(g).toMatchObject({ fecha: '2026-12-07', completa: true });
    expect(minutosNocturnosReales(g!.tramos, '21:00', '07:00')).toBe(600);
  });

  it('A2–A4: tardanza pasada la tolerancia, falta sin ausencia ni feriado e incompleta', () => {
    const r = calcularAsistencia({
      dias: rango('2026-12-07', '2026-12-11', { '2026-12-10': { ausencia: true } }), reglas: REGLAS, desde: '2026-12-07', hasta: '2026-12-11',
      marcas: [...jornal('2026-12-07'), ...jornal('2026-12-08', '08:25'), m('2026-12-11', '08:00', 'entrada')],
    });
    expect(r.tardanzas).toBe(1);
    expect(r.tarde_min).toBe(15);
    expect(r.faltas).toEqual(['2026-12-09']);
    expect(r.incompletas).toEqual(['2026-12-11']);
    expect(r.trabajados).toBe(2);
  });

  it('A5: extra por semana de lunes a domingo, 35 % hasta la hora 68 y 100 % después', () => {
    const dias = rango('2026-12-07', '2026-12-13');
    // 5 días de 9 h + sábado de 4 h = 49 h → 5 h extra al 35 %
    const marcas = ['07', '08', '09', '10', '11'].flatMap((d) => jornal(`2026-12-${d}`, '08:00', '18:00'));
    const r = calcularAsistencia({ dias, reglas: REGLAS, desde: '2026-12-07', hasta: '2026-12-13', marcas: [...marcas, m('2026-12-12', '08:00', 'entrada'), m('2026-12-12', '12:00', 'salida')] });
    expect(r.extra1_min).toBe(300);
    expect(r.extra2_min).toBe(0);
    // 5 días de 14 h = 70 h → 24 h al 35 % y 2 h al 100 %
    const largas = ['07', '08', '09', '10', '11'].flatMap((d) => [m(`2026-12-${d}`, '06:00', 'entrada'), m(`2026-12-${d}`, '20:00', 'salida')]);
    const r2 = calcularAsistencia({ dias, reglas: REGLAS, desde: '2026-12-07', hasta: '2026-12-13', marcas: largas });
    expect([r2.extra1_min, r2.extra2_min]).toEqual([24 * 60, 120]);
  });

  it('A5: la semana es del cierre que contiene su domingo', () => {
    expect(lunesDe('2026-12-16')).toBe('2026-12-14');
    const r = calcularAsistencia({ dias: rango('2026-11-30', '2026-12-15'), reglas: REGLAS, desde: '2026-12-01', hasta: '2026-12-15', marcas: [] });
    expect(r.semanas.map((s) => s.lunes)).toEqual(['2026-11-30', '2026-12-07']);
    expect(r.dias[0]!.fecha).toBe('2026-12-01');
  });

  it('A7 y A10: feriado y descanso trabajados aparte; sin turno no cuenta', () => {
    const r = calcularAsistencia({
      dias: rango('2026-12-07', '2026-12-13', { '2026-12-08': { feriado: true }, '2026-12-09': { jornada: null } }), reglas: REGLAS,
      desde: '2026-12-07', hasta: '2026-12-13',
      marcas: [...jornal('2026-12-08'), ...jornal('2026-12-09'), m('2026-12-13', '08:00', 'entrada'), m('2026-12-13', '12:00', 'salida')],
    });
    expect(r.especial_min).toBe(480 + 240);
    expect(r.dias.find((d) => d.fecha === '2026-12-09')).toMatchObject({ tipo: 'sin_turno', trabajado_min: 0, falta: false });
    expect(r.faltas).toEqual(['2026-12-07', '2026-12-10', '2026-12-11', '2026-12-12']);
  });

  it('A5–A7: las novedades valen la hora (diario ÷ 8) con su recargo; el nocturno es solo el recargo', () => {
    const hora = valorHora(23_830); // diario 1,000 → hora 125
    const p = propuestas({ extra1_min: 300, extra2_min: 0, nocturno_min: 120, especial_min: 480 }, hora,
      { recargo_extra1: 35, recargo_extra2: 100, recargo_nocturno: 15, recargo_feriado: 100 });
    expect(p).toEqual([
      { clave: 'horas_extra_35', cantidad: 5, tarifa: 168.75, monto: 843.75 },
      { clave: 'recargo_nocturno', cantidad: 2, tarifa: 18.75, monto: 37.5 },
      { clave: 'feriado_trabajado', cantidad: 8, tarifa: 125, monto: 1000 },
    ]);
  });

  it('A8: aviso del tope trimestral al 80 % y al llegar', () => {
    expect(avisoTope(63, 80)).toBeNull();
    expect(avisoTope(64, 80)).toBe('cerca');
    expect(avisoTope(80, 80)).toBe('pasado');
    expect(inicioTrimestre('2026-12-16')).toBe('2026-10-01');
    expect(inicioTrimestre('2026-02-03')).toBe('2026-01-01');
  });
});
