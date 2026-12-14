import { describe, expect, it } from 'vitest';
import {
  mascaraCedula,
  formatoTelefono,
  nacimientoValido,
  ReservaV2Schema,
  documentoGuardado,
  esReservaV2,
  erroresCruzados,
  PARENTESCOS_RESERVA,
  MENSAJES_RESERVA_V2,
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
    expect(mascaraCedula('00112345678')).toBe('001-1234567-8');
    expect(mascaraCedula('001')).toBe('001');
    expect(mascaraCedula('0011234')).toBe('001-1234');
  });
  it('da formato al teléfono de RD y quita el 1 delante', () => {
    expect(formatoTelefono('8095550100')).toBe('(809) 555-0100');
    expect(formatoTelefono('18095550100')).toBe('(809) 555-0100');
    // BTN-1: tecleado dígito a dígito con el 1 delante
    expect(['1', '18', '180', '1809', '18095550100'].map(formatoTelefono).at(-1)).toBe('(809) 555-0100');
    expect(formatoTelefono('1809')).toBe('(809');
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

describe('reserva v2: reglas cruzadas (erroresCruzados)', () => {
  const cruz = {
    para: 'mi',
    documento_tipo: 'cedula',
    documento: '001-1234567-8',
    whatsapp: true,
    email: '',
    seguro: false,
    ars_id: 0,
    por_nombre: '',
    parentesco: '',
    acepta_privacidad: true,
    item_id: 1,
    estudio: '',
  };
  const campos = (d: Record<string, unknown>) => erroresCruzados({ ...cruz, ...d } as typeof cruz).map(([k]) => k);
  it('un caso completo no tiene errores', () => expect(campos({})).toEqual([]));
  it('para otra persona sin documento es válido', () =>
    expect(campos({ para: 'otro', documento: '', por_nombre: 'Rosa Ficticia', parentesco: 'Madre' })).toEqual([]));
  it('para sí, sin documento (o solo guiones) lo pide', () => {
    expect(erroresCruzados({ ...cruz, documento: '' })).toEqual([['documento', MENSAJES_RESERVA_V2.documento]]);
    expect(campos({ documento: '---' })).toEqual(['documento']);
  });
  it('cédula con más o menos de 11 dígitos', () => {
    expect(erroresCruzados({ ...cruz, documento: '0011234567' })).toEqual([['documento', MENSAJES_RESERVA_V2.cedula]]);
    expect(campos({ documento: '001123456789' })).toEqual(['documento']);
  });
  it('pasaporte: de 5 a 20 letras o números, sin símbolos', () => {
    expect(campos({ documento_tipo: 'pasaporte', documento: 'AB123' })).toEqual([]);
    expect(campos({ documento_tipo: 'pasaporte', documento: 'A'.repeat(20) })).toEqual([]);
    expect(erroresCruzados({ ...cruz, documento_tipo: 'pasaporte', documento: 'AB12' })).toEqual([
      ['documento', MENSAJES_RESERVA_V2.pasaporte],
    ]);
    expect(campos({ documento_tipo: 'pasaporte', documento: 'A'.repeat(21) })).toEqual(['documento']);
    expect(campos({ documento_tipo: 'pasaporte', documento: 'RD-12345' })).toEqual(['documento']);
  });
  it('sin WhatsApp pide correo (con su mensaje); espacios no cuentan', () => {
    expect(erroresCruzados({ ...cruz, whatsapp: false })).toEqual([['email', MENSAJES_RESERVA_V2.emailSinWhatsapp]]);
    expect(campos({ whatsapp: false, email: '   ' })).toEqual(['email']);
    expect(campos({ whatsapp: false, email: 'ana@ejemplo.test' })).toEqual([]);
  });
  it('con seguro sin ARS (0, vacío o texto) la pide; con ARS no', () => {
    for (const ars_id of [0, '', '0', 'x']) expect(campos({ seguro: true, ars_id })).toEqual(['ars_id']);
    expect(campos({ seguro: true, ars_id: '3' })).toEqual([]);
    expect(campos({ seguro: false, ars_id: 0 })).toEqual([]);
  });
  it('parentesco fuera de la lista no vale; todos los de la lista sí', () => {
    const otro = { para: 'otro', por_nombre: 'Rosa Ficticia' };
    expect(erroresCruzados({ ...cruz, ...otro, parentesco: 'Vecina' })).toEqual([
      ['parentesco', MENSAJES_RESERVA_V2.parentesco],
    ]);
    expect(campos({ ...otro, parentesco: 'madre' })).toEqual(['parentesco']);
    for (const parentesco of PARENTESCOS_RESERVA) expect(campos({ ...otro, parentesco })).toEqual([]);
  });
  it('quien reserva por otro necesita al menos 3 letras', () => {
    expect(campos({ para: 'otro', parentesco: 'Padre', por_nombre: ' Al ' })).toEqual(['por_nombre']);
    expect(campos({ para: 'otro', parentesco: 'Padre', por_nombre: 'Ana' })).toEqual([]);
  });
  it('sin servicio pide el estudio escrito (3 a 100 letras)', () => {
    expect(campos({ item_id: 0, estudio: 'ab' })).toEqual(['estudio']);
    expect(campos({ item_id: 0, estudio: 'x'.repeat(101) })).toEqual(['estudio']);
    expect(campos({ item_id: 0, estudio: 'Sonografía ficticia' })).toEqual([]);
  });
  it('junta varios errores a la vez', () =>
    expect(campos({ documento: '', whatsapp: false, seguro: true, acepta_privacidad: false })).toEqual([
      'documento',
      'email',
      'ars_id',
      'acepta_privacidad',
    ]));
});
