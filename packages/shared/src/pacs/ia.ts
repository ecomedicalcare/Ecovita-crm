import type { TextosInforme } from './informe.js';

/** Asistente de IA del informe (pacs-ai.php): sugerir un borrador de las 4 secciones y chat guardado por estudio. */
export interface UsoIaPacs { usadas: number; limite: number; restantes: number; reinicio: string }
export interface EstadoIaPacs extends UsoIaPacs { activa: boolean; configurada: boolean; proveedor: 'claude' | 'gemini'; modelo: string }
export interface SugerenciaIaPacs { textos: TextosInforme; uso: UsoIaPacs; proveedor: string }
export interface MensajeIaPacs { rol: 'user' | 'assistant'; contenido: string; creado: string }
export interface RespChatIaPacs { respuesta: string; uso: UsoIaPacs; proveedor: string }
