import { describe, expect, it } from 'vitest';
import { archivosDelModo, esModoImagenesPacs, nombreAdjuntoPacs, pesoPacs, planAdjuntosPacs, ZIP_DESDE_PACS } from '../src/pacs/envio';

const MB = 1048576;

describe('pacs-e1: peso del envío (I11, nada se corta en silencio)', () => {
  it('suma los PDF y las imágenes contra el tope', () => {
    const p = planAdjuntosPacs(2 * MB, [{ bytes: 5 * MB }, { bytes: 6 * MB }], 20);
    expect(p.total).toBe(13 * MB);
    expect(p.imagenes).toBe(11 * MB);
    expect(p.cabe).toBe(true);
    expect(p.zip).toBe(false);
  });
  it('justo en el tope cabe; un byte más ya no', () => {
    expect(planAdjuntosPacs(0, [{ bytes: 20 * MB }], 20).cabe).toBe(true);
    expect(planAdjuntosPacs(1, [{ bytes: 20 * MB }], 20).cabe).toBe(false);
  });
  it('ofrece el zip con más de 10 archivos', () => {
    const doce = Array.from({ length: 12 }, () => ({ bytes: 100 }));
    expect(planAdjuntosPacs(0, doce).zip).toBe(true);
    expect(planAdjuntosPacs(0, doce.slice(0, ZIP_DESDE_PACS)).zip).toBe(false);
  });
  it('ignora pesos negativos o vacíos', () => {
    expect(planAdjuntosPacs(0, [{ bytes: -5 }, { bytes: Number.NaN }]).imagenes).toBe(0);
  });
});

describe('pacs-e1: modo y nombres', () => {
  const e = { collages: [{ id: 1, nombre: 'c', bytes: 1 }], imagenes: [{ id: 2, nombre: 'i', bytes: 1 }, { id: 3, nombre: 'j', bytes: 1 }] };
  it('cada modo da sus archivos', () => {
    expect(archivosDelModo(e, 'collages').map((a) => a.id)).toEqual([1]);
    expect(archivosDelModo(e, 'imagenes').map((a) => a.id)).toEqual([2, 3]);
    expect(archivosDelModo(e, 'ninguna')).toEqual([]);
  });
  it('valida el modo', () => {
    expect(esModoImagenesPacs('imagenes')).toBe(true);
    expect(esModoImagenesPacs('dicom')).toBe(false);
  });
  it('nombre legible sin tildes ni espacios', () => {
    expect(nombreAdjuntoPacs('ESTUDIO-0012', 'img', 3, 'JPEG')).toBe('ESTUDIO-0012_img-03.jpg');
    expect(nombreAdjuntoPacs('Eco Ñame 7', 'collage', 1, 'png')).toBe('Eco-Name-7_collage-01.png');
  });
  it('peso en KB o MB', () => {
    expect(pesoPacs(2048)).toBe('2 KB');
    expect(pesoPacs(0)).toBe('0 KB');
    expect(pesoPacs(12.4 * MB)).toBe('12 MB');
    expect(pesoPacs(1.5 * MB)).toBe('1,5 MB');
  });
});
