/**
 * res-6 · Hallazgos del escritor de pruebas, arreglados en res-6: se quedan como pruebas de regresión.
 * 1) La API callaba los errores cruzados mientras otro campo fallaba.
 *    Zod no corre superRefine con errores de campo; el navegador los suma (erroresDe), la API no.
 * 2) esReservaV2 acepta v: "2" pero ReservaV2Schema exige el número 2: responde «Invalid literal value» en inglés.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ ej: vi.fn(), uno: vi.fn() }));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(
      public status: number,
      m: string,
    ) {
      super(m);
    }
  },
}));
const { leerReserva } = await import('../src/modulos/agenda/web/reservaV2');

// Datos ficticios
const v2 = {
  v: 2,
  para: 'mi',
  nombres: 'Ana María',
  apellidos: 'Pérez Ficticia',
  nacimiento: '1988-05-12',
  sexo: 'F',
  documento_tipo: 'cedula',
  documento: '00112345678',
  telefono: '8095550100',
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
const mensaje = (d: Record<string, unknown>) => {
  try {
    leerReserva({ ...v2, ...d });
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};

describe('res-6: hallazgos de leerReserva', () => {
  it('con un campo malo, también reporta el aviso de privacidad y el documento', () => {
    const m = mensaje({ sexo: '', acepta_privacidad: false, documento: '' });
    expect(m).toContain('Elija el sexo.');
    expect(m).toContain('Para reservar debe aceptar el aviso de privacidad.');
    expect(m).toContain('Escriba el número del documento.');
  });
  it('v: "2" (texto) se trata igual que v: 2', () => expect(mensaje({ v: '2' })).toBe(''));
});
