import { z } from 'zod';
import type { ConfigReserva, ServicioWeb } from './reserva-web.js';

/**
 * eco-8 (Carlos, 26-dic-2026): la recepcionista de la página de reservas. Contesta con reglas propias; la IA, si se enciende, solo interpreta. Los datos del
 * paciente nunca se piden en la conversación: la reserva se termina en el formulario de siempre o, con `citas` encendido, en
 * uno corto dentro del chat (WhatsApp, Instagram y Messenger: pasos fijos que la IA nunca lee), siempre con su consentimiento.
 */
const FECHA = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default('');
export const contextoRecepcionSchema = z.object({
  item: z.number().int().min(0).default(0),
  fecha: FECHA,
  turno: z.enum(['', 'manana', 'tarde']).default(''),
});
/** Lo que se lleva de una pregunta a la otra: el servicio, el día y la parte del día. Nada de la persona. */
export type ContextoRecepcion = z.infer<typeof contextoRecepcionSchema>;

export const preguntaRecepcionSchema = z.object({
  texto: z.string().trim().min(1, 'Escriba su pregunta.').max(300, 'Escriba una pregunta más corta.'),
  contexto: contextoRecepcionSchema.default({ item: 0, fecha: '', turno: '' }),
  /** Tocó un servicio de la lista. */
  elige: z.number().int().min(0).default(0),
  /** Reserva en inglés: la recepcionista entiende y contesta en inglés. */
  idioma: z.enum(['es', 'en']).catch('es').default('es'),
});

/** Horas libres de un día, listas para tocar. */
export interface TurnosRecepcion { fecha: string; horas: string[] }
export interface RespuestaRecepcion {
  texto: string;
  /** Señal de alarma: se ve en rojo y con el botón de llamar al 911. */
  urgente?: boolean;
  /** Teléfono de ayuda además del 911. */
  linea?: { nombre: string; numero: string };
  servicios?: Pick<ServicioWeb, 'id' | 'nombre' | 'precio' | 'duracion'>[];
  /** Con el servicio ya elegido (en `contexto.item`). */
  turnos?: TurnosRecepcion[];
  /** Enseña llamar, WhatsApp y cómo llegar. */
  contacto?: boolean;
  /** Ronda 5: no hay hora (o no la que pidió) y se ofrece la lista de espera. */
  espera?: boolean;
  /** Ofrece «Que me llamen». */
  llamada?: boolean;
  /** Preguntas para tocar. */
  opciones: string[];
  contexto: ContextoRecepcion;
}

const texto = (max: number) => z.preprocess((v) => String(v ?? '').replace(/<[^>]*>/g, '').trim(), z.string().max(max, `Hasta ${max} caracteres.`));
export const mensajeRecepcionSchema = z.object({
  nombre: texto(120).pipe(z.string().min(3, 'Escriba su nombre y apellido.')),
  telefono: z.preprocess((v) => String(v ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), z.string().regex(/^\d{10}$/, 'Escriba un teléfono de 10 dígitos. Ejemplo: (809) 555-0100.')),
  mensaje: texto(500).pipe(z.string().min(3, 'Escriba en qué le ayudamos.')),
  acepta: z.preprocess((v) => v === true, z.boolean().refine((v) => v, 'Para enviarlo debe aceptar el aviso de privacidad.')),
  idioma: z.enum(['es', 'en']).catch('es').default('es'),
});

/** Ronda 5 · La cita que se reserva dentro del chat de /reservar: lo mínimo, con el servicio y la hora ya elegidos. */
export const citaPorChatSchema = z.object({
  item: z.number().int().positive('Elija el servicio.'),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elija el día de la cita.'),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Elija una hora libre.'),
  nombre: texto(120).pipe(z.string().regex(/^\p{L}[\p{L}'’.-]*(\s+\p{L}[\p{L}'’.-]*)+$/u, 'Escriba nombre y apellido.')),
  telefono: z.preprocess((v) => String(v ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), z.string().regex(/^\d{10}$/, 'Escriba un teléfono de 10 dígitos. Ejemplo: (809) 555-0100.')),
  email: texto(150).pipe(z.string().refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Escriba un correo válido, por ejemplo nombre@correo.com.')),
  /** 0 = sin seguro. */
  ars_id: z.number().int().min(0).default(0),
  acepta: z.preprocess((v) => v === true, z.boolean().refine((v) => v, 'Para reservar debe aceptar el aviso de privacidad.')),
  idioma: z.enum(['es', 'en']).catch('es').default('es'),
});
export type CitaPorChat = z.infer<typeof citaPorChatSchema>;

/** Configuración › Inteligencia › Asistente IA › Recepcionista. */
export const ajustesRecepcionSchema = z.object({
  activa: z.boolean(),
  saludo: z.string().trim().max(300, 'Hasta 300 caracteres.'),
  /** A quién le llega, como tarea, el «Que me llamen». 0 = no se ofrece. */
  usuario_id: z.number().int().min(0),
  /** Ronda 4: la IA interpreta lo que las reglas no entienden. Apagada de fábrica. */
  ia: z.boolean().default(false),
  /** Ronda 5: reserva, cambia, cancela y anota en la lista de espera sin salir del chat. Apagada de fábrica. */
  citas: z.boolean().default(false),
});
export type AjustesRecepcion = z.infer<typeof ajustesRecepcionSchema>;
export const respuestaClinicaSchema = z.object({
  id: z.number().int().min(0).default(0),
  /** Viene de una pregunta que no supo: esa pregunta queda atendida. */
  clave: z.string().max(200).default(''),
  pregunta: z.string().trim().min(3, 'Escriba la pregunta.').max(200, 'Hasta 200 caracteres.'),
  respuesta: z.string().trim().min(3, 'Escriba la respuesta.').max(600, 'Hasta 600 caracteres.'),
});
export interface PanelRecepcion extends AjustesRecepcion {
  /** Sin las claves del captcha la reserva en línea no recibe citas. */
  reserva_disponible: boolean;
  /** Hay una IA con clave. */
  con_ia: boolean;
  tope: number;
  gastado: number;
  /** Frases que entendió la IA en 30 días. */
  entendidas: number;
  usuarios: { id: number; nombre: string }[];
  resumen: { preguntas: number; reservas: number; mensajes: number; emergencias: number };
  /** Los últimos 30 días, uno por uno (tanda L). */
  serie: { dia: string; preguntas: number; reservas: number; llamadas: number }[];
  pendientes: { clave: string; pregunta: string; veces: number; ultima: string }[];
  respuestas: { id: number; pregunta: string; respuesta: string }[];
}

/** Ronda 4 · La prueba de Configuración: lo mismo que pregunta un paciente, con la IA o sin ella. No queda en las cifras. */
export const pruebaRecepcionSchema = preguntaRecepcionSchema.extend({ ia: z.boolean().default(false) });
export type PruebaRecepcion = z.infer<typeof pruebaRecepcionSchema>;
/** Quién entendió la frase: las reglas, una respuesta escrita por la clínica, la IA o nadie. */
export type ComoEntendio = 'reglas' | 'clinica' | 'ia' | 'nadie';
export interface RespuestaPrueba {
  r: RespuestaRecepcion;
  como: ComoEntendio;
  /** Lo que sacó de la frase, para leerlo: «Sonografía abdominal», «sábado 9 de enero», «en la mañana». */
  entendio: string[];
  /** Por qué no se usó la IA cuando hacía falta. */
  aviso: string;
  clinica: ConfigReserva['clinica'];
}
export interface ResultadoBanco { total: number; bien: number; fallos: { frase: string; esperado: string; dio: string }[] }
