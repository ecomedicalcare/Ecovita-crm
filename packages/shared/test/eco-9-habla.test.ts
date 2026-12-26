import { describe, expect, it } from 'vitest';
import { CLAVES_RECORRIDO, PASOS_RECORRIDO, TOPE_FONEMAS, conNombre, dichoRecorrido, fichas, fonemas, huellaDicho, numeroEnPalabras, paraDecir, partirFrases } from '../src/index';

describe('eco-9 · cómo se dice', () => {
  it.each([[0, 'cero'], [16, 'dieciséis'], [21, 'veintiuno'], [31, 'treinta y uno'], [100, 'cien'], [101, 'ciento uno'], [500, 'quinientos'], [1000, 'mil'], [21_000, 'veintiún mil'], [1_000_000, 'un millón'], [2_345_678, 'dos millones trescientos cuarenta y cinco mil seiscientos setenta y ocho']])('%i', (n, t) => expect(numeroEnPalabras(n)).toBe(t));
  it('concuerda con lo que sigue', () => {
    expect(paraDecir('Hay 1 cita y 21 pacientes.')).toBe('Hay una cita y veintiún pacientes.');
    expect(paraDecir('Quedan 201 citas y 1 día.')).toBe('Quedan doscientas una citas y un día.');
  });
  it.each([
    ['RD$1,250.50', 'mil doscientos cincuenta pesos con cincuenta centavos'], ['US$10', 'diez dólares'], ['$1,000,000', 'un millón de pesos'], ['RD$1', 'un peso'], ['1,500 pesos', 'mil quinientos pesos'],
    ['18 %', 'dieciocho por ciento'], ['2.5 %', 'dos punto cinco por ciento'], ['a las 9:00 a. m.', 'a las nueve de la mañana.'], ['12:30 p. m. en punto', 'doce y media de la tarde en punto'], ['26/12/2026', 'veintiséis de diciembre de dos mil veintiséis'],
    ['el ITBIS del e-CF', 'el itebis del e ce efe'], ['un **e-NCF**', 'un e ene ce efe'], ['HILARIA', 'HILARIA'],
  ])('%s', (a, b) => expect(paraDecir(a)).toBe(b));
  it('no deja cifras sin decir en ningún recorrido, y cada frase cabe en la voz', () => {
    for (const k of CLAVES_RECORRIDO) for (const p of ['intro', ...PASOS_RECORRIDO[k].keys(), 'fin'] as const) {
      const d = paraDecir(dichoRecorrido(k, p)!);
      expect(d, `${k} ${p}`).not.toMatch(/\d|\$|«|\*/);
      for (const f of partirFrases(d)) expect(fichas(fonemas(f)).length, f).toBeLessThanOrEqual(TOPE_FONEMAS);
    }
  });
  it('un paso que no existe no se lee', () => expect(dichoRecorrido('agenda', 99)).toBeNull());
  it('parte por frases sin perder nada', () => {
    const t = `Hola. ${'una parte, '.repeat(40)}fin. ¿Seguimos?`;
    expect(partirFrases(t).join(' ')).toBe(t);
    expect(Math.max(...partirFrases(t).map((x) => x.length))).toBeLessThanOrEqual(220);
  });
  it('los fonemas siguen el español de América', () => {
    expect(fonemas('Hola')).toMatch(/ˈola/);
    expect(fonemas('cita')).toBe(fonemas('sita'));
    expect(fonemas('consultorio')).toMatch(/ˈo/);
  });
  it('la huella cambia con el texto y no con el equipo', () => {
    expect(huellaDicho('Hola')).toBe(huellaDicho('Hola'));
    expect(huellaDicho('Hola')).not.toBe(huellaDicho('hola'));
  });
});

describe('eco-9 · el nombre', () => {
  it('cambia solo la palabra «Eco»', () => {
    expect(conNombre('Pregúntale a Eco. Ecognia y la Ecografía siguen igual, dice Eco.', 'Aura')).toBe('Pregúntale a Aura. Ecognia y la Ecografía siguen igual, dice Aura.');
    expect(conNombre('Eco', '$&')).toBe('$&');
  });
});
