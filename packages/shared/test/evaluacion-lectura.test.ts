/** «Extraer datos» de laboratorio: cada análisis toma su propio valor. Textos ficticios. */
import { describe, expect, it } from 'vitest';
import { leerTexto } from '../src/index';

const lab = (t: string) => leerTexto('laboratorio', t).lab ?? {};

describe('evaluación · lectura de laboratorio', () => {
  it('varios análisis en una línea: cada uno con el número que le sigue', () => {
    expect(lab('Glicemia 130 mg/dL  Hemoglobina 13.5 g/dL Creatinina 0.9')).toEqual({ glicemia: 130, hemoglobina: 13.5, creatinina: 0.9 });
  });
  it('un análisis por línea, con su rango de referencia al lado', () => {
    expect(lab('GLUCOSA EN AYUNAS   98   mg/dL   70 - 100\nCREATININA 1.1 mg/dL 0.7 - 1.3')).toEqual({ glicemia: 98, creatinina: 1.1 });
  });
  it('sin resultado no toma el del análisis siguiente', () => {
    expect(lab('Creatinina: pendiente  Hemoglobina 13.5')).toEqual({ hemoglobina: 13.5 });
  });
  it('la unidad ×10³ no es el resultado', () => {
    expect(lab('Leucocitos (x10^3/uL) 7.5')).toEqual({ leucocitos: 7500 });
    expect(lab('Leucocitos 7.5 x10³/µL')).toEqual({ leucocitos: 7500 });
  });
  it('un valor imposible no se cambia por el del rango de referencia', () => {
    expect(lab('Creatinina 9000 mg/dL 0.7 - 1.3')).toEqual({});
  });
});
