import { describe, expect, it } from 'vitest';
import { ordenar } from '../src/kit/menuOrden';

const t = (xs: ReturnType<typeof ordenar>) => xs.map((x) => (x === '-' ? '-' : x.txt));

describe('ui-4 D5: orden del menú ⋯', () => {
  it('la peligrosa va al final, separada por una línea', () => {
    expect(t(ordenar([{ txt: 'Borrar', danger: true }, { txt: 'Editar' }, { txt: 'Imprimir' }]))).toEqual([
      'Editar',
      'Imprimir',
      '-',
      'Borrar',
    ]);
  });
  it('quita líneas al principio, al final y dobles, y los huecos (null, false)', () => {
    expect(t(ordenar(['-', { txt: 'A' }, '-', null, '-', false, { txt: 'B' }, '-']))).toEqual(['A', '-', 'B']);
  });
  it('sin peligrosas conserva el orden', () => {
    expect(t(ordenar([{ txt: 'A' }, '-', { txt: 'B' }]))).toEqual(['A', '-', 'B']);
  });
  it('solo peligrosas: sin línea delante', () => {
    expect(t(ordenar([{ txt: 'X', danger: true }]))).toEqual(['X']);
  });
});
