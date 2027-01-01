import { describe, expect, it, vi } from 'vitest';
import type { Sello } from '../src/modulos/avisos/sello-bitacora';

vi.mock('@/lib/pg', () => ({}));
vi.mock('../src/modulos/avisos/cola', () => ({ encolar: vi.fn() }));
const { cadenaRota, huellaDe } = await import('../src/modulos/avisos/sello-bitacora');

const sello = (hasta: string, anterior: string, contenido: string): Sello => {
  const s = { hasta, desde: null, filas: 2, anterior };
  return { ...s, huella: huellaDe(s, contenido) };
};

describe('sello de la bitácora', () => {
  it('la huella cambia si cambia el contenido, el número de filas o el sello anterior', () => {
    const s = { hasta: '2027-01-01', desde: null, filas: 2, anterior: 'x' }, h = huellaDe(s, 'abc');
    expect(huellaDe(s, 'abc')).toBe(h);
    expect(new Set([h, huellaDe(s, 'abd'), huellaDe({ ...s, filas: 1 }, 'abc'), huellaDe({ ...s, anterior: 'y' }, 'abc')]).size).toBe(4);
  });
  it('avisa del día en que se rompe la cadena', () => {
    const a = sello('2027-01-01', '', 'a'), b = sello('2027-01-02', a.huella, 'b'), c = sello('2027-01-03', b.huella, 'c');
    expect(cadenaRota([a, b, c])).toBeNull();
    expect(cadenaRota([a, c])).toBe('2027-01-03');
    expect(cadenaRota([sello('2027-01-01', '', 'otra'), b, c])).toBe('2027-01-02');
  });
});
