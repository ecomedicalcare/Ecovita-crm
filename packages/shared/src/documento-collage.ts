import { z } from 'zod';

/**
 * pl-pacs2 (plan `docs/plan-pacs-completo.md` §B, Carlos 22-dic-2026: «Valores de inicio»): con qué empieza cada collage
 * nuevo de PACS. Se guarda en el diseño de la hoja de imágenes; en el editor del collage se cambia para ese collage y los
 * collages ya guardados no cambian. Medidas en puntos de la lámina (los mismos del editor).
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'Color no válido');
export const collageInicioSchema = z.object({
  espaciado: z.number().min(0).max(60),
  margen: z.number().min(0).max(80),
  borde: z.number().min(0).max(30),
  bordeColor: hex,
  fondo: z.enum(['blanco', 'negro', 'gris', 'personalizado']),
  fondoColor: hex,
  /** Rótulos de cada imagen: número, lado del estudio y fecha, con su letra (en % del de siempre) y su color. */
  rotulos: z.object({ numero: z.boolean(), lado: z.boolean(), fecha: z.boolean() }).strict(),
  rotuloTamano: z.number().int().min(70).max(160),
  rotuloColor: hex,
}).strict();
export type CollageInicio = z.infer<typeof collageInicioSchema>;

/** Los de siempre (los mismos del editor del collage antes de pl-pacs2). */
export const COLLAGE_INICIO0: CollageInicio = {
  espaciado: 8, margen: 14, borde: 0, bordeColor: '#ffffff', fondo: 'blanco', fondoColor: '#ffffff',
  rotulos: { numero: false, lado: false, fecha: false }, rotuloTamano: 100, rotuloColor: '#ffffff',
};
