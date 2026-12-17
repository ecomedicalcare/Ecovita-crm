/** res-5 · «La clínica» del paso 1 de /reservar: enlaces de contacto y el horario de hoy (puro, sin React). */
import { describe, expect, it } from 'vitest';

import type { HorarioReserva } from '@ecovita/shared';
import { enlacesClinica, horarioDeHoy, type ClinicaReserva } from '../src/modulos/reservar/clinica';

// Datos ficticios: ninguna clínica real
const k = (x: Partial<ClinicaReserva> = {}): ClinicaReserva =>
  ({ nombre: 'Clínica Ficticia', logo: '', logoOscuro: '', telefono: '', whatsapp: '', direccion: '', ...x });

describe('enlacesClinica', () => {
  it('un número de 10 dígitos lleva +1 para llamar y 1 para WhatsApp, sin guiones ni espacios', () => {
    const e = enlacesClinica(k({ telefono: '(809) 555-0100', whatsapp: '829 555 0199' }));
    expect(e.llamar).toBe('tel:+18095550100');
    expect(e.whatsapp).toBe('https://wa.me/18295550199');
  });
  it('un número que ya trae el código de país no se duplica', () => {
    const e = enlacesClinica(k({ telefono: '+1 809-555-0100', whatsapp: '1-809-555-0100' }));
    expect(e.llamar).toBe('tel:+18095550100');
    expect(e.whatsapp).toBe('https://wa.me/18095550100');
  });
  it('sin teléfono, WhatsApp ni dirección todo queda vacío (no se muestra el botón)', () => {
    expect(enlacesClinica(k())).toEqual({ llamar: '', whatsapp: '', mapa: '' });
    expect(enlacesClinica(k({ telefono: '---', whatsapp: '  ' })).llamar).toBe('');
  });
  it('el mapa busca el nombre y la dirección, codificados', () => {
    const { mapa } = enlacesClinica(k({ direccion: 'Calle 1 #2, Santiago' }));
    expect(mapa.startsWith('https://www.google.com/maps/search/?api=1&query=')).toBe(true);
    expect(decodeURIComponent(mapa.split('query=')[1]!)).toBe('Clínica Ficticia, Calle 1 #2, Santiago');
    expect(mapa).not.toContain(' ');
    expect(mapa).not.toContain('#');
  });
});

describe('horarioDeHoy', () => {
  // Lunes 14-dic-2026 y domingo 13-dic-2026 a mediodía, hora local (no depende del día en que corre la prueba)
  const LUNES = new Date(2026, 11, 14, 12, 0);
  const DOMINGO = new Date(2026, 11, 13, 12, 0);
  const SEMANA: HorarioReserva[] = [1, 2, 3, 4, 5].map((dia) => ({ dia, abre: '08:00', cierra: '17:30' }));

  it('sin horario publicado devuelve null', () => {
    expect(horarioDeHoy([], LUNES)).toBeNull();
  });
  it('dentro del horario: abierto, con las horas en 12 h', () => {
    expect(horarioDeHoy(SEMANA, LUNES)).toEqual({ dia: 'Hoy, lunes', texto: 'Abierto · 8:00 a. m. a 5:30 p. m.', abierto: true });
  });
  it('un día que no atiende: «Cerrado hoy» y cuándo abre', () => {
    expect(horarioDeHoy(SEMANA, DOMINGO)).toEqual({ dia: 'Hoy, domingo', texto: 'Cerrado hoy · abre mañana a las 8:00 a. m.', abierto: false });
  });
  it('antes de abrir: «Abre hoy a las…» (mediodía en 12 h)', () => {
    const sab = new Date(2026, 11, 19, 9, 0);
    expect(horarioDeHoy([{ dia: 6, abre: '12:00', cierra: '13:05' }], sab)).toEqual({ dia: 'Hoy, sábado', texto: 'Abre hoy a las 12:00 p. m.', abierto: false });
  });
  it('R3: después de cerrar ya no dice «Abierto»', () => {
    expect(horarioDeHoy(SEMANA, new Date(2026, 11, 14, 18, 34))).toEqual({ dia: 'Hoy, lunes', texto: 'Cerrado ahora · abre mañana a las 8:00 a. m.', abierto: false });
  });
  it('el viernes después de cerrar abre el lunes', () => {
    expect(horarioDeHoy(SEMANA, new Date(2026, 11, 18, 18, 0))?.texto).toBe('Cerrado ahora · abre el lunes a las 8:00 a. m.');
  });
});
