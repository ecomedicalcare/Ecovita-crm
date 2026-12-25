import { describe, expect, it } from 'vitest';
import type { ServicioWeb } from '@ecovita/shared';
import { agruparServicios, iconoServicio, MAS_PEDIDOS, normalizar, pestanasServicios, serviciosDePestana } from '../src/modulos/reservar/servicios';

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
  it('arma una pestaña por categoría con «Más pedidos» primero (res-5)', () => {
    const p = pestanasServicios(lista);
    expect(p.map((x) => [x.valor, x.contador])).toEqual([[MAS_PEDIDOS, 1], ['Doppler', 1], ['Otros servicios', 1], ['Sonografía', 1]]);
    expect(pestanasServicios(lista.filter((x) => !x.destacado))[0]!.valor).toBe('Otros servicios');
  });
  it('muestra solo los de la pestaña, y con búsqueda busca en todo (res-5)', () => {
    const ids = (p: string, q = '') => serviciosDePestana(lista, p, q).flatMap((x) => x.servicios).map((x) => x.id);
    expect(ids(MAS_PEDIDOS)).toEqual([1]);
    expect(ids('Doppler')).toEqual([1]);
    expect(ids('Sonografía')).toEqual([2]);
    expect(ids('Otros servicios')).toEqual([3]);
    expect(ids('Doppler', 'certificado')).toEqual([3]);
    expect(ids('No existe')).toEqual([]);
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
