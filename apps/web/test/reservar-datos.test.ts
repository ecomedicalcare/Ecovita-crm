/** res-6 · /reservar, paso «Sus datos»: erroresDe junta los errores de campos y los cruzados en una sola pasada. */
import { describe, expect, it } from 'vitest';
import { MENSAJES_RESERVA_V2 } from '@ecovita/shared';
import { cuerpoV2, erroresDe, ORDEN, paciente, VACIO, type Datos } from '../src/modulos/reservar/datos';

// Datos ficticios
const ok: Datos = {
  ...VACIO,
  nombres: 'Ana María',
  apellidos: 'Pérez Ficticia',
  nacimiento: '1988-05-12',
  sexo: 'F',
  documento: '001-1234567-8',
  telefono: '(809) 555-0100',
  acepta_privacidad: true,
};
const eleccion = { item: 7, estudio: '', fecha: '2026-12-15', hora: '09:00' };
const TODOS = [...ORDEN, 'estudio'] as const;

describe('res-6: datos de la reserva', () => {
  it('cuerpoV2 lleva v: 2 y la elección del servicio, día y hora', () => {
    const c = cuerpoV2(ok, eleccion);
    expect(c).toMatchObject({
      v: 2,
      item_id: 7,
      estudio: '',
      fecha: '2026-12-15',
      hora: '09:00',
      nombres: 'Ana María',
    });
  });

  it('paciente une nombres y apellidos sin espacios de más', () => {
    expect(paciente(ok)).toBe('Ana María Pérez Ficticia');
    expect(paciente({ ...ok, apellidos: '' })).toBe('Ana María');
    expect(paciente(VACIO)).toBe('');
  });

  it('sin errores con todo bien', () => expect(erroresDe(ok, eleccion, TODOS)).toEqual({}));

  it('el formulario vacío muestra a la vez los errores de campos y los cruzados', () => {
    const e = erroresDe(VACIO, eleccion, TODOS);
    expect(e.nombres).toBe(MENSAJES_RESERVA_V2.nombres);
    expect(e.apellidos).toBe(MENSAJES_RESERVA_V2.apellidos);
    expect(e.nacimiento).toBe(MENSAJES_RESERVA_V2.nacimiento);
    expect(e.sexo).toBe(MENSAJES_RESERVA_V2.sexo);
    expect(e.telefono).toBe(MENSAJES_RESERVA_V2.telefono);
    // Cruzados: Zod no los corre mientras otro campo falle, erroresDe sí
    expect(e.documento).toBe(MENSAJES_RESERVA_V2.documento);
    expect(e.acepta_privacidad).toBe(MENSAJES_RESERVA_V2.privacidad);
  });

  it('con un campo malo, igual reporta la cédula corta, el correo, la ARS y el parentesco', () => {
    const d: Datos = {
      ...ok,
      nombres: 'A',
      documento: '001-123',
      whatsapp: false,
      seguro: true,
      acepta_privacidad: false,
    };
    const e = erroresDe(d, eleccion, TODOS);
    expect(e).toMatchObject({
      nombres: MENSAJES_RESERVA_V2.nombres,
      documento: MENSAJES_RESERVA_V2.cedula,
      email: MENSAJES_RESERVA_V2.emailSinWhatsapp,
      ars_id: MENSAJES_RESERVA_V2.ars,
      acepta_privacidad: MENSAJES_RESERVA_V2.privacidad,
    });
    const o = erroresDe({ ...d, para: 'otro', documento: '' }, eleccion, TODOS);
    expect(o.por_nombre).toBe(MENSAJES_RESERVA_V2.porNombre);
    expect(o.parentesco).toBe(MENSAJES_RESERVA_V2.parentesco);
    expect(o.documento).toBeUndefined();
  });

  it('solo devuelve los campos pedidos, un mensaje por campo', () => {
    const e = erroresDe(VACIO, eleccion, ['documento', 'acepta_privacidad']);
    expect(Object.keys(e).sort()).toEqual(['acepta_privacidad', 'documento']);
    // Correo malo con WhatsApp apagado: el primero (formato) gana sobre el cruzado
    const m = erroresDe({ ...ok, whatsapp: false, email: 'no-es-correo' }, eleccion, ['email']);
    expect(m).toEqual({ email: MENSAJES_RESERVA_V2.email });
  });

  it('sin servicio elegido pide el estudio escrito', () => {
    expect(erroresDe(ok, { ...eleccion, item: 0 }, TODOS).estudio).toBeTruthy();
    expect(erroresDe(ok, { ...eleccion, item: 0, estudio: 'Sonografía ficticia' }, TODOS)).toEqual({});
  });
});
