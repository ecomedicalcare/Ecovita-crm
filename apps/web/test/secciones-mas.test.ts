import { describe, expect, it } from 'vitest';
import { repartir } from '../src/kit/goo/secciones';

const P = (n: number) => Array.from({ length: n }, (_, i) => ({ valor: `s${i + 1}` }));
const valores = (xs: { valor: string }[]) => xs.map((x) => x.valor);

// app-7 P5 (Carlos, 13-dic-2026): con más de 8 secciones se ven 7 más «Más»
describe('repartir secciones', () => {
  it('con 8 o menos, o fuera de la rejilla, se ven todas', () => {
    expect(repartir(P(8), 's1', true).resto).toEqual([]);
    expect(repartir(P(12), 's1', false).visibles).toHaveLength(12);
  });
  it('con más de 8 se ven 7 y el resto va a «Más»', () => {
    const r = repartir(P(11), 's2', true);
    expect(valores(r.visibles)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's7']);
    expect(valores(r.resto)).toEqual(['s8', 's9', 's10', 's11']);
  });
  it('la activa escondida toma el lugar de la séptima', () => {
    const r = repartir(P(11), 's10', true);
    expect(valores(r.visibles)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's10']);
    expect(valores(r.resto)).toEqual(['s7', 's8', 's9', 's11']);
  });
});
