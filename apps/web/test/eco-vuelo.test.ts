/** eco-15 · El vuelo de la esfera: sale y llega exacto, y nunca se posa fuera de la pantalla ni encima de lo que enseña. */
import { describe, expect, it } from 'vitest';
import { curva, juntoA } from '../src/marco/eco/vuelo';

const caja = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });
const casa = { x: 900, y: 700, r: 20 }, pantalla = { ancho: 1000, alto: 800 };

describe('curva', () => {
  it('empieza y termina donde debe, y por el camino sube', () => {
    const a = { x: 100, y: 400, r: 150 }, b = { x: 800, y: 400, r: 16 };
    expect(curva(a, b, 0)).toEqual(a);
    expect(curva(a, b, 1)).toEqual(b);
    expect(curva(a, b, 0.5).y).toBeLessThan(400);
  });
});
describe('juntoA', () => {
  it('se posa al lado, dentro de la pantalla y sin tapar', () => {
    for (const c of [caja(300, 100, 200, 60), caja(10, 100, 200, 60), caja(0, 300, 1000, 200)]) {
      const p = juntoA(c, pantalla, casa);
      expect(p.x - p.r).toBeGreaterThanOrEqual(0);
      expect(p.x + p.r).toBeLessThanOrEqual(1000);
      expect(p.x + p.r <= c.left || p.x - p.r >= c.right || p.y + p.r <= c.top).toBe(true);
    }
  });
  it('si enseña su propio botón, entra en él', () => expect(juntoA(caja(870, 670, 60, 60), pantalla, casa)).toMatchObject({ x: 900, y: 700 }));
});
