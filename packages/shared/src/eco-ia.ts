import { z } from 'zod';

/**
 * eco-7 y eco-7b · La IA de pago de Eco: opcional, apagada de fábrica, con permiso por persona y con tope. Conversa de cualquier
 * tema, busca en internet, escribe documentos y pide imágenes (Carlos, 26-dic-2026). Plan: docs/plan-eco-gratis.md.
 */
export const ECO_IA_LARGO = 4000;
/** Lo que se manda de la conversación: los turnos más nuevos que quepan. */
export const ECO_IA_HILO = { turnos: 20, letras: 40_000 } as const;
const turnoHilo = z.object({ rol: z.enum(['user', 'assistant']), texto: z.string().trim().min(1).max(20_000) });
export type TurnoHiloEco = z.infer<typeof turnoHilo>;

export const preguntarIaEcoSchema = z.object({ texto: z.string().trim().min(1, 'Escribe tu pregunta.').max(ECO_IA_LARGO, `Escribe hasta ${ECO_IA_LARGO} letras.`), pagina: z.string().max(200).default(''),
  /** La pregunta que Eco no supo: si la IA halla el tema, queda sugerido para enseñárselo. */
  turno: z.number().int().positive().nullish(),
  /** Lo hablado con la IA en esta conversación. Nunca lo que contestó Ecognia: puede traer cifras o pacientes. */
  hilo: z.array(turnoHilo).max(ECO_IA_HILO.turnos).default([]) });
export type PreguntarIaEco = z.input<typeof preguntarIaEcoSchema>;

export const FORMAS_IMAGEN = ['cuadrada', 'horizontal', 'vertical'] as const;
export type FormaImagen = (typeof FORMAS_IMAGEN)[number];
export const imagenEcoSchema = z.object({ descripcion: z.string().trim().min(3, 'Describe la imagen.').max(ECO_IA_LARGO), forma: z.enum(FORMAS_IMAGEN).default('cuadrada') });
export type PedirImagenEco = z.input<typeof imagenEcoSchema>;
/** La imagen, lista para enseñarla (data:image/…). No se guarda en Ecognia. */
export interface ImagenEco { imagen: string }
/** El documento que escribió la IA, en el formato sencillo de `eco-documento.ts`. */
export interface DocumentoEco { titulo: string; contenido: string }
export interface FuenteEco { titulo: string; url: string }

/** Lo que esta persona puede pedirle a la IA de pago. */
export interface PuedeIaEco { internet: boolean; imagenes: boolean; /** eco-18 · Ayuda sola cuando Eco no entiende. */ sola: boolean }

export const ECO_IA_TOPES = { mes: { min: 1, max: 500, def: 10 }, dia: { min: 1, max: 200, def: 50 } } as const;
export const ajustesIaEcoSchema = z.object({
  activa: z.boolean(),
  /** Dólares al mes entre todos. */
  tope_mes: z.coerce.number({ message: 'Escribe el tope en dólares.' }).min(1, 'El tope va de US$1 a US$500.').max(500, 'El tope va de US$1 a US$500.'),
  /** Preguntas por persona al día. */
  tope_dia: z.coerce.number({ message: 'Escribe cuántas preguntas.' }).int('Escribe un número entero.').min(1, 'De 1 a 200 preguntas.').max(200, 'De 1 a 200 preguntas.'),
  /** '' = el modelo de Configuraciones › IA y APIs. */
  modelo: z.string().trim().max(80).regex(/^[\w.:-]*$/, 'Ese modelo no es válido.'),
  /** eco-7b · Puede buscar en internet y crear imágenes. */
  internet: z.boolean().default(true),
  imagenes: z.boolean().default(true),
  /** eco-18 · Lo que Eco no entiende pasa solo a la IA; apagado, la persona toca «Preguntarle a la IA». */
  sola: z.boolean().default(true),
});
export type AjustesIaEco = z.infer<typeof ajustesIaEcoSchema>;

export interface PanelIaEco extends AjustesIaEco {
  proveedor: string;
  /** Hay clave del proveedor en Configuraciones › IA y APIs (o en el servidor). */
  con_clave: boolean;
  modelo_general: string;
  /** Lo que cuesta, más o menos, una pregunta con cada modelo (dólares); null = Ecognia no conoce su precio y cuenta de más. */
  modelos: { id: string; costo: number | null }[];
  /** El proveedor elegido sabe buscar en internet (Claude y Gemini). */
  busca: boolean;
  /** Con qué se crean las imágenes y cuánto cuesta cada una; null = falta la clave de ChatGPT o de Gemini. */
  imagen: { proveedor: string; costo: number } | null;
  uso: { preguntas: number; gastado: number; personas: number; imagenes: number };
}
