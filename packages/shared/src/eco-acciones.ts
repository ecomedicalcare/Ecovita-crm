import { z } from 'zod';
import type { AccionEco } from './eco.js';

/**
 * eco-6 (Carlos, 25-dic-2026: «lo más autónomo posible») · Lo que Eco hace por la persona. Siempre en dos pasos: Eco
 * propone, la persona toca «Sí, hazlo» y solo entonces se hace, con las mismas reglas y permisos de su pantalla. Todo se
 * puede deshacer. No toca dinero, ni lo clínico, ni nada que le escriba a un paciente.
 */
const id = z.number().int().positive();
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige una fecha válida.');
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Elige una hora válida.').nullable();

/** Lo que se le puede pedir. */
export const pedidoEcoSchema = z.discriminatedUnion('que', [
  z.object({ que: z.literal('tarea_crear'), titulo: z.string().trim().min(1, 'Escribe qué hay que hacer.').max(200), fecha, hora }),
  z.object({ que: z.literal('tarea_hecha'), id }),
  z.object({ que: z.literal('tarea_mover'), id, fecha, hora }),
  z.object({ que: z.literal('cita_confirmar'), id }),
  z.object({ que: z.literal('cita_llegada'), id }),
]);
export type PedidoEco = z.infer<typeof pedidoEcoSchema>;

/** Volver atrás justo lo que Eco acaba de hacer. */
export const deshacerEcoSchema = z.discriminatedUnion('que', [
  z.object({ que: z.literal('tarea_quitar'), id }),
  /** `siguiente` = la que nació al completar una tarea que se repite. */
  z.object({ que: z.literal('tarea_reabrir'), id, siguiente: id.nullable() }),
  z.object({ que: z.literal('tarea_devolver'), id, fecha, hora }),
  z.object({ que: z.literal('cita_pendiente'), id }),
  z.object({ que: z.literal('cita_sin_llegada'), id, pendiente: z.boolean() }),
]);
export type DeshacerEco = z.infer<typeof deshacerEcoSchema>;

export const hacerEcoSchema = z.union([z.object({ pedido: pedidoEcoSchema }), z.object({ deshacer: deshacerEcoSchema })]);
export type HacerEco = z.infer<typeof hacerEcoSchema>;

/** Lo que Eco enseña antes de hacer nada. */
export interface PropuestaEco { pedido: PedidoEco; titulo: string; filas: { txt: string; valor: string }[] }
/** Varias se parecen: la persona elige cuál y Eco la propone. */
export interface ElegirEco { txt: string; pedido: PedidoEco }
export interface HechoEco { texto: string; accion: AccionEco | null; deshacer: DeshacerEco | null }
