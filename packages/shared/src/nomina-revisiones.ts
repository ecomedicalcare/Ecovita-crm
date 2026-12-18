/**
 * CON-007 (hon-4c2, Carlos 18-dic-2026): las acciones de revisar, anular y quitar de Nómina validan con un esquema y no a
 * mano. `decision` solo acepta aprobar o rechazar, y la nota larga se avisa en vez de cortarse en silencio.
 */
import { z } from 'zod';

const id = z.coerce.number().int().positive('Falta el registro.');
const decision = z.enum(['aprobar', 'rechazar'], { message: 'Elige aprobar o rechazar.' });
const nota = z.string().trim().max(300, 'La nota no puede pasar de 300 letras.').nullish().transform((v) => v || null);
const porQue = (d: { decision: string; nota: string | null }) => d.decision === 'aprobar' || !!d.nota;

export const revisarNovedadesSchema = z.object({
  ids: z.array(id).min(1, 'Elige al menos una novedad.').max(200, 'Máximo 200 novedades a la vez.').transform((v) => [...new Set(v)]),
  decision, nota,
}).refine(porQue, { message: 'Escribe por qué se rechaza.', path: ['nota'] });
export type RevisarNovedadesEntrada = z.input<typeof revisarNovedadesSchema>;

export const revisarPrestamoSchema = z.object({ id, decision, nota }).refine(porQue, { message: 'Escribe por qué se rechaza.', path: ['nota'] });
export type RevisarPrestamoEntrada = z.input<typeof revisarPrestamoSchema>;

export const anularPrestamoSchema = z.object({
  id, nota: z.string().trim().min(1, 'Escribe por qué se anula.').max(300, 'La nota no puede pasar de 300 letras.'),
});
export type AnularPrestamoEntrada = z.input<typeof anularPrestamoSchema>;

export const revisarDispositivoSchema = z.object({ id, aprobar: z.boolean({ message: 'Elige aprobar o rechazar.' }) });
export type RevisarDispositivoEntrada = z.input<typeof revisarDispositivoSchema>;

export const quitarFilaSchema = z.object({ id, tipo: z.enum(['dependiente', 'formacion'], { message: 'Tipo no válido.' }) });
export type QuitarFilaEntrada = z.input<typeof quitarFilaSchema>;

export const eliminarEstructuraSchema = z.object({ id, tipo: z.enum(['departamento', 'cargo', 'centro'], { message: 'Tipo no válido.' }) });
export type EliminarEstructuraEntrada = z.input<typeof eliminarEstructuraSchema>;
