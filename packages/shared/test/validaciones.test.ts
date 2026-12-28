import { describe, expect, it } from 'vitest';
import { validarEmail, validarTelefono } from '../src/validaciones';

describe('validarTelefono (FRM-009)', () => {
  it('acepta teléfonos dominicanos con o sin código de país', () => {
    for (const t of ['8095551234', '809-555-1234', '(809) 555-1234', '+1 (829) 555-1234', '1 849 555 1234'])
      expect(validarTelefono(t), t).toBe(true);
  });
  it('rechaza símbolos sin dígitos, números cortos o largos y letras', () => {
    for (const t of ['((((((((((', '----------', '809-555', '1234567890123456', '809-ABC-1234', ''])
      expect(validarTelefono(t), t).toBe(false);
  });
});

describe('validarEmail', () => {
  it('pide usuario, arroba y dominio con punto', () => {
    expect(validarEmail('nombre@correo.com')).toBe(true);
    expect(validarEmail('nombre@correo')).toBe(false);
  });
});
