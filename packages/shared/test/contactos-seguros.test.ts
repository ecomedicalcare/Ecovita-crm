/** Módulo 13 (Contactos y Seguros ARS): RNC y cédula con su dígito verificador, y la cobertura de una tarifa de ARS. */
import { describe, expect, it } from 'vitest';
import { documentoFiscal, rncValido } from '../src/finanzas-contactos';
import { cubreTarifa } from '../src/seguros';

describe('rncValido (pesos 7 9 8 6 5 4 3 2, módulo 11)', () => {
  it('acepta RNC con su dígito correcto, con o sin guiones', () => {
    expect(rncValido('131234569')).toBe(true);
    expect(rncValido('1-31-23456-9')).toBe(true);
    expect(rncValido('101000007')).toBe(true);
    expect(rncValido('401123452')).toBe(true);
  });
  it('rechaza el dígito equivocado y largos distintos de 9', () => {
    expect(rncValido('131234560')).toBe(false);
    expect(rncValido('13123456')).toBe(false);
    expect(rncValido('1312345690')).toBe(false);
    expect(rncValido('')).toBe(false);
  });
});

describe('documentoFiscal', () => {
  it('vacío o solo símbolos: nada que validar, sin error', () => {
    expect(documentoFiscal('')).toEqual({ tipo: null, ok: true, formato: '', motivo: '' });
    expect(documentoFiscal(' - ')).toEqual({ tipo: null, ok: true, formato: '', motivo: '' });
  });
  it('9 dígitos es RNC con formato X-XX-XXXXX-X', () => {
    expect(documentoFiscal('131234569')).toEqual({ tipo: 'rnc', ok: true, formato: '1-31-23456-9', motivo: '' });
  });
  it('RNC con dígito malo da el motivo', () => {
    const r = documentoFiscal('131-23456-0');
    expect(r.tipo).toBe('rnc');
    expect(r.ok).toBe(false);
    expect(r.formato).toBe('1-31-23456-0');
    expect(r.motivo).toMatch(/RNC no coincide/);
  });
  it('11 dígitos es cédula con formato XXX-XXXXXXX-X', () => {
    expect(documentoFiscal('00100000009')).toEqual({ tipo: 'cedula', ok: true, formato: '001-0000000-9', motivo: '' });
    expect(documentoFiscal('001-0000000-9').ok).toBe(true);
  });
  it('cédula con dígito malo da el motivo', () => {
    const r = documentoFiscal('00100000001');
    expect(r).toMatchObject({ tipo: 'cedula', ok: false, formato: '001-0000000-1' });
    expect(r.motivo).toMatch(/cédula no coincide/);
  });
  it('otros largos: ni RNC ni cédula', () => {
    for (const v of ['12345', '1234567890', '123456789012']) {
      const r = documentoFiscal(v);
      expect(r.tipo).toBeNull();
      expect(r.ok).toBe(false);
      expect(r.formato).toBe(v);
      expect(r.motivo).toBe('Un RNC tiene 9 dígitos y una cédula 11');
    }
  });
});

describe('cubreTarifa (lo que cubre la ARS de un estudio)', () => {
  it('sin tipo o sin valor no cubre nada', () => {
    expect(cubreTarifa(1000, { tipo: null, valor: 80 })).toBe(0);
    expect(cubreTarifa(1000, { tipo: 'porcentaje', valor: null })).toBe(0);
    expect(cubreTarifa(1000, { tipo: 'monto', valor: null })).toBe(0);
  });
  it('porcentaje del precio', () => {
    expect(cubreTarifa(1000, { tipo: 'porcentaje', valor: 80 })).toBe(800);
    expect(cubreTarifa(1000, { tipo: 'porcentaje', valor: 0 })).toBe(0);
    expect(cubreTarifa(1000, { tipo: 'porcentaje', valor: 100 })).toBe(1000);
  });
  it('porcentaje redondea a centavos', () => {
    expect(cubreTarifa(333.33, { tipo: 'porcentaje', valor: 33 })).toBe(110);
    expect(cubreTarifa(1234.56, { tipo: 'porcentaje', valor: 12.5 })).toBe(154.32);
    expect(cubreTarifa(10, { tipo: 'porcentaje', valor: 33.333 })).toBe(3.33);
  });
  it('monto fijo', () => {
    expect(cubreTarifa(1000, { tipo: 'monto', valor: 650 })).toBe(650);
    expect(cubreTarifa(1000, { tipo: 'monto', valor: 0 })).toBe(0);
  });
  it('nunca pasa del precio', () => {
    expect(cubreTarifa(500, { tipo: 'monto', valor: 800 })).toBe(500);
    expect(cubreTarifa(500, { tipo: 'porcentaje', valor: 150 })).toBe(500);
    expect(cubreTarifa(0, { tipo: 'monto', valor: 100 })).toBe(0);
  });
});
