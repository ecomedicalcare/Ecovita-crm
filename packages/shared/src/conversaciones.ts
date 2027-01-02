import { z } from 'zod';

/**
 * eco-8b (Carlos, 26-dic-2026; Messenger, 1-ene-2027): la recepcionista por WhatsApp, Instagram y Messenger, directo con Meta, y la bandeja donde la clínica lee y
 * contesta. Los datos del paciente no se piden en el chat: la reserva se termina en /reservar.
 */
export const CANALES_CHAT = ['whatsapp', 'instagram', 'messenger'] as const;
export type CanalChat = (typeof CANALES_CHAT)[number];
export const NOMBRE_CHAT: Record<CanalChat, string> = { whatsapp: 'WhatsApp', instagram: 'Instagram', messenger: 'Messenger' };
/** «WhatsApp e Instagram», «WhatsApp, Instagram y Messenger». */
export const nombrarCanales = (c: readonly CanalChat[], tipo: 'conjunction' | 'disjunction' = 'conjunction') => new Intl.ListFormat('es', { type: tipo }).format(c.map((x) => NOMBRE_CHAT[x]));
/** Meta solo deja contestar gratis o casi gratis mientras no pasen 24 horas del último mensaje del paciente. */
export const HORAS_VENTANA = 24;
export const MAX_MENSAJE_CHAT = 900;

export type AutorMensaje = 'paciente' | 'recepcionista' | 'persona';
export type EstadoMensajeChat = 'recibido' | 'enviando' | 'enviado' | 'entregado' | 'leido' | 'fallido';
export interface MensajeChat { id: number; /** Por dónde se escribió: el hilo puede juntar varios canales de la misma persona. */ canal: CanalChat; autor: AutorMensaje; quien: string | null; texto: string; estado: EstadoMensajeChat; error: string | null; en: string }
export interface FilaConversacion {
  id: number; canal: CanalChat; nombre: string; telefono: string | null; estado: 'auto' | 'persona'; pendiente: boolean;
  ultimo: string; ultimo_autor: AutorMensaje; en: string;
  /** Ronda 3: escribió algo que puede ser una emergencia, desde cuándo espera (ISO), a quién se le asignó y sus etiquetas. */
  urgente: boolean; espera: string | null; atiende: string | null; atiende_id: number | null; etiquetas: string[];
  /** El mensaje donde se encontró lo que se buscó. */
  hallado?: string | null;
}
/** Qué conversaciones se ven. «Sin asignar»: esperan a la clínica o las llevaba alguien, y no son de nadie. */
export const VISTAS_CHAT = ['pendientes', 'mias', 'sin_asignar', 'todas'] as const;
export type VistaChat = (typeof VISTAS_CHAT)[number];
export interface ListaConversaciones {
  filas: FilaConversacion[]; total: number; pagina: number; paginas: number; pendientes: number; encendidos: CanalChat[];
  cuentas: Record<VistaChat, number>;
  etiquetas: { nombre: string; n: number }[];
  /** Minutos de espera a partir de los que se avisa. */
  limite: number;
  /** Quién puede llevar una conversación. */
  personas: { id: number; nombre: string }[];
  yo: number;
}
export interface NotaChat { id: number; quien: string | null; mia: boolean; texto: string; en: string }
/** Lo que Ecognia le envió solo (Comunicación, ronda 3): recordatorios, cambios de cita… `cita`: para abrirla en la Agenda. */
export interface EnvioChat { id: number; canal: 'whatsapp' | 'sms' | 'correo'; que: string; texto: string | null; ok: boolean; en: string; cita: number | null }
/** Otra conversación de la misma persona, confirmada por alguien de la clínica. */
export interface HiloUnido { id: number; canal: CanalChat; nombre: string; telefono: string | null; /** Por ese canal todavía espera respuesta. */ pendiente: boolean }
/** `con`: los canales que ya tiene unidos, que entran con ella. */
export interface CandidataChat extends HiloUnido { en: string; con: CanalChat[] }
export interface CitaChat { id: number; fecha: string; estado: string; que: string; medico: string | null }
/** Los pacientes con ese teléfono: una familia puede compartirlo. Lo que la persona no tiene permiso de ver viene en null. */
export interface PacienteChat { id: number; nombre: string; edad: number | null; seguro: string | null; proximas: CitaChat[] | null; ultima: CitaChat | null }
export interface FichaConversacion { pacientes: PacienteChat[]; /** Citas con ese teléfono y sin expediente. */ sueltas: CitaChat[]; citas: boolean }
export interface DetalleConversacion extends FilaConversacion {
  mensajes: MensajeChat[];
  notas: NotaChat[];
  envios: EnvioChat[];
  unidas: HiloUnido[];
  /** El paciente con ese teléfono (el de WhatsApp, también si está unido), si hay uno (tanda L). `otros`: cuántos más comparten el número; entonces no se sabe cuál escribe. */
  paciente: { id: number; nombre: string; otros: number } | null;
  /** Hasta cuándo se le puede escribir (ISO); null si ya pasaron las 24 horas. */
  hasta: string | null;
  /** Lo que la IA puede hacer aquí; las dos nacen apagadas. */
  ia: { sugerir: boolean; resumir: boolean };
}
export const MAX_NOTA_CHAT = 1000;
export const MAX_ETIQUETAS_CHAT = 12;
export const ETIQUETAS_CHAT_DEF = ['Precio', 'Seguro', 'Cita', 'Resultados', 'Reclamo'] as const;
const idChat = z.number().int().positive();
export const notaChatSchema = z.object({ id: idChat, texto: z.string().trim().min(1, 'Escribe la nota.').max(MAX_NOTA_CHAT, `Hasta ${MAX_NOTA_CHAT} caracteres.`) });
export const asignarChatSchema = z.object({ id: idChat, usuario: z.number().int().positive().nullable() });
export const unirChatSchema = z.object({ id: idChat, con: idChat }).refine((v) => v.id !== v.con);
export const etiquetarChatSchema = z.object({ id: idChat, etiqueta: z.string().trim().min(1).max(30), poner: z.boolean() });

