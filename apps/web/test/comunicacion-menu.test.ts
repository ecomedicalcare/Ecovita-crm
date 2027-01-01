import { MODULOS_MENU_ECOGNIA, SECCIONES_MENU_ECOGNIA } from '@ecovita/shared';
import { describe, expect, it } from 'vitest';

/** Comunicación, ronda 2: cambia el nombre y la ruta, no la clave ni quién entra. */
describe('menú Comunicación', () => {
  const m = MODULOS_MENU_ECOGNIA.find((x) => x.k === 'conversaciones')!;
  it('conserva la clave y el permiso, y reconoce la ruta nueva y la vieja', () => {
    expect(m).toMatchObject({ l: 'Comunicación', u: 'comunicacion', p: 'puede_atender_conversaciones' });
    expect(m.act).toEqual(expect.arrayContaining(['comunicacion', 'conversaciones']));
  });
  it('es una sola entrada, en Operaciones', () => {
    expect(SECCIONES_MENU_ECOGNIA.filter((s) => s.items.includes('conversaciones')).map((s) => s.t)).toEqual(['Operaciones']);
    expect(MODULOS_MENU_ECOGNIA.filter((x) => x.l === 'Conversaciones')).toHaveLength(0);
  });
});
