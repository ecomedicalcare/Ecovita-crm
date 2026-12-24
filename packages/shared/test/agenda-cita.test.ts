import { describe, expect, it } from 'vitest';
import { citaSchema, documentoError, esperaSchema, telefonoValido } from '../src/agenda-cita';

// Regla única de la cita (Parte B · M3, FRM-001/002/003): la misma en pantalla y en la API
const base = { nombre: 'Ana', apellido: 'Prueba', telefono: '809-555-0101', email: '', cedula_pasaporte: '', fecha: '2026-12-24', hora: '10:00', estudios: [{ estudio: 'Consulta' }] };

describe('citaSchema', () => {
  it('acepta una cita completa', () => expect(citaSchema.safeParse(base).success).toBe(true));
  it('pide nombre, apellido, fecha, hora y un estudio', () => {
    const r = citaSchema.safeParse({ ...base, nombre: ' ', apellido: '', fecha: '', hora: '', estudios: [{ estudio: ' ' }] });
    expect(r.success).toBe(false);
    if (!r.success) expect(new Set(r.error.issues.map((i) => i.path[0]))).toEqual(new Set(['nombre', 'apellido', 'fecha', 'hora', 'estudios']));
  });
  it('rechaza una cédula con el dígito verificador mal (P0)', () => {
    expect(documentoError('001-0000000-2')).toMatch(/verificador/);
    expect(citaSchema.safeParse({ ...base, cedula_pasaporte: '00100000002' }).success).toBe(false);
  });
  it('acepta cédula válida, pasaporte o vacío', () => {
    expect(documentoError('001-0000000-9')).toBeNull();
    expect(documentoError('AB12345')).toBeNull();
    expect(documentoError('')).toBeNull();
  });
});

describe('telefonoValido', () => {
  it('pide de 10 a 15 dígitos', () => {
    expect(telefonoValido('809-555-0101')).toBe(true);
    expect(telefonoValido('+1 (809) 555 0101')).toBe(true);
    expect(telefonoValido('555-0101')).toBe(false);
    expect(telefonoValido('809-555-01ab')).toBe(false);
  });
});

describe('esperaSchema', () => {
  it('pide un teléfono o un correo', () => {
    expect(esperaSchema.safeParse({ nombre: 'Ana Prueba', telefono: '', email: '' }).success).toBe(false);
    expect(esperaSchema.safeParse({ nombre: 'Ana Prueba', telefono: '', email: 'ana@ejemplo.do' }).success).toBe(true);
  });
});
