/**
 * Historia clínica · lo puro de shared (docs/modulos/historia_clinica.md, «signos con banderas, IMC»): catálogo de signos
 * vitales, IMC con sus topes y redondeo, su categoría y la bandera alto / bajo / ok de cada signo. Valores ficticios.
 */
import { describe, expect, it } from 'vitest';
import { CLAVES_SIGNOS, SIGNOS, banderaSigno, categoriaImc, imc, type ClaveSigno } from '../src/index';

describe('SIGNOS: el catálogo es coherente', () => {
  it('tiene los 10 signos de la consulta, en el orden del formulario', () => {
    expect(CLAVES_SIGNOS).toEqual(['presion_sistolica', 'presion_diastolica', 'frecuencia_cardiaca', 'frecuencia_resp', 'temperatura', 'saturacion_o2',
      'peso', 'talla', 'glucosa', 'perimetro_abdominal']);
  });
  it.each(CLAVES_SIGNOS)('%s: mínimo < máximo, rango normal dentro de lo aceptado y 0 o 1 decimal', (k) => {
    const [etiqueta, unidad, min, max, bajo, alto, dec] = SIGNOS[k];
    expect(etiqueta.length).toBeGreaterThan(0);
    expect(unidad.length).toBeGreaterThan(0);
    expect(min).toBeLessThan(max);
    expect([0, 1]).toContain(dec);
    // O tiene los dos extremos del rango normal o ninguno
    expect(bajo === null).toBe(alto === null);
    if (bajo !== null && alto !== null) {
      expect(bajo).toBeLessThanOrEqual(alto);
      expect(bajo).toBeGreaterThanOrEqual(min);
      expect(alto).toBeLessThanOrEqual(max);
    }
  });
  it('peso, talla y perímetro abdominal no tienen rango normal (no llevan bandera)', () => {
    for (const k of ['peso', 'talla', 'perimetro_abdominal'] as ClaveSigno[]) expect([SIGNOS[k][4], SIGNOS[k][5]]).toEqual([null, null]);
  });
  it('la diastólica nunca acepta más que la sistólica', () => {
    expect(SIGNOS.presion_diastolica[3]).toBeLessThan(SIGNOS.presion_sistolica[3]);
    expect(SIGNOS.presion_diastolica[5]!).toBeLessThan(SIGNOS.presion_sistolica[4]!);
  });
});

describe('imc: peso en kg y talla en cm', () => {
  it('caso normal, redondeado a un decimal', () => {
    expect(imc(70, 175)).toBe(22.9); // 22.857…
    expect(imc(80, 180)).toBe(24.7); // 24.691…
    expect(imc(100, 200)).toBe(25);
  });
  it('redondea al decimal más cercano', () => {
    // 65 / 1.6² = 25.390625 → 25.4 ; 50 / 1.6² = 19.53125 → 19.5
    expect(imc(65, 160)).toBe(25.4);
    expect(imc(50, 160)).toBe(19.5);
  });
  it('sin peso o sin talla no hay IMC', () => {
    expect(imc(null, 170)).toBeNull();
    expect(imc(70, null)).toBeNull();
    expect(imc(undefined, undefined)).toBeNull();
    expect(imc(0, 170)).toBeNull();
    expect(imc(70, 0)).toBeNull();
  });
  it('peso negativo o talla menor de 30 cm no se acepta', () => {
    expect(imc(-70, 170)).toBeNull();
    expect(imc(70, -170)).toBeNull();
    expect(imc(2, 29.9)).toBeNull();
    expect(imc(0.9, 30)).toBe(10); // 30 cm es el mínimo que sí se acepta
  });
  it('fuera de 5–120 es un error de captura y no se acepta', () => {
    expect(imc(0.3, 30)).toBeNull(); // 3.3
    expect(imc(400, 150)).toBeNull(); // 177.8
    expect(imc(30, 250)).toBeNull(); // 4.8
    expect(imc(0.45, 30)).toBeNull(); // exactamente 5: el tope es estricto
    expect(imc(10.8, 30)).toBeNull(); // exactamente 120: el tope es estricto
    expect(imc(0.46, 30)).toBe(5.1);
    expect(imc(10.79, 30)).toBe(119.9);
  });
});

describe('categoriaImc: cortes de la OMS', () => {
  it.each([
    [18.4, 'Bajo peso', 'warn'], [18.5, 'Normal', 'ok'], [24.9, 'Normal', 'ok'], [25, 'Sobrepeso', 'warn'], [29.9, 'Sobrepeso', 'warn'],
    [30, 'Obesidad I', 'danger'], [34.9, 'Obesidad I', 'danger'], [35, 'Obesidad II', 'danger'], [39.9, 'Obesidad II', 'danger'],
    [40, 'Obesidad III', 'danger'], [80, 'Obesidad III', 'danger'],
  ] as const)('%s → %s', (v, txt, tono) => {
    expect(categoriaImc(v)).toEqual([txt, tono]);
  });
  it('sin IMC no hay categoría', () => {
    expect(categoriaImc(null)).toEqual(['', '']);
    expect(categoriaImc(undefined)).toEqual(['', '']);
  });
  it('se encadena con imc()', () => {
    expect(categoriaImc(imc(70, 175))).toEqual(['Normal', 'ok']);
    expect(categoriaImc(imc(400, 150))).toEqual(['', '']);
  });
});

describe('banderaSigno: alto / bajo / ok según el rango normal', () => {
  it('presión arterial con ACC/AHA 2017 (N5, Carlos 25-dic-2026): normal de 90 a 119 y de 60 a 79', () => {
    expect(banderaSigno('presion_sistolica', 90)).toBe('ok');
    expect(banderaSigno('presion_sistolica', 119)).toBe('ok');
    expect(banderaSigno('presion_sistolica', 120)).toBe('alto');
    expect(banderaSigno('presion_sistolica', 89)).toBe('bajo');
    expect(banderaSigno('presion_diastolica', 60)).toBe('ok');
    expect(banderaSigno('presion_diastolica', 79)).toBe('ok');
    expect(banderaSigno('presion_diastolica', 80)).toBe('alto');
    expect(banderaSigno('presion_diastolica', 59)).toBe('bajo');
  });
  it('temperatura con decimales', () => {
    expect(banderaSigno('temperatura', 36)).toBe('ok');
    expect(banderaSigno('temperatura', 37.2)).toBe('ok');
    expect(banderaSigno('temperatura', 37.3)).toBe('alto');
    expect(banderaSigno('temperatura', 35.9)).toBe('bajo');
  });
  it('saturación al 100 % es normal; glucosa y frecuencias', () => {
    expect(banderaSigno('saturacion_o2', 100)).toBe('ok');
    expect(banderaSigno('saturacion_o2', 94)).toBe('bajo');
    expect(banderaSigno('glucosa', 99)).toBe('ok');
    expect(banderaSigno('glucosa', 100)).toBe('alto');
    expect(banderaSigno('frecuencia_cardiaca', 101)).toBe('alto');
    expect(banderaSigno('frecuencia_resp', 11)).toBe('bajo');
  });
  it('cero es un valor (bajo), no «sin dato»', () => {
    expect(banderaSigno('frecuencia_cardiaca', 0)).toBe('bajo');
  });
  it('sin valor o sin rango normal no hay bandera', () => {
    expect(banderaSigno('presion_sistolica', null)).toBe('');
    expect(banderaSigno('presion_sistolica', undefined)).toBe('');
    expect(banderaSigno('peso', 300)).toBe('');
    expect(banderaSigno('talla', 10)).toBe('');
    expect(banderaSigno('perimetro_abdominal', 120)).toBe('');
  });
});
