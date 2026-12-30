import { z } from 'zod';

/**
 * eco-8b (Carlos, 26-dic-2026): la recepcionista por WhatsApp e Instagram, directo con Meta, y la bandeja donde la clínica lee y
 * contesta. Los datos del paciente no se piden en el chat: la reserva se termina en /reservar.
 */
export const CANALES_CHAT = ['whatsapp', 'instagram'] as const;
export type CanalChat = (typeof CANALES_CHAT)[number];
export const NOMBRE_CHAT: Record<CanalChat, string> = { whatsapp: 'WhatsApp', instagram: 'Instagram' };
/** Meta solo deja contestar gratis o casi gratis mientras no pasen 24 horas del último mensaje del paciente. */
export const HORAS_VENTANA = 24;
export const MAX_MENSAJE_CHAT = 900;

export type AutorMensaje = 'paciente' | 'recepcionista' | 'persona';
export type EstadoMensajeChat = 'recibido' | 'enviando' | 'enviado' | 'entregado' | 'leido' | 'fallido';
export interface MensajeChat { id: number; autor: AutorMensaje; quien: string | null; texto: string; estado: EstadoMensajeChat; error: string | null; en: string }
export interface FilaConversacion {
  id: number; canal: CanalChat; nombre: string; telefono: string | null; estado: 'auto' | 'persona'; pendiente: boolean;
  ultimo: string; ultimo_autor: AutorMensaje; en: string;
}
export interface ListaConversaciones { filas: FilaConversacion[]; total: number; pagina: number; paginas: number; pendientes: number; encendidos: CanalChat[] }
export interface DetalleConversacion extends FilaConversacion {
  mensajes: MensajeChat[];
  atiende: string | null;
  /** El paciente con ese teléfono (WhatsApp), si hay uno (tanda L). */
  paciente: { id: number; nombre: string } | null;
  /** Hasta cuándo se le puede escribir (ISO); null si ya pasaron las 24 horas. */
  hasta: string | null;
}
export const contestarChatSchema = z.object({
  id: z.number().int().positive(),
  texto: z.string().trim().min(1, 'Escribe la respuesta.').max(MAX_MENSAJE_CHAT, `Hasta ${MAX_MENSAJE_CHAT} caracteres.`),
});

/** Configuraciones › Asistente IA › Recepcionista › WhatsApp e Instagram. Las claves entran y no vuelven a salir. */
const clave = z.string().trim().max(1000, 'Es demasiado larga. Revisa que copiaste solo la clave.').regex(/^\S*$/, 'La clave no lleva espacios.').default('');
export const guardarCanalSchema = z.object({
  canal: z.enum(CANALES_CHAT),
  activo: z.boolean(),
  /** WhatsApp: el «identificador del número de teléfono» de Meta. */
  numero: z.string().trim().regex(/^\d{0,20}$/, 'Son solo números, sin espacios ni guiones.').default(''),
  token: clave,
  secreto: clave,
  /** Respuestas automáticas por mes. Meta regala 1,000 al mes por número de WhatsApp. */
  tope: z.number().int('Sin decimales.').min(0, 'Pon 0 o más.').max(100_000, 'Hasta 100,000.').default(1000),
});
export type GuardarCanal = z.infer<typeof guardarCanalSchema>;
export interface EstadoCanalChat { canal: CanalChat; activo: boolean; numero: string; con_token: boolean; con_secreto: boolean; cuenta: string }
export interface PanelCanales {
  canales: Record<CanalChat, EstadoCanalChat>;
  webhook: string;
  verificar: string;
  tope: number;
  /** Mensajes de WhatsApp enviados este mes, por la recepcionista y por la clínica. */
  enviados_mes: number;
}
