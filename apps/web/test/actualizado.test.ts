import { describe, expect, it } from 'vitest';
import { textoHace } from '../src/components/ecognia/hace';

describe('ui-3 D5: «Actualizado hace…»', () => {
  const ahora = Date.UTC(2026, 11, 11, 14, 0, 0);
  it('ahora, segundos y minutos', () => {
    expect(textoHace(ahora - 3_000, ahora)).toBe('Actualizado ahora');
    expect(textoHace(ahora - 40_000, ahora)).toBe('Actualizado hace 40 s');
    expect(textoHace(ahora - 5 * 60_000, ahora)).toBe('Actualizado hace 5 min');
  });
  it('pasada la hora da la hora del día', () => {
    expect(textoHace(ahora - 2 * 3_600_000, ahora)).toMatch(/^Actualizado a las /);
  });
});
