import { describe, expect, it } from 'vitest';
import { claseApp } from '../src/marco/apps/colores';

describe('claseApp (color propio de cada módulo)', () => {
  it('da la clase del módulo, con guiones', () => {
    expect(claseApp('agenda')).toBe('app-agenda');
    expect(claseApp('historia_clinica')).toBe('app-historia-clinica');
  });
  it('las áreas de Configuración toman el color de Configuración', () => {
    expect(claseApp('cfg_empresa')).toBe('app-configuracion');
  });
  it('un módulo sin color propio queda con el acento', () => {
    expect(claseApp('modulo_nuevo')).toBe('');
  });
});
