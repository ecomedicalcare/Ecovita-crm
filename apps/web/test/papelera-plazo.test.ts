import { describe, expect, it } from 'vitest';
import type { ProteccionFila } from '@ecovita/shared';
import { plazo, seConserva } from '../src/modulos/papelera/plazo';

const HOY = Date.parse('2027-01-01T12:00:00Z');
const fila = (dias_restantes: number, clase: ProteccionFila['clase'] = 'ninguna', destruible_desde: string | null = null) =>
  ({ dias_restantes, proteccion: { clase, motivo: null, destruible_desde } });

describe('Papelera: cómo se lee el plazo (pap-3)', () => {
  it('gris con tiempo, ámbar la última semana y rojo el último día', () => {
    expect([30, 8, 7, 2, 1, 0].map((d) => plazo(fila(d), HOY)).map((p) => [p.texto, p.tono])).toEqual([
      ['30 días', 'neutro'], ['8 días', 'neutro'], ['7 días', 'aviso'], ['2 días', 'aviso'], ['Último día', 'peligro'], ['Plazo vencido', 'peligro']]);
  });
  it('lo que pide conservar la ley dice que se archiva, no que se borra', () => {
    expect(plazo(fila(20, 'expediente'), HOY)).toEqual({ texto: 'Se archiva en 20 días', tono: 'neutro', icono: 'archive' });
    expect(plazo(fila(1, 'expediente'), HOY).texto).toBe('Se archiva en 1 día');
    expect(seConserva(fila(5, 'plazo_anios', '2030-01-01T00:00:00Z'), HOY)).toBe(true);
    expect(seConserva(fila(5, 'plazo_anios', '2026-01-01T00:00:00Z'), HOY)).toBe(false);
    expect(seConserva(fila(5, 'plazo_anios'), HOY)).toBe(true);
  });
});