/** Plantillas aprobadas por Meta: lo único que se puede mandar pasadas las 24 horas. `campos`: los huecos, en orden. */
export interface PlantillaChat { nombre: string; idioma: string; categoria: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION'; titulo: string; texto: string; pie: string; campos: string[]; nombrados: boolean }
export interface PlantillasChat { plantillas: PlantillaChat[]; /** Falta el identificador de la cuenta de WhatsApp Business. */ falta_cuenta: boolean; /** Aprobadas que Ecognia no sabe mandar (con foto, con enlace que cambia…). */ omitidas: number }
export const plantillaChatSchema = z.object({
  id: idChat, nombre: z.string().regex(/^[a-z0-9_]{1,512}$/), idioma: z.string().regex(/^[a-zA-Z_]{2,10}$/),
  campos: z.array(z.string().trim().min(1, 'Llena todos los espacios.').max(300, 'Hasta 300 caracteres.').regex(/^[^\n\t]*$/, 'Sin saltos de línea.')).max(20),
});
/** El texto con los huecos llenos, tal como lo lee el paciente. */
export const llenarPlantilla = (p: Pick<PlantillaChat, 'titulo' | 'texto' | 'pie' | 'campos'>, valores: readonly string[]) =>
  [p.titulo, p.texto.replace(/\{\{\s*(\w+)\s*\}\}/g, (todo, k: string) => valores[p.campos.indexOf(k)]?.trim() || todo), p.pie].filter(Boolean).join('\n\n');

/** Lo que la clínica decide de la bandeja (Comunicación › Canales). */
export const ajustesBandejaSchema = z.object({
  limite: z.number().int('Sin decimales.').min(1, 'Pon 1 o más.').max(1440, 'Hasta 1,440 (un día).'),
  etiquetas: z.array(z.string().trim().min(1).max(30, 'Cada etiqueta, hasta 30 letras.')).max(MAX_ETIQUETAS_CHAT, `Hasta ${MAX_ETIQUETAS_CHAT} etiquetas.`),
  sugerir: z.boolean(), resumir: z.boolean(),
});
export type AjustesBandeja = z.infer<typeof ajustesBandejaSchema>;
export interface PanelBandeja extends AjustesBandeja { /** Hay una IA con clave guardada. */ con_ia: boolean; tope: number; gastado: number }

/** Las cifras de los últimos 7 días, con los 7 de antes para comparar. */
export interface SemanaConversaciones {
  desde: string; hasta: string;
  escribieron: number; escribieron_antes: number;
  /** Mitad de las veces, la primera respuesta de una persona llegó en estos segundos o menos. */
  respuesta: number | null; respuesta_antes: number | null; respuestas: number;
  citas_clinica: number; citas_recepcionista: number; citas_antes: number;
  /** Las que atendió sola la recepcionista, de las que escribieron. */
  solas: number;
  etiquetas: { nombre: string; n: number }[];
}

export const contestarChatSchema = z.object({
  /** El último mensaje del paciente que se había visto: si llegó otro después, sigue por contestar. */
  visto: z.number().int().nonnegative().optional(),
  id: z.number().int().positive(),
  texto: z.string().trim().min(1, 'Escribe la respuesta.').max(MAX_MENSAJE_CHAT, `Hasta ${MAX_MENSAJE_CHAT} caracteres.`),
});

/** Comunicación › Canales › WhatsApp, Instagram y Messenger. Las claves entran y no vuelven a salir. */
const clave = z.string().trim().max(1000, 'Es demasiado larga. Revisa que copiaste solo la clave.').regex(/^\S*$/, 'La clave no lleva espacios.').default('');
export const guardarCanalSchema = z.object({
  canal: z.enum(CANALES_CHAT),
  activo: z.boolean(),
  /** WhatsApp: el «identificador del número de teléfono» de Meta. */
  numero: z.string().trim().regex(/^\d{0,20}$/, 'Son solo números, sin espacios ni guiones.').default(''),
  /** WhatsApp: el identificador de la cuenta de WhatsApp Business; con él se leen las plantillas aprobadas. */
  negocio: z.string().trim().regex(/^\d{0,25}$/, 'Son solo números, sin espacios ni guiones.').default(''),
  token: clave,
  secreto: clave,
  /** Respuestas automáticas por mes. Meta regala 1,000 al mes por número de WhatsApp. */
  tope: z.number().int('Sin decimales.').min(0, 'Pon 0 o más.').max(100_000, 'Hasta 100,000.').default(1000),
});
export type GuardarCanal = z.infer<typeof guardarCanalSchema>;
export interface EstadoCanalChat { canal: CanalChat; activo: boolean; numero: string; negocio: string; con_token: boolean; con_secreto: boolean; cuenta: string }
export interface PanelCanales {
  canales: Record<CanalChat, EstadoCanalChat>;
  webhook: string;
  verificar: string;
  tope: number;
  /** Mensajes de WhatsApp enviados este mes, por la recepcionista y por la clínica. */
  enviados_mes: number;
}
