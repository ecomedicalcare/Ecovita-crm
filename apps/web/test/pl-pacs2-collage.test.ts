import { describe, expect, it } from 'vitest';
import { COLLAGE_INICIO0, guardarPlantillaDocSchema, plantillaDocSchema } from '@ecovita/shared';
import { RECETA0, leerReceta, recetaInicio } from '../src/modulos/pacs/estudio/collage/motor/tipos';
import { rotulo, type Info } from '../src/modulos/pacs/estudio/collage/motor/lamina';
import { disenoImagenes } from '../src/modulos/evaluaciones/pdf/diseno';

/** pl-pacs2: la hoja de imágenes con su diseño y los valores de inicio del collage. */
describe('pl-pacs2 · hoja de imágenes y collage', () => {
  it('el diseño de siempre de la hoja de imágenes es válido y lleva los collages de siempre', () => {
    const pl = disenoImagenes();
    expect(plantillaDocSchema.safeParse(pl).success).toBe(true);
    expect(pl.collage).toEqual(COLLAGE_INICIO0);
    expect(recetaInicio(pl.collage)).toEqual(RECETA0);
  });

  it('un collage nuevo empieza con los valores del diseño; uno guardado no cambia', () => {
    const c = { ...COLLAGE_INICIO0, espaciado: 20, borde: 4, bordeColor: '#000000', rotulos: { numero: true, lado: true, fecha: false }, rotuloTamano: 120, rotuloColor: '#0f172a' };
    const r = recetaInicio(c);
    expect(r).toMatchObject({ espaciado: 20, borde: 4, bordeColor: '#000000', numerar: true, rotLado: true, rotFecha: false, rotTam: 120, rotColor: '#0f172a' });
    expect(leerReceta({ espaciado: 3 })).toMatchObject({ espaciado: 3, rotLado: false, rotTam: 100 });
  });

  it('valida los valores de inicio (nada fuera de rango ni colores escritos a mano)', () => {
    const pl = disenoImagenes();
    expect(plantillaDocSchema.safeParse({ ...pl, collage: { ...COLLAGE_INICIO0, espaciado: 99 } }).success).toBe(false);
    expect(plantillaDocSchema.safeParse({ ...pl, collage: { ...COLLAGE_INICIO0, rotuloColor: 'red;x' } }).success).toBe(false);
    const g = { tipo: 'imagenes_pacs' as const, idioma: 'es', nombre: 'Hoja de imágenes', contenido: pl };
    expect(guardarPlantillaDocSchema.safeParse(g).success).toBe(true);
    expect(guardarPlantillaDocSchema.safeParse({ ...g, tipo: 'informe_pacs' }).success).toBe(false);
  });

  it('el rótulo junta número, lado y fecha según lo encendido', () => {
    const info: Info = { numero: 'ECO-1', modalidad: '', tipo: '', nombres: new Map(), fechas: new Map([[7, '22/12/2026, 04:30 p. m.']]), dias: new Map([[7, '22/12/2026']]), lado: 'Derecho' };
    const it7 = { i: 0, id: 7, n: 0, f: { x: 0, y: 0, w: 1, h: 1 }, tipo: 'normal' as const, cubrir: true };
    expect(rotulo({ ...RECETA0, numerar: true, rotLado: true, rotFecha: true }, info)(it7, 3)).toBe('3 · Derecho · 22/12/2026');
    expect(rotulo({ ...RECETA0, rotFecha: true }, info)(it7, 3)).toBe('22/12/2026');
    expect(rotulo(RECETA0, info)(it7, 3)).toBe('');
  });
});

