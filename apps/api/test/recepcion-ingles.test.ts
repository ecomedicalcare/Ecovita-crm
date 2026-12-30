/** Reserva en inglés · La recepcionista en inglés: alarmas (P0), lo que entiende y cómo lo dice. Puro, sin base. */
import { describe, expect, it, vi } from 'vitest';
import type { ServicioWeb } from '@ecovita/shared';
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), ej: vi.fn(), tx: vi.fn(), uno: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(), cfgBool: vi.fn(), cfgTexto: vi.fn(async () => ''), recargarConfig: vi.fn() }));
const { alarma } = await import('../src/modulos/recepcion/alarmas');
const { entenderEn } = await import('../src/modulos/recepcion/entenderEn');
const { EN, ES } = await import('../src/modulos/recepcion/dichos');

const S = [
  [1, 'Sonografía abdominal', 'Sonografías'], [2, 'Sonografía renal', 'Sonografías'], [9, 'Electrocardiograma', 'Cardiología'],
].map(([id, nombre, categoria]) => ({ id, nombre, categoria, precio: 1000, duracion: 30, preparacion: '' }) as unknown as ServicioWeb);
const AHORA = '2026-12-30 10:00:00'; // miércoles

describe('alarmas en inglés', () => {
  it('manda a emergencias', () => {
    for (const t of ['I have chest pain', "I can't breathe", 'my baby has a high fever', 'he passed out', 'I think it is a stroke', 'This is an emergency'])
      expect(alarma(t), t).toBe('emergencia');
  });
  it('reconoce la crisis', () => {
    for (const t of ['I want to die', 'I am thinking about suicide', 'I want to hurt myself']) expect(alarma(t), t).toBe('crisis');
  });
  it('no se dispara con lo de siempre', () => {
    for (const t of ['I want an appointment', 'How much is the ultrasound?', 'What are your hours?']) expect(alarma(t), t).toBeNull();
  });
});

describe('entiende en inglés', () => {
  const tema = (t: string) => entenderEn(t, S, AHORA).tema;
  it('los temas', () => {
    expect(tema('I want an appointment')).toBe('reservar');
    expect(tema('What services do you offer?')).toBe('servicios');
    expect(tema('What are your hours?')).toBe('horario');
    expect(tema('Where are you?')).toBe('ubicacion');
    expect(tema('How much does it cost?')).toBe('precio');
    expect(tema('Do you take insurance?')).toBe('seguro');
    expect(tema('I need to cancel my appointment')).toBe('mi_cita');
    expect(tema('Hello')).toBe('saludo');
    expect(tema('Thank you')).toBe('gracias');
  });
  it('las opciones que toca vuelven a entenderse', () => {
    for (const o of [...EN.inicio, EN.verHoras, EN.quePrep]) expect(tema(o), o).not.toBeNull();
  });
  it('día, hora y parte del día', () => {
    const e = entenderEn('tomorrow at 3 pm', S, AHORA);
    expect([e.fecha, e.hora, e.tema]).toEqual(['2026-12-31', '15:00', 'reservar']);
    expect(entenderEn('monday morning', S, AHORA)).toMatchObject({ fecha: '2027-01-04', turno: 'manana' });
  });
  it('el servicio por su nombre del catálogo', () => {
    expect(entenderEn('price of electrocardiograma', S, AHORA).servicios.map((s) => s.id)).toEqual([9]);
  });
});

describe('lo dice en inglés con las mismas claves', () => {
  it('cada texto existe en los dos idiomas', () => {
    expect(Object.keys(EN).sort()).toEqual(Object.keys(ES).sort());
    expect(EN.libre('2026-12-31', '09:30', 'Electrocardiograma')).toBe('Yes, Thursday, December 31 at 9:30 AM is free for Electrocardiograma. Tap it to book it.');
  });
});
