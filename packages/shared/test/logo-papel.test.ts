import { describe, expect, it } from 'vitest';
import { PAPELES_LOGO, logoEnPapel } from '../src/configuracion';

describe('logoEnPapel (logo-2)', () => {
  it('respeta la medida configurada si cabe en el papel', () => {
    expect(logoEnPapel('carta', 22, 0)).toEqual({ ancho: 22, alto: 0 });
  });
  it('baja al tope de cada papel', () => {
    expect(logoEnPapel('t58', 60, 40)).toEqual({ ancho: 36, alto: 14 });
    expect(logoEnPapel('media', 55, 10)).toEqual({ ancho: 50, alto: 10 });
  });
  it('alto 0 sigue siendo automático y nunca da negativo', () => {
    expect(logoEnPapel('a5', -3, 0)).toEqual({ ancho: 0, alto: 0 });
  });
  it('cada tope cabe en el ancho imprimible del papel', () => {
    for (const [, ancho, maxAncho] of Object.values(PAPELES_LOGO)) expect(maxAncho).toBeLessThanOrEqual(ancho);
  });
});
