import { describe, expect, it } from 'vitest';
import { duracion } from '../src/modulos/agenda/cita/estado';

/** map-6b · en la cita, el tiempo del mapeo se suma al de su Doppler y no cuenta como estudio aparte. */
const cat = [
  { id: 1, nombre: 'Doppler venoso MI', duracion_minutos: 30, precio: 0, vascular: { mapeo: null, doppler: 'mi' as const, sistema: 'venoso' as const } },
  { id: 2, nombre: 'Mapeo venoso MI', duracion_minutos: 20, precio: 0, vascular: { mapeo: 'mi' as const, doppler: null, sistema: 'venoso' as const } },
  { id: 3, nombre: 'Doppler arterial MI', duracion_minutos: 30, precio: 0, vascular: { mapeo: null, doppler: 'mi' as const, sistema: 'arterial' as const } },
  { id: 4, nombre: 'Mapeo arterial MI', duracion_minutos: 25, precio: 0, vascular: { mapeo: 'mi' as const, doppler: null, sistema: 'arterial' as const } },
];
const form = (ids: number[]) => ({ estudios: ids.map((i) => ({ item_id: i, estudio: cat[i - 1]!.nombre })), duracion_manual: '' }) as never;

describe('map-6b · duración de la cita con mapeo', () => {
  it('Doppler venoso + su mapeo: 30 + 20, sin minutos extra', () => expect(duracion(form([1, 2]), cat, 30, 10)).toBe(50));
  it('los cuatro: el más largo (30 + 25) + 10 por el otro Doppler', () => expect(duracion(form([1, 2, 3, 4]), cat, 30, 10)).toBe(65));
  it('sin mapeo sigue igual', () => expect(duracion(form([1, 3]), cat, 30, 10)).toBe(40));
});
