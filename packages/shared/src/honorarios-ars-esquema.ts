/**
 * Regla de «quién le factura a cada ARS» (hon-2a).
 * Va aparte porque el marco de la app usa lo demás del archivo de al lado: así Zod no entra en la carga inicial.
 */
import { z } from 'zod';
import { QUIEN_FACTURA } from './honorarios-ars.js';

export const medicoArsSchema = z.object({
  medico_id: z.number().int().positive(),
  ars_id: z.number().int().positive('Elige la ARS.'),
  codigo: z.string().trim().max(30, 'El código tiene hasta 30 caracteres.').nullable().default(null).transform((v) => v || null),
  factura: z.enum(QUIEN_FACTURA),
});
export type MedicoArsEntrada = z.input<typeof medicoArsSchema>;
