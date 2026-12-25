/** BTN-001 (Inicio M7): el nombre del PNG de una gráfica, sin acentos, para que no baje como «download». */
import { describe, expect, it } from 'vitest';
import { nombreArchivo } from '../src/kit/graficas/imagen';

describe('nombreArchivo', () => {
  it('quita acentos y espacios', () => expect(nombreArchivo('citas-por-día')).toBe('citas-por-dia'));
  it('cambia signos por guiones', () => expect(nombreArchivo('Mapa de calor · año')).toBe('Mapa-de-calor-ano'));
  it('nunca queda vacío', () => expect(nombreArchivo('···')).toBe('grafica'));
});
