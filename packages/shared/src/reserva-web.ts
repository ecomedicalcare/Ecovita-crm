import { z } from 'zod';

/**
 * Reserva pública de citas (lim-3): la página /reservar de Ecognia y el formulario de la página web de la clínica envían
 * esto a POST /api/publico/cita. Las MISMAS reglas en el navegador y en la API. La fecha admite los formatos que manda un
 * formulario web (AAAA-MM-DD o DD/MM/AAAA); la API la normaliza y revisa el rango de días y el horario de la clínica.
 */
const digitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const texto = (max: number) =>
  z.preprocess(
    (v) =>
      String(v ?? '')
        .replace(/<[^>]*>/g, '')
        .trim(),
    z.string().max(max),
  );

export const MENSAJES_RESERVA = {
  nombre: 'Escriba su nombre y apellido (al menos 3 letras).',
  estudio: 'Elija el servicio o escriba el estudio (de 3 a 100 caracteres).',
  email: 'Escriba un correo válido, por ejemplo nombre@correo.com.',
  telefono: 'Escriba un teléfono de 10 a 15 dígitos.',
  fecha: 'Elija el día de la cita.',
  hora: 'Elija una hora libre.',
  documento: 'La cédula o el pasaporte tiene de 5 a 20 letras o números.',
} as const;

export const ReservaWebSchema = z
  .object({
    nombre: texto(120).pipe(z.string().min(3, MENSAJES_RESERVA.nombre)),
    documento: texto(20).pipe(
      z.string().refine((v) => v === '' || /^[A-Za-z0-9-]{5,20}$/.test(v), MENSAJES_RESERVA.documento),
    ),
    email: texto(150).pipe(z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, MENSAJES_RESERVA.email)),
    telefono: z.preprocess(digitos, z.string().regex(/^\d{10,15}$/, MENSAJES_RESERVA.telefono)),
    fecha: texto(10).pipe(z.string().min(1, MENSAJES_RESERVA.fecha)),
    hora: texto(5).pipe(
      z.string().refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), MENSAJES_RESERVA.hora),
    ),
    item_id: z.preprocess((v) => Number(v) || 0, z.number().int().min(0)),
    estudio: texto(150),
    mensaje: texto(2000),
  })
  // Con un servicio elegido, el estudio sale de él; sin servicio (formulario libre de la web), hay que escribirlo.
  .refine((r) => r.item_id > 0 || (r.estudio.length >= 3 && r.estudio.length <= 100), {
    message: MENSAJES_RESERVA.estudio,
    path: ['estudio'],
  });

export type ReservaWeb = z.infer<typeof ReservaWebSchema>;

/** Lo que la página /reservar necesita para empezar (GET /api/publico/cita): nada privado. */
/** res-1: un servicio que se ofrece en línea. `categoria` es su grupo; `preparacion`, lo que el paciente hace antes de venir. */
export interface ServicioWeb {
  id: number;
  nombre: string;
  precio: number;
  duracion: number;
  categoria: string;
  preparacion: string;
  destacado: boolean;
}

export interface ConfigReserva {
  servicios: ServicioWeb[];
  captcha: { tipo: 'turnstile' | 'recaptcha' | ''; sitekey: string };
  /** ui-marco-1 (R2): false si la API no aceptaría la reserva (en producción, sin claves del captcha). */
  disponible: boolean;
  dias: { min: number; max: number };
  /** logo-3: logo = ícono cuadrado o, sin él, el principal; logoOscuro = el de fondos oscuros. Vacíos si el grupo «Reserva en línea» está apagado. */
  clinica: { nombre: string; logo: string; logoOscuro: string; telefono: string; whatsapp: string; direccion: string };
  /** res-5 (V3): días que atiende la clínica (0 = domingo) con su horario, para «La clínica» del paso 1. */
  horario: HorarioReserva[];
  /** res-6 (R3): ARS activas para el seguro (opcional) de la reserva. */
  ars: { id: number; nombre: string }[];
  /** eco-8: la recepcionista en línea, si está encendida: su saludo y si ofrece «Que me llamen». */
  recepcion: { saludo: string; llamada: boolean; /** La IA puede leer lo que no entiendan las reglas: se avisa en el chat. */ ia: boolean; /** Ronda 5: la cita se termina dentro del chat. */ citas: boolean } | null;
  /** Minutos que suma cada estudio adicional de la misma cita (la regla de la Agenda). */
  extra_estudio?: number;
}

/** Un día de atención de la clínica: abre y cierra en HH:MM. */
export type HorarioReserva = { dia: number; abre: string; cierra: string };

/** res-2: una semana de la reserva (GET /api/publico/cita/semana): cuántas horas libres hay cada día y la primera. */
export interface DiaSemanaReserva {
  fecha: string;
  libres: number;
  primera: string | null;
  mensaje: string;
}
export interface SemanaReserva {
  desde: string;
  dias: DiaSemanaReserva[];
}

/** Horas del día (GET /api/publico/cita/horas): solo la hora y si está libre, nunca de quién es la cita. */
export interface HorasReserva {
  fecha: string;
  horas: { hora: string; libre: boolean }[];
  mensaje: string;
}

export interface RespuestaReserva {
  ok: true;
  id: number;
  /** res-4: código firmado del enlace «Mi cita» (`/mi-cita?c=…`), para cambiar o cancelar desde la confirmación. */
  codigo: string;
  msg: string;
  /** res-7 (R9): `confirmada` si el paciente eligió una hora libre en /reservar; `pendiente` en el formulario libre. */
  estado: 'confirmada' | 'pendiente';
}

/**
 * «Mi cita» (lim-3b, Carlos 10-dic-2026): con el enlace privado de su correo, el paciente ve su cita y puede cancelarla o
 * cambiar el día y la hora. Solo ve lo suyo: su primer nombre, el servicio, el día, la hora y el estado.
 */
export interface MiCita {
  id: number;
  nombre: string;
  servicio: string;
  fecha: string;
  hora: string;
  estado: string;
  /** Si se puede cambiar o cancelar desde el enlace; si no, `motivo` dice por qué y qué hacer. */
  editable: boolean;
  motivo: string;
  dias: { min: number; max: number };
  clinica: ConfigReserva['clinica'];
  /** Servicio (ítem) de la cita, 0 si no tiene: la semana del cambio cuenta los turnos con su duración. */
  item: number;
}

export const MiCitaAccionSchema = z.discriminatedUnion('accion', [
  z.object({ c: z.string().max(80), accion: z.literal('cancelar') }),
  z.object({
    c: z.string().max(80),
    accion: z.literal('cambiar'),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, MENSAJES_RESERVA.fecha),
    hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, MENSAJES_RESERVA.hora),
  }),
]);
export type MiCitaAccion = z.infer<typeof MiCitaAccionSchema>;

/** Aviso cuando el día y la hora elegidos ya los tiene otra cita (en la pantalla y en la API). */
export const HORA_OCUPADA = 'Esa hora ya está ocupada por otra cita. Elige otra hora libre para que no choquen.';

export interface RespuestaMiCita {
  ok: true;
  estado: string;
  fecha?: string;
  hora?: string;
  msg: string;
}
