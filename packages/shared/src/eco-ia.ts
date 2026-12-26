import { z } from 'zod';

/**
 * eco-7 · La IA de pago de Eco: opcional, apagada de fábrica, con permiso por persona y con tope. Solo se usa cuando Eco no
 * supo contestar y la persona lo pide. Plan: docs/plan-eco-gratis.md.
 */
export const preguntarIaEcoSchema = z.object({ texto: z.string().trim().min(1, 'Escribe tu pregunta.').max(300, 'Escribe la pregunta en menos de 300 letras.'), pagina: z.string().max(200).default(''),
  /** La pregunta que Eco no supo: si la IA halla el tema, queda sugerido para enseñárselo. */
  turno: z.number().int().positive().nullish() });
export type PreguntarIaEco = z.input<typeof preguntarIaEcoSchema>;

export const ECO_IA_TOPES = { mes: { min: 1, max: 500, def: 10 }, dia: { min: 1, max: 200, def: 20 } } as const;
export const ajustesIaEcoSchema = z.object({
  activa: z.boolean(),
  /** Dólares al mes entre todos. */
  tope_mes: z.coerce.number({ message: 'Escribe el tope en dólares.' }).min(1, 'El tope va de US$1 a US$500.').max(500, 'El tope va de US$1 a US$500.'),
  /** Preguntas por persona al día. */
  tope_dia: z.coerce.number({ message: 'Escribe cuántas preguntas.' }).int('Escribe un número entero.').min(1, 'De 1 a 200 preguntas.').max(200, 'De 1 a 200 preguntas.'),
  /** '' = el modelo de Configuraciones › IA y APIs. */
  modelo: z.string().trim().max(80).regex(/^[\w.:-]*$/, 'Ese modelo no es válido.'),
});
export type AjustesIaEco = z.infer<typeof ajustesIaEcoSchema>;

export interface PanelIaEco extends AjustesIaEco {
  proveedor: string;
  /** Hay clave del proveedor en Configuraciones › IA y APIs (o en el servidor). */
  con_clave: boolean;
  modelo_general: string;
  /** Lo que cuesta, más o menos, una pregunta con cada modelo (dólares); null = Ecognia no conoce su precio y cuenta de más. */
  modelos: { id: string; costo: number | null }[];
  uso: { preguntas: number; gastado: number; personas: number };
}
