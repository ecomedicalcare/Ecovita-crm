/** res-7 · /reservar, barra por tramos: avanceDatos llena el tramo de «Sus datos» con los campos obligatorios listos. */
import { describe, expect, it } from 'vitest';
import { avanceDatos, VACIO, type Datos } from '../src/modulos/reservar/datos';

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

describe('res-7: avance del paso «Sus datos»', () => {
  it('vacío es 0 y completo es 1', () => {
    expect(avanceDatos(VACIO, eleccion)).toBe(0);
    expect(avanceDatos(ok, eleccion)).toBe(1);
  });
  it('un campo mal escrito no cuenta', () => {
    expect(avanceDatos({ ...ok, telefono: '555' }, eleccion)).toBeCloseTo(6 / 7);
  });
  it('para otra persona, seguro y sin WhatsApp suman sus campos', () => {
    const otro = { ...ok, para: 'otro' as const, seguro: true, whatsapp: false };
    expect(avanceDatos(otro, eleccion)).toBeCloseTo(7 / 11);
    expect(
      avanceDatos(
        { ...otro, por_nombre: 'Luis Ficticio', parentesco: 'Madre', email: 'ana@correo.com', ars_id: '3' },
        eleccion,
      ),
    ).toBe(1);
  });
});
