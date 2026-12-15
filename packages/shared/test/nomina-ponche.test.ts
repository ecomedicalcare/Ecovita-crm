import { describe, expect, it } from 'vitest';
import { configPoncheSchema, horasSemana, indiceDia, jornadaDe, minutosNocturnos, resumenTurno, turnoSchema, type DiaTurno } from '../src/nomina-ponche';

const dia = (entrada: string, h: number, almuerzo = 60): DiaTurno => ({ trabaja: true, entrada, duracion_min: h * 60, almuerzo_min: almuerzo });
const libre: DiaTurno = { trabaja: false, entrada: null, duracion_min: null, almuerzo_min: 0 };
const oficina = { tipo: 'fijo' as const, dias: [dia('08:00', 9), dia('08:00', 9), dia('08:00', 9), dia('08:00', 9), dia('08:00', 9), dia('08:00', 4, 0), libre] };

describe('ponche · turnos (pon-1)', () => {
  it('un turno fijo de oficina: 44 horas y resumen agrupado', () => {
    expect(horasSemana(oficina)).toBe(44);
    expect(resumenTurno(oficina)).toBe('Lun–Vie 08:00–17:00 · Sáb 08:00–12:00');
  });

  it('la guardia de 24 h cruza la medianoche y se resume', () => {
    const g = { tipo: 'guardia' as const, dias: [dia('07:00', 24, 60), libre, libre] };
    expect(jornadaDe(g.dias[0]!)).toMatchObject({ salida: '07:00', cruza: true, minutos: 23 * 60 });
    expect(resumenTurno(g)).toBe('Guardia de 24 h desde las 07:00 · descansa 2 días');
    expect(horasSemana(g)).toBe(53.67);
  });

  it('el día del ciclo se cuenta desde el inicio, también hacia atrás', () => {
    const g = { tipo: 'rotativo' as const, dias: [dia('07:00', 8), dia('07:00', 8), libre] };
    expect(indiceDia(g, '2026-12-01', '2026-12-01')).toBe(0);
    expect(indiceDia(g, '2026-12-01', '2026-12-05')).toBe(1);
    expect(indiceDia(g, '2026-12-01', '2026-11-30')).toBe(2);
    expect(indiceDia(oficina, '2026-12-01', '2026-12-13')).toBe(6); // domingo
  });

  it('minutos nocturnos con el horario de 21:00 a 07:00', () => {
    expect(minutosNocturnos(dia('19:00', 12), '21:00', '07:00')).toBe(600);
    expect(minutosNocturnos(dia('05:00', 8), '21:00', '07:00')).toBe(120);
    expect(minutosNocturnos(dia('08:00', 9), '21:00', '07:00')).toBe(0);
  });

  it('el esquema exige el día de descanso, 7 días en el fijo y almuerzo menor que la jornada', () => {
    const r = (x: unknown) => turnoSchema.safeParse(x);
    expect(r({ nombre: 'Oficina', ...oficina }).success).toBe(true);
    expect(r({ nombre: 'Sin descanso', tipo: 'fijo', dias: Array(7).fill(dia('08:00', 8)) }).error?.issues[0]?.message).toMatch(/descanso/);
    expect(r({ nombre: 'Corto', tipo: 'fijo', dias: [dia('08:00', 8), libre] }).error?.issues[0]?.message).toMatch(/7 días/);
    expect(r({ nombre: 'Raro', tipo: 'rotativo', dias: [dia('08:00', 1, 90), libre] }).error?.issues[0]?.message).toMatch(/almuerzo/);
  });

  it('las reglas piden el segundo tramo de horas extra después de la jornada', () => {
    const base = { tolerancia_min: 10, nocturno_desde: '21:00', nocturno_hasta: '07:00', recargo_nocturno: 15, horas_semana: 44, horas_tramo1: 68,
      recargo_extra1: 35, recargo_extra2: 100, tope_trimestre: 80, recargo_feriado: 100 };
    expect(configPoncheSchema.safeParse(base).success).toBe(true);
    expect(configPoncheSchema.safeParse({ ...base, horas_tramo1: 40 }).success).toBe(false);
  });
});
