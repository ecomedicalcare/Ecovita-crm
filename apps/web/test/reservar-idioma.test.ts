import { describe, expect, it } from 'vitest';
import { ponerIdioma, t, hora } from '../src/modulos/reservar/idioma';
import { INGLES } from '../src/modulos/reservar/ingles';

describe('reserva en inglés', () => {
  it('en español deja el texto como está y cambia {x}', () => {
    ponerIdioma('es');
    expect(t('Termina a las {hora}', { hora: '9:40 a. m.' })).toBe('Termina a las 9:40 a. m.');
    expect(hora('13:30')).toBe('1:30 p. m.');
  });
  it('en inglés traduce por texto, por forma y línea por línea', () => {
    ponerIdioma('en');
    expect(t('Reservar cita')).toBe('Book appointment');
    expect(t('Debes agendar con al menos 2 día(s) de anticipación.')).toBe('You must book at least 2 day(s) in advance.');
    expect(t('Errores en el formulario:\n- Elija el sexo.')).toBe('Errors in the form:\n- Choose the sex.');
    expect(t('Texto sin traducir')).toBe('Texto sin traducir');
    expect(hora('13:30')).toBe('1:30 PM');
    ponerIdioma('es');
  });
  it('cada {x} del español sigue en el inglés', () => {
    for (const [es, en] of Object.entries(INGLES))
      expect((en.match(/\{\w+\}/g) ?? []).sort(), es).toEqual((es.match(/\{\w+\}/g) ?? []).sort());
  });
});
