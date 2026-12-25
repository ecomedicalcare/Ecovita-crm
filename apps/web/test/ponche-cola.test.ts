import { describe, expect, it } from 'vitest';
import { esSinInternet } from '../src/modulos/ponchar/sinInternet';

class ErrorApi extends Error { constructor(public readonly status: number, m: string, public readonly codigo?: string) { super(m); } }

// BTN-002 (16-dic-2026): api() avisa la falta de red con ErrorApi(0, 'red'); antes eso no se tomaba como «sin internet» y la marca se perdía
describe('ponche · marca sin internet', () => {
  it('la falta de red y el tiempo agotado guardan la marca en el teléfono', () => {
    expect(esSinInternet(new ErrorApi(0, 'No hay conexión', 'red'))).toBe(true);
    expect(esSinInternet(new ErrorApi(408, 'Tardó', 'tiempo'))).toBe(true);
    expect(esSinInternet(new TypeError('Failed to fetch'))).toBe(true);
  });
  it('un rechazo de la API no se guarda: se muestra', () => {
    expect(esSinInternet(new ErrorApi(409, 'Ahora toca marcar: Entrada.', 'tipo'))).toBe(false);
    expect(esSinInternet(new ErrorApi(403, 'Fuera de la sede', 'geocerca'))).toBe(false);
  });
});
