import { z } from 'zod';
import type { AccionEco } from './eco.js';

/**
 * eco-6 (Carlos, 25-dic-2026: «lo más autónomo posible») · Lo que Eco hace por la persona. Siempre en dos pasos: Eco
 * propone, la persona toca «Sí, hazlo» y solo entonces se hace, con las mismas reglas y permisos de su pantalla. Todo se
 * puede deshacer. No toca dinero ni lo clínico.
 * eco-13 (Carlos, 26-dic-2026) · También crea, mueve y cancela citas y registra pacientes. Si a la orden le falta algo, `null` es lo que
 * Eco pregunta después. Si la Agenda le avisa al paciente (cancelar siempre lo hace, si está encendido), la propuesta lo dice antes.
 */
const id = z.number().int().positive();
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige una fecha válida.');
const dia = fecha.nullable();
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Elige una hora válida.').nullable();

/** Lo que se le puede pedir. */
export const pedidoEcoSchema = z.discriminatedUnion('que', [
  z.object({ que: z.literal('tarea_crear'), titulo: z.string().trim().min(1, 'Escribe qué hay que hacer.').max(200), fecha, hora }),
  /** eco-18 · Varias de una vez: «llama a cada uno de los que faltaron». */
  z.object({ que: z.literal('tareas_crear'), tareas: z.array(z.object({ titulo: z.string().trim().min(1).max(200), fecha, hora, paciente: id.nullable() })).min(1).max(20) }),
  z.object({ que: z.literal('tarea_hecha'), id }),
  z.object({ que: z.literal('tarea_mover'), id, fecha, hora }),
  z.object({ que: z.literal('cita_confirmar'), id }),
  z.object({ que: z.literal('cita_llegada'), id }),
  /** `medico` 0 = sin médico; null = falta preguntarlo. `uuid`: un segundo toque no crea otra. */
  z.object({ que: z.literal('cita_crear'), paciente: id.nullable(), estudio: id.nullable(), medico: z.number().int().min(0).nullable(), fecha: dia, hora, uuid: z.string().uuid() }),
  z.object({ que: z.literal('cita_mover'), id, fecha: dia, hora }),
  z.object({ que: z.literal('cita_cancelar'), id }),
  z.object({ que: z.literal('paciente_crear'), nombre: z.string().trim().max(80), apellido: z.string().trim().max(80), telefono: z.string().trim().max(20), cedula: z.string().trim().max(20), sexo: z.enum(['M', 'F']).nullable() }),
  /** eco-21 · «Recuerda que prefiero…» y «olvida lo de…»: solo sobre lo suyo. */
  z.object({ que: z.literal('recuerdo_guardar'), texto: z.string().trim().min(3, 'Escribe qué debo recordar.').max(300) }),
  z.object({ que: z.literal('recuerdo_olvidar'), id }),
]);
export type PedidoEco = z.infer<typeof pedidoEcoSchema>;

/** Volver atrás justo lo que Eco acaba de hacer. */
export const deshacerEcoSchema = z.discriminatedUnion('que', [
  z.object({ que: z.literal('tarea_quitar'), id }),
  z.object({ que: z.literal('tareas_quitar'), ids: z.array(id).min(1).max(20) }),
  /** `siguiente` = la que nació al completar una tarea que se repite. */
  z.object({ que: z.literal('tarea_reabrir'), id, siguiente: id.nullable() }),
  z.object({ que: z.literal('tarea_devolver'), id, fecha, hora }),
  z.object({ que: z.literal('cita_pendiente'), id }),
  z.object({ que: z.literal('cita_sin_llegada'), id, pendiente: z.boolean() }),
  z.object({ que: z.literal('cita_quitar'), id }),
  z.object({ que: z.literal('cita_devolver'), id, fecha, hora: hora.unwrap() }),
  /** `avisado`: al paciente ya le llegó que se canceló. */
  z.object({ que: z.literal('cita_reabrir'), id, estado: z.enum(['pendiente', 'confirmada']), avisado: z.boolean() }),
  z.object({ que: z.literal('paciente_quitar'), id }),
  z.object({ que: z.literal('recuerdo_quitar'), id }),
  z.object({ que: z.literal('recuerdo_devolver'), id }),
]);
export type DeshacerEco = z.infer<typeof deshacerEcoSchema>;

export const hacerEcoSchema = z.union([z.object({ pedido: pedidoEcoSchema }), z.object({ deshacer: deshacerEcoSchema })]);
export type HacerEco = z.infer<typeof hacerEcoSchema>;

/** Lo que Eco enseña antes de hacer nada. */
export interface PropuestaEco { pedido: PedidoEco; titulo: string; filas: { txt: string; valor: string }[] }
/** Varias se parecen: la persona elige cuál y Eco la propone. */
export interface ElegirEco { txt: string; pedido: PedidoEco }
export interface HechoEco { texto: string; /** Lo que se dice en voz alta si el texto nombra a un paciente: en la recepción se oye. */ voz?: string; accion: AccionEco | null; deshacer: DeshacerEco | null; /** eco-13 · De qué cita o paciente se habla ahora. */ contexto?: ContextoEco }

/** eco-13 · De qué se viene hablando, para entender «muévela para el jueves a las 3» o contestar «a las 3» a lo que Eco preguntó. */
export const contextoEcoSchema = z.object({ pedido: pedidoEcoSchema.optional(), /** Eco preguntó un dato (si no, ya lo había propuesto y esto lo corrige). */ falta: z.boolean().optional(), cita: id.optional(), paciente: id.optional() });
export type ContextoEco = z.infer<typeof contextoEcoSchema>;
