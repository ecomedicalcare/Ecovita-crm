import { z } from 'zod';
import { celda, DATOS_INVALIDOS } from '../../lib/esquema';

/** N3-03 · Lo que recibe Plantillas: los ajustes son «clave → valor suelto» (el servicio solo mira las claves que conoce). */
export const TOPE_PLANTILLAS = 1024 * 1024;
export const disenoSchema = z.object({ tipo: celda, activo: celda });
export const guardarPlantillasSchema = z.object({
  ajustes: z.record(z.string(), celda, { error: DATOS_INVALIDOS }).nullish(),
  plantillas: z.array(z.object({ id: celda, clave: celda, nombre: celda, icono: celda, texto: celda, color: celda, simbolo: celda, titulo: celda, activo: celda, orden: celda, ambito: celda, borrar: celda },
    { error: DATOS_INVALIDOS }), { error: DATOS_INVALIDOS }).max(200, DATOS_INVALIDOS).nullish(),
});
