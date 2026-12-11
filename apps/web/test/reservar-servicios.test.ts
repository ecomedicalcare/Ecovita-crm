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
