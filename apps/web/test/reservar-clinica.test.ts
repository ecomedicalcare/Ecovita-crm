/** res-5 · «La clínica» del paso 1 de /reservar: enlaces de contacto y el horario de hoy (puro, sin React). */
import { describe, expect, it, vi } from 'vitest';

// La raíz (npm run probar) no resuelve «@/» de la web y CamposTiempo.tsx arrastra React: se usa la misma regla de 12 h.
// Si hora12 pasa a un módulo puro con ruta relativa, se quita este doble y se prueba la real.
vi.mock('@/components/ecognia/CamposTiempo', () => ({
  hora12: (v: string) => {
    const [h = 0, m = 0] = v.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
  },
}));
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
  it('un día que atiende: abierto, con las horas en 12 h', () => {
    expect(horarioDeHoy(SEMANA, LUNES)).toEqual({ dia: 'Hoy, lunes', texto: '8:00 a. m. a 5:30 p. m.', abierto: true });
  });
  it('un día que no atiende: «Cerrado hoy»', () => {
    expect(horarioDeHoy(SEMANA, DOMINGO)).toEqual({ dia: 'Hoy, domingo', texto: 'Cerrado hoy', abierto: false });
  });
  it('el sábado y el mediodía se nombran bien', () => {
    const sab = new Date(2026, 11, 19, 9, 0);
    expect(horarioDeHoy([{ dia: 6, abre: '12:00', cierra: '13:05' }], sab)).toEqual({ dia: 'Hoy, sábado', texto: '12:00 p. m. a 1:05 p. m.', abierto: true });
  });
});
