import { describe, expect, it } from 'vitest';
import { mascaraDocumento, mascaraTel, nacionalidadSegunSexo, sexoPorNombre } from '../src/index';

describe('máscaras del paciente (30-dic-2026)', () => {
  it('pone los guiones de la cédula mientras se escribe', () => {
    expect(mascaraDocumento('001')).toBe('001');
    expect(mascaraDocumento('0011')).toBe('001-1');
    expect(mascaraDocumento('00112345678')).toBe('001-1234567-8');
    expect(mascaraDocumento('001-1234567-8')).toBe('001-1234567-8');
  });
  it('respeta el pasaporte', () => {
    expect(mascaraDocumento('RD1234567')).toBe('RD1234567');
    expect(mascaraDocumento('123456789012')).toBe('123456789012');
  });
  it('pone los guiones del teléfono', () => {
    expect(mascaraTel('8095550000')).toBe('809-555-0000');
    expect(mascaraTel('+1 809 555 0000')).toBe('+1 809 555 0000');
  });
});

describe('sexo por el nombre', () => {
  it.each([
    ['María José', 'F'], ['José María', 'M'], ['Carmen', 'F'], ['Rocío', 'F'], ['Juan Carlos', 'M'], ['Pedro', 'M'],
    ['Ana', 'F'], ['Luis', 'M'], ['Darlin', ''], ['', ''], ['A', ''],
  ])('%s → %s', (n, s) => expect(sexoPorNombre(n)).toBe(s));
});

describe('nacionalidad según el sexo, en los dos sentidos', () => {
  it.each([
    ['Dominicana', 'M', 'Dominicano'], ['Dominicano', 'F', 'Dominicana'], ['Española', 'M', 'Español'], ['Español', 'F', 'Española'],
    ['Francesa', 'M', 'Francés'], ['Inglés', 'F', 'Inglesa'], ['Estadounidense', 'M', 'Estadounidense'], ['Belga', 'M', 'Belga'],
    ['Dominicana', '', 'Dominicana'], ['Dominicano', 'Otro', 'Dominicano'],
  ])('%s + %s → %s', (n, s, r) => expect(nacionalidadSegunSexo(n, s)).toBe(r));
});
