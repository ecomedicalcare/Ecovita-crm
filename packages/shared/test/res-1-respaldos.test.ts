/** res-1 · Qué respaldos se quedan (7 diarios, 4 semanales, 12 mensuales) y cuándo toca el del día. */
import { describe, expect, it } from 'vitest';
import { respaldosQueSobran, tocaRespaldo } from '../src/respaldos';

const DIA = 86_400_000, ahora = new Date('2026-12-28T07:00:00Z'); // lunes 3 a. m. en Santo Domingo
const hace = (dias: number, id = dias + 1, tipo: 'auto' | 'manual' = 'auto') => ({ id, tipo, creado_en: new Date(ahora.getTime() - dias * DIA).toISOString() });
const quedan = (l: ReturnType<typeof hace>[]) => {
  const fuera = new Set(respaldosQueSobran(l, ahora));
  return l.filter((r) => !fuera.has(r.id)).map((r) => r.creado_en.slice(0, 10));
};

describe('res-1: regla 7/4/12', () => {
  it('un año y medio de respaldos diarios se queda en 7 días, 4 semanas y 12 meses', () => {
    const q = quedan(Array.from({ length: 540 }, (_, i) => hace(i)));
    expect(q.slice(0, 7)).toEqual(['2026-12-28', '2026-12-27', '2026-12-26', '2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22']);
    expect(q).toContain('2026-12-20'); // el domingo que cierra una semana anterior
    expect(q).toContain('2026-12-13');
    expect(q.filter((f) => f < '2026-12')).toEqual(['2026-11-30', '2026-10-31', '2026-09-30', '2026-08-31', '2026-07-31', '2026-06-30', '2026-05-31', '2026-04-30', '2026-03-31', '2026-02-28', '2026-01-31']);
  });
  it('del mismo día queda el más nuevo', () => {
    expect(respaldosQueSobran([hace(0, 1), { ...hace(0, 2), creado_en: '2026-12-28T06:00:00Z' }], ahora)).toEqual([2]);
  });
  it('si el respaldo dejó de correr, lo viejo no se borra', () => {
    expect(respaldosQueSobran([hace(200), hace(201), hace(202)], ahora)).toEqual([]);
  });
  it('los hechos a mano se guardan 30 días aunque haya otro más nuevo ese día', () => {
    expect(respaldosQueSobran([hace(20, 1), { ...hace(20, 2, 'manual'), creado_en: hace(20).creado_en.replace('07:', '06:') }], ahora)).toEqual([]);
  });
  it('el día se cuenta en Santo Domingo: las 11 p. m. del 27 no son el 28', () => {
    expect(respaldosQueSobran([{ id: 1, tipo: 'auto', creado_en: '2026-12-28T07:00:00Z' }, { id: 2, tipo: 'auto', creado_en: '2026-12-28T03:00:00Z' }], ahora)).toEqual([]);
  });
});

describe('res-1: cuándo toca', () => {
  const alas = (utc: string) => new Date(`2026-12-28T${utc}:00Z`);
  it('desde las 2 a. m., una vez al día y con 3 intentos como mucho', () => {
    expect(tocaRespaldo({ listos: 0, errores: 0 }, alas('05:59'))).toBe(false);
    expect(tocaRespaldo({ listos: 0, errores: 0 }, alas('06:00'))).toBe(true);
    expect(tocaRespaldo({ listos: 1, errores: 0 }, alas('12:00'))).toBe(false);
    expect(tocaRespaldo({ listos: 0, errores: 2 }, alas('12:00'))).toBe(true);
    expect(tocaRespaldo({ listos: 0, errores: 3 }, alas('12:00'))).toBe(false);
  });
});
