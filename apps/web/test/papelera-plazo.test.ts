import { describe, expect, it } from 'vitest';
import type { ProteccionFila } from '@ecovita/shared';
import { plazo, seConserva } from '../src/modulos/papelera/plazo';

const HOY = Date.parse('2027-01-01T12:00:00Z');
const fila = (dias_restantes: number, clase: ProteccionFila['clase'] = 'ninguna', destruible_desde: string | null = null) =>
  ({ dias_restantes, proteccion: { clase, motivo: null, destruible_desde } });

describe('Papelera: cómo se lee el plazo (pap-3)', () => {
  it('gris con tiempo, ámbar la última semana y rojo el último día', () => {
    expect([30, 8, 7, 2, 1, 0].map((d) => plazo(fila(d), HOY)).map((p) => [p.texto, p.tono])).toEqual([
      ['Vence en 30 días', 'neutro'], ['Vence en 8 días', 'neutro'], ['Vence en 7 días', 'aviso'], ['Vence en 2 días', 'aviso'], ['Vence en 1 día', 'peligro'], ['Plazo vencido', 'peligro']]);
  });
  it('lo protegido dice hasta cuándo, o que no se borra', () => {
    expect(plazo(fila(20, 'expediente'), HOY)).toEqual({ texto: 'No se borra', tono: 'neutro', icono: 'lock' });
    expect(plazo(fila(0, 'expediente', '2031-12-15T16:00:00Z'), HOY)).toMatchObject({ texto: 'Protegido hasta 15/12/2031', tono: 'neutro' });
    expect(seConserva(fila(5, 'plazo_anios', '2030-01-01T00:00:00Z'), HOY)).toBe(true);
    expect(seConserva(fila(5, 'plazo_anios', '2026-01-01T00:00:00Z'), HOY)).toBe(false);
    expect(seConserva(fila(5, 'plazo_anios'), HOY)).toBe(true);
  });
});
