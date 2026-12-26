/** Hallazgo (módulo 13): cubreTarifa no usa redondear2, el redondeo único de Ecognia; la media centésima baja. */
import { describe, expect, it } from 'vitest';
import { cubreTarifa } from '../src/seguros';
import { redondear2 } from '../src/ventas';

describe('cubreTarifa redondea como redondear2 (mitad hacia arriba)', () => {
  it('2.5 % de 169 = 4.225 → 4.23', () => expect(cubreTarifa(169, { tipo: 'porcentaje', valor: 2.5 })).toBe(4.23));
  it('7.5 % de 111 = 8.325 → 8.33', () => expect(cubreTarifa(111, { tipo: 'porcentaje', valor: 7.5 })).toBe(8.33));
  it('22.5 % de 143 = 32.175 → 32.18', () => expect(cubreTarifa(143, { tipo: 'porcentaje', valor: 22.5 })).toBe(32.18));
  it('igual que redondear2 en todo el rango', () => {
    for (let p = 100; p <= 2000; p += 7) for (const v of [2.5, 7.5, 12.5, 17.5, 22.5])
      expect(cubreTarifa(p, { tipo: 'porcentaje', valor: v })).toBe(Math.min(p, redondear2((p * v) / 100)));
  });
});
