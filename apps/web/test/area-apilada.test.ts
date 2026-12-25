import { describe, expect, it } from 'vitest';
import { cfgAreaApilada, totalEn } from '../src/kit/graficas/areaApilada';

describe('ui-5: área apilada', () => {
  const series = [{ nombre: 'Recepción', valores: [10, 20] }, { nombre: 'Teléfono', valores: [5, 7] }, { nombre: 'En línea', valores: [1] }];
  const f = (v: number) => `${v} citas`;
  it('la primera parte rellena hasta el eje y las demás hasta la anterior, con el eje vertical apilado', () => {
    const c = cfgAreaApilada(['jul', 'ago'], series, ['#1a66d6', '#007f88', '#0a7f89'], f)!;
    expect(c.data.datasets.map((d) => d.fill)).toEqual(['origin', '-1', '-1']);
    expect(c.options?.scales?.y?.stacked).toBe(true);
    expect(c.data.datasets[0]!.backgroundColor).toBe('rgba(26,102,214,0.35)');
  });
  it('usa el color propio de la parte si lo trae y repite la paleta si faltan colores', () => {
    const c = cfgAreaApilada(['jul'], [{ nombre: 'A', valores: [1], color: '#ff0000' }, { nombre: 'B', valores: [2] }, { nombre: 'C', valores: [3] }], ['#00ff00', '#0000ff'], f)!;
    expect(c.data.datasets.map((d) => d.borderColor)).toEqual(['#ff0000', '#0000ff', '#00ff00']);
  });
  it('con la paleta del tema, la 3.ª serie (final del degradado) pasa al final', () => {
    const c = cfgAreaApilada(['jul'], series, ['#111111', '#222222', '#333333', '#444444'], f)!;
    expect(c.data.datasets.map((d) => d.borderColor)).toEqual(['#111111', '#222222', '#444444']);
  });
  it('sin etiquetas o sin partes deja el lienzo vacío', () => {
    expect(cfgAreaApilada([], series, ['#000'], f)).toBeNull();
    expect(cfgAreaApilada(['jul'], [], ['#000'], f)).toBeNull();
  });
  it('el total suma las partes y cuenta como 0 lo que falta', () => {
    expect(totalEn(series, 0)).toBe(16);
    expect(totalEn(series, 1)).toBe(27);
  });
});
