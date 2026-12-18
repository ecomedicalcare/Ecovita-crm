import { describe, expect, it } from 'vitest';
import { leerCodigo, rutaValidar, TIPOS_CON_DESCARGA } from '../src/validacion';

describe('qr-1 · código de /validar/:codigo', () => {
  it('arma la ruta con el prefijo del tipo', () => {
    expect(rutaValidar('indicacion', 'ab12')).toBe('/validar/IN-ab12');
    expect(rutaValidar('pacs', 'cd34')).toBe('/validar/PA-cd34');
    expect(rutaValidar('medico-legal', 'DL-2026-000123~ABC')).toBe('/validar/ML-DL-2026-000123~ABC');
  });
  it('lee el tipo y el token, también en minúsculas', () => {
    expect(leerCodigo('CE-0123abcd')).toEqual({ tipo: 'certificado', token: '0123abcd' });
    expect(leerCodigo('ev-ff00')).toEqual({ tipo: 'evaluacion', token: 'ff00' });
  });
  it('rechaza prefijos que no existen o un código vacío', () => {
    expect(leerCodigo('XX-123')).toBeNull();
    expect(leerCodigo('-')).toBeNull();
    expect(leerCodigo('IN-')).toBeNull();
  });
  it('solo receta/orden, certificado y PACS se descargan con el pase', () => {
    expect([...TIPOS_CON_DESCARGA].sort()).toEqual(['certificado', 'indicacion', 'pacs']);
  });
});
