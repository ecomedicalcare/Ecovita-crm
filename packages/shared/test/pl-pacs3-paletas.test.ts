import { describe, expect, it } from 'vitest';
import { paletaSchema } from '../src/index';

/** pl-pacs3: una paleta es un estilo de pieza con nombre; sin estilo no se guarda. */
describe('pl-pacs3 · paletas', () => {
  it('acepta un nombre y un estilo válido', () => {
    expect(paletaSchema.safeParse({ nombre: 'Ficha azul', estilo: { fondo: '#eff6ff' } }).success).toBe(true);
  });
  it('rechaza nombre corto, estilo vacío y colores escritos a mano', () => {
    expect(paletaSchema.safeParse({ nombre: 'F', estilo: { fondo: '#eff6ff' } }).success).toBe(false);
    expect(paletaSchema.safeParse({ nombre: 'Vacía', estilo: {} }).success).toBe(false);
    expect(paletaSchema.safeParse({ nombre: 'Mala', estilo: { fondo: 'red;x' } }).success).toBe(false);
    expect(paletaSchema.safeParse({ nombre: 'Extra', estilo: { fondo: '#eff6ff' }, otra: 1 }).success).toBe(false);
  });
});
