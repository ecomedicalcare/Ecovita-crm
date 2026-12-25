import { describe, expect, it } from 'vitest';
import { edadMenor, revisarVitales, vitalesAnormales } from '../src/index';

describe('nota de evolución: signos vitales', () => {
  it('lo imposible se dice con su campo (antes se borraba al guardar)', () => {
    expect(revisarVitales({ temperatura: 380, spo2: '98', fc: '' })).toEqual([{ campo: 'temperatura', mensaje: 'Temperatura: 380 está fuera de lo posible (30 a 45 °C).' }]);
    expect(revisarVitales({ dolor_eva: 11 })[0]!.mensaje).toBe('Dolor (EVA 0–10): 11 está fuera de lo posible (0 a 10).');
    expect(revisarVitales({ fc: 'x' })).toHaveLength(1);
    expect(revisarVitales({ dolor_eva: 0, ta_sistolica: 300 })).toEqual([]);
  });
  it('la presión a medias se guarda en borrador, pero no se firma', () => {
    expect(revisarVitales({ ta_sistolica: 120 })).toEqual([]);
    expect(revisarVitales({ ta_sistolica: 120 }, true)[0]).toEqual({ campo: 'ta_diastolica', mensaje: 'Falta la presión diastólica: complétala o borra la otra.' });
    expect(revisarVitales({ ta_sistolica: 80, ta_diastolica: 120 }, true)[0]!.campo).toBe('ta_sistolica');
    expect(revisarVitales({ ta_sistolica: 120, ta_diastolica: 80 }, true)).toEqual([]);
  });
  it('lo anormal se lee antes de firmar', () => {
    expect(vitalesAnormales({ temperatura: '39.8', fc: 72, peso: 200, ta_sistolica: 145 })).toEqual(['TA sistólica 145 mmHg (hipertensión grado 2)', 'Temperatura 39.8 °C (fiebre alta)']);
  });
  it('reconoce a un menor por su edad escrita', () => {
    expect(['9 años', '1 año', '8 meses', '1 mes', '12 días', '17 años'].every(edadMenor)).toBe(true);
    expect(['18 años', '54 años', ''].some(edadMenor)).toBe(false);
  });
});
