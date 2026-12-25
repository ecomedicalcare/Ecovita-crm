import { describe, expect, it } from 'vitest';
import { MENSAJES_RESERVA, MiCitaAccionSchema, ReservaWebSchema } from '../src/reserva-web';

const base = { nombre: 'Ana Pérez', email: 'ana@correo.com', telefono: '(809) 555-1234', fecha: '2026-12-20', hora: '09:30', item_id: '4' };

describe('ReservaWebSchema (lim-3)', () => {
  it('acepta una reserva de /reservar y limpia el teléfono', () => {
    const r = ReservaWebSchema.parse(base);
    expect(r.telefono).toBe('8095551234');
    expect(r.item_id).toBe(4);
    expect(r.documento).toBe('');
  });
  it('acepta el formulario libre de la web (sin servicio, con estudio escrito y sin hora)', () => {
    expect(ReservaWebSchema.safeParse({ ...base, item_id: '', hora: '', estudio: 'Sonografía abdominal', fecha: '20/12/2026' }).success).toBe(true);
  });
  it('pide el estudio cuando no hay servicio', () => {
    const r = ReservaWebSchema.safeParse({ ...base, item_id: 0 });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain(MENSAJES_RESERVA.estudio);
  });
  it('rechaza correo, teléfono, hora y documento inválidos y quita etiquetas HTML', () => {
    const r = ReservaWebSchema.safeParse({ ...base, email: 'ana@', telefono: '123', hora: '25:00', documento: '<b>1</b>' });
    expect(r.success).toBe(false);
    const m = r.error!.issues.map((i) => i.message);
    expect(m).toEqual(expect.arrayContaining([MENSAJES_RESERVA.email, MENSAJES_RESERVA.telefono, MENSAJES_RESERVA.hora, MENSAJES_RESERVA.documento]));
  });
  it('pide nombre de al menos 3 letras', () => {
    expect(ReservaWebSchema.safeParse({ ...base, nombre: ' A ' }).success).toBe(false);
  });
});

describe('MiCitaAccionSchema (lim-3b)', () => {
  it('cancelar solo pide el código', () => {
    expect(MiCitaAccionSchema.safeParse({ c: '1-abc', accion: 'cancelar' }).success).toBe(true);
  });
  it('cambiar pide día y hora válidos', () => {
    expect(MiCitaAccionSchema.safeParse({ c: '1-abc', accion: 'cambiar', fecha: '2026-12-15', hora: '11:00' }).success).toBe(true);
    const r = MiCitaAccionSchema.safeParse({ c: '1-abc', accion: 'cambiar', fecha: '2026-12-15', hora: '25:00' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe(MENSAJES_RESERVA.hora);
  });
  it('rechaza otras acciones', () => {
    expect(MiCitaAccionSchema.safeParse({ c: '1-abc', accion: 'borrar' }).success).toBe(false);
  });
});
