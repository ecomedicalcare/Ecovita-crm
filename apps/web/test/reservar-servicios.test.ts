import { describe, expect, it } from 'vitest';
import type { ServicioWeb } from '@ecovita/shared';
import { agruparServicios, iconoServicio, normalizar } from '../src/modulos/reservar/servicios';

const s = (id: number, nombre: string, categoria: string, destacado = false, preparacion = ''): ServicioWeb =>
  ({ id, nombre, categoria, destacado, preparacion, precio: 1000, duracion: 30 });
const lista = [s(1, 'Doppler Carotídeo', 'Doppler', true), s(2, 'Sonografía abdominal', 'Sonografía', false, 'Ayuno 6 h'), s(3, 'Certificado laboral', '')];

describe('servicios de la reserva', () => {
  it('pone los destacados arriba y no los repite en su grupo', () => {
    const g = agruparServicios(lista, '');
    expect(g.map((x) => x.titulo)).toEqual(['Más pedidos', 'Otros servicios', 'Sonografía']);
    expect(g.flatMap((x) => x.servicios).map((x) => x.id).sort()).toEqual([1, 2, 3]);
  });
  it('busca sin tildes por nombre, grupo o preparación', () => {
    expect(agruparServicios(lista, 'sonografia').flatMap((x) => x.servicios).map((x) => x.id)).toEqual([2]);
    expect(agruparServicios(lista, 'ayuno').flatMap((x) => x.servicios).map((x) => x.id)).toEqual([2]);
    expect(agruparServicios(lista, 'doppler')[0]!.titulo).toBe('Doppler');
    expect(agruparServicios(lista, 'nada')).toEqual([]);
  });
  it('elige el ícono por el nombre', () => {
    expect(iconoServicio('Doppler')).toBe('heart-pulse');
    expect(iconoServicio('Sonografías')).toBe('scan-line');
    expect(iconoServicio('Consulta general')).toBe('stethoscope');
    expect(normalizar(' Ñandú ')).toBe('nandu');
  });
});

import { masMinutos, sumarDias } from '../src/modulos/reservar/fechas';
describe('fechas de la reserva', () => {
  it('suma minutos y días cruzando la hora y el mes', () => {
    expect(masMinutos('09:30', 45)).toBe('10:15');
    expect(masMinutos('11:50', 15)).toBe('12:05');
    expect(sumarDias('2026-12-28', 7)).toBe('2027-01-04');
    expect(sumarDias('2026-12-03', -7)).toBe('2026-11-26');
  });
});
