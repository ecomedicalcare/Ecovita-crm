/**
 * Validación de la Papelera general (Zod). Va aparte de papelera.ts porque el menú usa su registro en la carga inicial, y
 * con los esquemas en el mismo archivo toda la pantalla de entrada cargaría también Zod (30 KB más).
 */
import { z } from 'zod';
import { PESTANAS_PAPELERA, tipoPapelera } from './papelera.js';

/** Filtros de `lista` (la misma regla en la pantalla y en la API). */
export const filtrosPapeleraSchema = z.object({
  pestana: z.enum(['todo', ...PESTANAS_PAPELERA], { message: 'Esa pestaña de la papelera no existe.' }).default('todo'),
  q: z.string().trim().max(100, 'La búsqueda admite hasta 100 caracteres.').default(''),
  por: z.coerce.number({ message: 'Persona no válida.' }).int().positive('Persona no válida.').optional(),
  vence_pronto: z.preprocess((v) => v === true || v === '1' || v === 'true', z.boolean()).default(false),
  pagina: z.coerce.number({ message: 'Página no válida.' }).int().min(1, 'Página no válida.').default(1),
  por_pagina: z.coerce.number({ message: 'Elige cuántas filas ver.' }).int().min(5, 'Se ven de 5 a 100 filas.').max(100, 'Se ven de 5 a 100 filas.').default(25),
});
export type FiltrosPapelera = z.infer<typeof filtrosPapeleraSchema>;

/** `restaurar` (pap-2): uno o varios elementos, de la misma pestaña o de varias. */
export const MAX_LOTE_PAPELERA = 100;
const lote = (verbo: string, hechos: string) => z.array(z.object({
  tipo: z.string().refine((v) => !!tipoPapelera(v), 'Ese tipo de elemento no existe.'),
  id: z.coerce.number({ message: 'Número de elemento no válido.' }).int('Número de elemento no válido.').positive('Número de elemento no válido.'),
}), { message: `No se eligió nada para ${verbo}.` }).min(1, `No se eligió nada para ${verbo}.`).max(MAX_LOTE_PAPELERA, `Se ${hechos} hasta ${MAX_LOTE_PAPELERA} elementos a la vez.`);
export const restaurarPapeleraSchema = z.object({
  elementos: lote('restaurar', 'restauran'),
  /** Una cita vuelve aunque otra tenga su hora: pide «Agendar sobrecupo» (Carlos, 1-ene-2027). */
  sobrecupo: z.boolean({ message: 'Dato de sobrecupo no válido.' }).default(false),
});
/** Lo que la persona escribió para confirmar: el nombre del elemento o «BORRAR» (textoParaBorrar). */
const confirma = z.string({ message: 'Escribe lo que se pide para confirmar.' }).trim().min(1, 'Escribe lo que se pide para confirmar.').max(200, 'El texto es muy largo.');
/** `borrar` y `vaciar` (pap-4): solo el superadministrador, con su contraseña confirmada. */
export const borrarPapeleraSchema = z.object({ elementos: lote('borrar', 'borran'), confirma });
export const vaciarPapeleraSchema = z.object({ pestana: z.enum(['todo', ...PESTANAS_PAPELERA], { message: 'Esa pestaña de la papelera no existe.' }), confirma });
