import { describe, expect, it } from 'vitest';
import { compatibles, emparejarMapeos, sistemasDelMapa, type LineaVascular } from '../src/pacs/mapeo-pareo';

const dop = (id: number, sistema: LineaVascular['sistema'], region: LineaVascular['doppler'] = 'mi'): LineaVascular => ({ id, mapeo: null, doppler: region, sistema });
const map = (id: number, sistema: LineaVascular['sistema'], region: LineaVascular['mapeo'] = 'mi', cant = 1): LineaVascular => ({ id, mapeo: region, doppler: null, sistema, cant });

describe('map-6 · el mapeo va con su Doppler', () => {
  it('los cuatro servicios: cada mapeo con el Doppler de su sistema, sin importar el orden', () => {
    const r = emparejarMapeos([map(3, 'venoso'), dop(1, 'arterial'), map(4, 'arterial'), dop(2, 'venoso')]);
    expect(r.pares).toEqual([{ mapeo: 3, doppler: 2 }, { mapeo: 4, doppler: 1 }]);
    expect(r.sueltos).toEqual([]);
  });
  it('el mapeo sin su Doppler queda suelto', () => {
    expect(emparejarMapeos([dop(1, 'venoso'), map(2, 'arterial')]).sueltos).toEqual([2]);
    expect(emparejarMapeos([map(2, 'venoso')]).sueltos).toEqual([2]);
  });
  it('otra región no sirve', () => {
    expect(emparejarMapeos([dop(1, 'venoso', 'ms'), map(2, 'venoso', 'mi')]).sueltos).toEqual([2]);
  });
  it('un Doppler lleva un solo mapeo; dos unidades piden dos Doppler', () => {
    expect(emparejarMapeos([dop(1, 'venoso'), map(2, 'venoso', 'mi', 2)])).toEqual({ pares: [{ mapeo: 2, doppler: 1 }], sueltos: [2] });
  });
  it('«ambos» y sin sistema son compatibles; se prefiere el exacto', () => {
    expect(compatibles('ambos', 'venoso')).toBe(true);
    expect(compatibles(null, 'arterial')).toBe(true);
    expect(compatibles('arterial', 'venoso')).toBe(false);
    expect(emparejarMapeos([dop(1, 'ambos'), dop(2, 'venoso'), map(3, 'venoso')]).pares).toEqual([{ mapeo: 3, doppler: 2 }]);
  });
  it('los sistemas con que empieza el mapa', () => {
    expect(sistemasDelMapa('venoso', 'ambos')).toEqual(['venoso']);
    expect(sistemasDelMapa('ambos', null)).toEqual(['venoso', 'arterial']);
    expect(sistemasDelMapa(null, 'arterial')).toEqual(['arterial']);
    expect(sistemasDelMapa(null, null)).toBeNull();
  });
});
