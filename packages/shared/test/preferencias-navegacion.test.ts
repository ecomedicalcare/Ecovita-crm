import { describe, expect, it } from 'vitest';
import { PREFERENCIAS_DEFECTO, sanearPreferencias } from '../src/preferencias';

// map-1 (plan-modo-aplicaciones.md): la forma de navegar se guarda por usuario y solo admite sus dos valores
describe('preferencia navegacion', () => {
  it('por defecto es el menú lateral', () => {
    expect(PREFERENCIAS_DEFECTO.navegacion).toBe('lateral');
    expect(sanearPreferencias({}).navegacion).toBe('lateral');
  });
  it('acepta la vista aplicaciones', () => {
    expect(sanearPreferencias({ navegacion: 'apps' }).navegacion).toBe('apps');
  });
  it('un valor desconocido vuelve al menú lateral', () => {
    expect(sanearPreferencias({ navegacion: 'flotante' }).navegacion).toBe('lateral');
  });
});
