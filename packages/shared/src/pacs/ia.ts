import type { TextosInforme } from './informe.js';
import type { ProveedorIa } from '../ia-proveedores.js';
import type { FuenteIaPacs } from './ia-biblioteca.js';

/** Asistente de IA del informe: sugerir un borrador de las 4 secciones y chat guardado por estudio. */
export interface UsoIaPacs { usadas: number; limite: number; restantes: number; reinicio: string }
export interface EstadoIaPacs extends UsoIaPacs { activa: boolean; configurada: boolean; proveedor: ProveedorIa; modelo: string }
export interface SugerenciaIaPacs { textos: TextosInforme; uso: UsoIaPacs; proveedor: string; fuentes?: FuenteIaPacs[] }
export interface MensajeIaPacs { id: number; rol: 'user' | 'assistant'; contenido: string; creado: string; /** Incompleta: se paró o llegó al largo máximo. */ parada?: boolean; /** null = sin marcar. */ util?: boolean | null }
/** Ronda 2 del plan de IA · `titulo`: el comienzo de la primera pregunta. */
export interface ConversacionIaPacs { id: number; titulo: string; creado: string; mensajes: number }
export interface HistorialIaPacs { conversaciones: ConversacionIaPacs[]; conversacion: number | null; mensajes: MensajeIaPacs[] }
/** `respuesta` null: se paró antes de que llegara texto y no se guardó nada. */
export interface RespChatIaPacs { conversacion: number | null; pregunta: number; respuesta: MensajeIaPacs | null; uso: UsoIaPacs; proveedor: string }
/** Qué pasó con una pregunta cuya conexión se cortó. */
export interface EstadoPedidoIa { estado: 'camino' | 'lista' | 'no'; conversacion: number | null }
/** Lo que llega por partes, una línea JSON cada vez. `busca`: está buscando en internet; lo dicho antes sobra. */
export type ParteIaPacs = { t: 'texto'; v: string } | { t: 'busca' } | { t: 'fin'; r: RespChatIaPacs } | { t: 'error'; msg: string; codigo?: string };

/** ia-inf-2: modos del panel del asistente. */
export type ModoIaPacs = 'redactar' | 'hallazgo' | 'revisar';
export const MODOS_IA: { k: ModoIaPacs; t: string; icono: string; ayuda: string; ejemplo: string }[] = [
  { k: 'redactar', t: 'Redactar', icono: 'wand-sparkles', ayuda: 'Qué estudio y cómo salió', ejemplo: 'Ecografía de tiroides normal' },
  { k: 'hallazgo', t: 'Con hallazgo', icono: 'scan-eye', ayuda: 'El hallazgo con sus medidas y su lado', ejemplo: 'Nódulo sólido hipoecoico de 1,2 cm en el lóbulo derecho, más alto que ancho' },
  { k: 'revisar', t: 'Revisar', icono: 'list-checks', ayuda: 'Revisa lo que ya escribiste', ejemplo: '' },
];
export const TIPOS_OBS_IA = { lado: 'Lado', medida: 'Medidas', seguimiento: 'Seguimiento', contradiccion: 'Contradicción', ortografia: 'Ortografía', otro: 'Otro' } as const;
export type TipoObsIa = keyof typeof TIPOS_OBS_IA;
/** Una observación de «Revisar»: dónde, qué y, si se puede, el cambio exacto (buscar → reemplazar). */
export interface ObservacionIaPacs { tipo: TipoObsIa; seccion: keyof TextosInforme; texto: string; buscar: string; reemplazar: string }
export interface RevisionIaPacs { observaciones: ObservacionIaPacs[]; uso: UsoIaPacs; proveedor: string }
