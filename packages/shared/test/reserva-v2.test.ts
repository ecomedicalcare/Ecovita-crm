import { describe, expect, it } from 'vitest';
import {
  formatoCedula,
  formatoTelefono,
  nacimientoValido,
  ReservaV2Schema,
  documentoGuardado,
  esReservaV2,
} from '../src/reserva-web-v2';

/** res-6: datos ficticios. */
const base = {
  v: 2,
  para: 'mi',
  nombres: 'Ana María',
  apellidos: 'Pérez Ficticia',
  nacimiento: '1988-05-12',
  sexo: 'F',
  documento_tipo: 'cedula',
  documento: '001-1234567-8',
  telefono: '(809) 555-0100',
  whatsapp: true,
  email: '',
  seguro: false,
  ars_id: 0,
  ars_afiliado: '',
  por_nombre: '',
  parentesco: '',
  mensaje: '',
  acepta_privacidad: true,
  recordatorios: false,
  fecha: '2026-12-15',
  hora: '09:00',
  item_id: 1,
  estudio: '',
};
const errores = (d: Record<string, unknown>) => {
  const r = ReservaV2Schema.safeParse({ ...base, ...d });
  return r.success ? [] : r.error.issues.map((i) => String(i.path[0]));
};

describe('reserva v2: máscaras y fechas', () => {
  it('pone los guiones de la cédula', () => {
    expect(formatoCedula('00112345678')).toBe('001-1234567-8');
    expect(formatoCedula('001')).toBe('001');
    expect(formatoCedula('0011234')).toBe('001-1234');
  });
  it('da formato al teléfono de RD y quita el 1 delante', () => {
    expect(formatoTelefono('8095550100')).toBe('(809) 555-0100');
    expect(formatoTelefono('18095550100')).toBe('(809) 555-0100');
    expect(formatoTelefono('80955')).toBe('(809) 55');
    expect(formatoTelefono('')).toBe('');
  });
  it('acepta solo fechas de nacimiento reales y no futuras', () => {
    const hoy = new Date(2026, 11, 14);
    expect(nacimientoValido('1988-05-12', hoy)).toBe(true);
    expect(nacimientoValido('2026-12-14', hoy)).toBe(true);
    expect(nacimientoValido('2026-12-15', hoy)).toBe(false);
    expect(nacimientoValido('1990-02-30', hoy)).toBe(false);
    expect(nacimientoValido('1890-01-01', hoy)).toBe(false);
    expect(nacimientoValido('12/05/1988', hoy)).toBe(false);
  });
});

describe('reserva v2: reglas del formulario', () => {
  it('acepta una reserva completa para sí', () => {
    expect(errores({})).toEqual([]);
    expect(esReservaV2(base)).toBe(true);
    expect(esReservaV2({ nombre: 'x' })).toBe(false);
  });
  it('exige el consentimiento de privacidad', () =>
    expect(errores({ acepta_privacidad: false })).toEqual(['acepta_privacidad']));
  it('sin WhatsApp exige correo', () => {
    expect(errores({ whatsapp: false })).toEqual(['email']);
    expect(errores({ whatsapp: false, email: 'ana@ejemplo.test' })).toEqual([]);
  });
  it('revisa la cédula y el pasaporte', () => {
    expect(errores({ documento: '001-123' })).toEqual(['documento']);
    expect(errores({ documento_tipo: 'pasaporte', documento: 'RD12345' })).toEqual([]);
    expect(errores({ documento: '' })).toEqual(['documento']);
  });
  it('para otra persona pide quién reserva y el parentesco; el documento es opcional', () => {
    expect(errores({ para: 'otro', documento: '' }).sort()).toEqual(['parentesco', 'por_nombre']);
    expect(errores({ para: 'otro', documento: '', por_nombre: 'Rosa Ficticia', parentesco: 'Madre' })).toEqual([]);
  });
  it('con seguro pide la ARS', () => expect(errores({ seguro: true })).toEqual(['ars_id']));
  it('pide nacimiento, sexo y un teléfono de 10 dígitos', () => {
    expect(errores({ nacimiento: '' })).toEqual(['nacimiento']);
    expect(errores({ sexo: '' })).toEqual(['sexo']);
    expect(errores({ telefono: '809555' })).toEqual(['telefono']);
  });
  it('guarda la cédula con guiones y el pasaporte en mayúsculas', () => {
    expect(documentoGuardado({ documento_tipo: 'cedula', documento: '00112345678' })).toBe('001-1234567-8');
    expect(documentoGuardado({ documento_tipo: 'pasaporte', documento: 'rd123' })).toBe('RD123');
  });
});
