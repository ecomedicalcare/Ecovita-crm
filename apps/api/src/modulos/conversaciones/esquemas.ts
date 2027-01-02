import { z } from 'zod';
import { celda, DATOS_INVALIDOS } from '../../lib/esquema';

/** N3-03 · Lo que reciben las acciones de Conversaciones que no tienen su esquema en shared. */
export const cambiarChatSchema = z.object({ id: celda, visto: celda });
export const quitarNotaSchema = z.object({ nota: celda });
export const rapidasSchema = z.object({ respuestas: z.array(celda, { error: DATOS_INVALIDOS }).max(500, DATOS_INVALIDOS).nullish() });
