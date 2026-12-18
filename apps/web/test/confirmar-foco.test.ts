import { describe, expect, it } from 'vitest';
import { debeDevolverFoco } from '../src/kit/confirmar/foco';

/** El foco vuelve a quien lo tenía solo si nadie lo tomó mientras se cerraba la confirmación (CI #478). */
describe('confirmar: devolver el foco al cerrar', () => {
  const cuerpo = { id: 'body' } as unknown as Element;
  const dentro = { id: 'boton-cancelar' } as unknown as Element;
  const caja = { contains: (n: Node | null) => n === (dentro as unknown as Node) } as unknown as Node;
  it('lo devuelve si el foco quedó en la ventana o en el cuerpo', () => {
    expect(debeDevolverFoco(dentro, caja, cuerpo)).toBe(true);
    expect(debeDevolverFoco(cuerpo, caja, cuerpo)).toBe(true);
    expect(debeDevolverFoco(null, caja, cuerpo)).toBe(true);
  });
  it('no se lo quita a un campo que el usuario ya eligió', () => {
    const editor = { id: 'editor' } as unknown as Element;
    expect(debeDevolverFoco(editor, caja, cuerpo)).toBe(false);
  });
});
