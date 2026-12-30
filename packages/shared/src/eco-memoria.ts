import { z } from 'zod';
import { PUBLICOS_GLOBO } from './eco-globo.js';

/**
 * eco-20 (Carlos, 29-dic-2026) · Lo que Eco recuerda de cada persona y las guías de trabajo de la clínica. Las dos se le dan a la IA de
 * pago con cada pregunta; no cambian los permisos ni el «Sí, hazlo», y no admiten nombres, cédulas ni teléfonos.
 */
export const ECO_MEMORIA = { recuerdos: 30, texto: 160, guias: 20, cuando: 80, haz: 400 } as const;

export interface RecuerdoEco { id: number; texto: string }
/** `puede`: esta persona puede usar la IA de pago, que es quien lo aplica. */
export interface MemoriaEco { puede: boolean; recuerdos: RecuerdoEco[] }

export const guiaEcoSchema = z.object({
  id: z.number().int().min(0),
  /** Se lee después de «Cuando…»: «alguien falte a su cita». */
  cuando: z.string().trim().min(5, 'Escribe cuándo se sigue.').max(ECO_MEMORIA.cuando, `Hasta ${ECO_MEMORIA.cuando} letras.`),
  haz: z.string().trim().min(5, 'Escribe qué hay que hacer.').max(ECO_MEMORIA.haz, `Hasta ${ECO_MEMORIA.haz} letras.`),
  publico: z.array(z.enum(PUBLICOS_GLOBO)).max(PUBLICOS_GLOBO.length),
  activa: z.boolean(),
});
/** «Probar» en una guía: ¿esa pregunta la activa? */
export const probarGuiaSchema = z.object({ cuando: z.string().trim().min(1).max(ECO_MEMORIA.cuando), texto: z.string().trim().min(3).max(300) });
export type GuiaEco = z.infer<typeof guiaEcoSchema>;
/** `lista`: la IA de pago está encendida y ayuda sola; si no, las guías esperan. */
export interface PanelGuias { guias: GuiaEco[]; lista: boolean }
