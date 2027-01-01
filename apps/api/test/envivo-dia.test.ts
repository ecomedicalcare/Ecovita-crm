/** «En vivo» y Panel TV (1-ene-2027): cobros por hora frente a la semana pasada y las horas de la jornada sin huecos. */
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/pg', () => ({ sel: vi.fn(), uno: vi.fn() }));
import { porHora } from '../src/modulos/avisos/envivo-horas';
import { rellenarHoras } from '../src/modulos/tablero/dia';
import { cambioPct, porciento } from '@ecovita/shared';

describe('porHora', () => {
  const hoy = [{ ff: '2027-01-01 09:10:00', monto: 1000 }, { ff: '2027-01-01 09:50:00', monto: 500 }, { ff: '2027-01-01 14:00:00', monto: 200 }];
  const antes = [{ ff: '2026-12-25 09:05:00', monto: 800 }, { ff: '2026-12-25 16:30:00', monto: 3000 }];
  it('suma cada hora de hoy y de la semana pasada', () => {
    const r = porHora(hoy, antes, '15:00:00');
    expect(r.horas.find((h) => h.h === 9)).toEqual({ h: 9, hoy: 1500, antes: 800 });
    expect(r.horas[0]!.h).toBe(7);
    expect(r.horas.at(-1)!.h).toBe(18);
  });
  it('compara contra lo cobrado aquel día solo hasta esta misma hora', () => {
    expect(porHora(hoy, antes, '15:00:00').antes_a_esta_hora).toBe(800);
    expect(porHora(hoy, antes, '17:00:00').antes_a_esta_hora).toBe(3800);
  });
  it('estira la jornada si hubo cobros fuera de 7 a 18', () => {
    const r = porHora([{ ff: '2027-01-01 20:15:00', monto: 100 }], [], '21:00:00');
    expect(r.horas.at(-1)).toEqual({ h: 20, hoy: 100, antes: 0 });
  });
});

describe('rellenarHoras', () => {
  it('pone en cero las horas sin citas y conserva las que sí tienen', () => {
    const r = rellenarHoras([{ h: 10, citas: 3, atendidas: 1 }]);
    expect(r).toHaveLength(12);
    expect(r.find((h) => h.h === 10)).toEqual({ h: 10, citas: 3, atendidas: 1 });
    expect(r.find((h) => h.h === 8)).toEqual({ h: 8, citas: 0, atendidas: 0 });
  });
});

describe('cambioPct y porciento', () => {
  it('no inventa un cambio cuando antes no hubo nada', () => {
    expect(cambioPct(500, 0)).toBeNull();
    expect(cambioPct(150, 100)).toBe(50);
    expect(porciento(9, 22)).toBe(41);
    expect(porciento(3, 0)).toBe(0);
  });
});
