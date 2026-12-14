/** res-7 (R7) · /reservar en tres pasos: PASOS y el paso más adelantado que se puede abrir (pasoPermitido). */
import { describe, expect, it, vi } from 'vitest';

// useReserva importa el captcha y la API; para lo puro basta con no cargarlos.
vi.mock('@/components/ecognia/Captcha', () => ({}));
vi.mock('@/lib/api', () => ({ ErrorApi: class extends Error {} }));
vi.mock('../src/modulos/reservar/api', () => ({ enviarReserva: vi.fn() }));
const { PASOS, pasoPermitido } = await import('../src/modulos/reservar/useReserva');

describe('res-7: pasos de la reserva', () => {
  it('son tres: servicio, día y hora, y sus datos (el envío va con los datos)', () => {
    expect(PASOS).toEqual(['Servicio', 'Día y hora', 'Sus datos']);
  });
  it('sin servicio solo se abre el paso 1, aunque haya hora', () => {
    expect(pasoPermitido(false, false)).toBe(0);
    expect(pasoPermitido(false, true)).toBe(0);
  });
  it('con servicio y sin hora, el paso 2', () => {
    expect(pasoPermitido(true, false)).toBe(1);
  });
  it('con servicio y hora, el último paso (nunca uno que no existe)', () => {
    expect(pasoPermitido(true, true)).toBe(2);
    expect(pasoPermitido(true, true)).toBe(PASOS.length - 1);
  });
});
