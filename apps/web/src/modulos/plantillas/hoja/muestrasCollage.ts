import { MUESTRAS_FONDO, MUESTRAS_TINTA } from '@/kit/documento/ColorPapel';

/** pl-pacs2: muestras de color de «Collages nuevos». Son colores del collage (se pintan sobre la lámina), no del tema. */
export const BLANCO_COLLAGE = '#ffffff';
export const MUESTRAS_BORDE: [string, string][] = [['Blanco', BLANCO_COLLAGE], ...MUESTRAS_FONDO];
export const MUESTRAS_FONDO_COLLAGE: [string, string][] = [...MUESTRAS_BORDE, ...MUESTRAS_TINTA];
/** La letra del rótulo: claras primero, porque casi siempre va sobre la imagen. */
export const MUESTRAS_ROTULO: [string, string][] = [['Blanco', BLANCO_COLLAGE], ['Gris claro', '#f1f5f9'], ['Amarillo', '#facc15'], ...MUESTRAS_TINTA];
