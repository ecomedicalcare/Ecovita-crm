import { z } from 'zod';

/**
 * Reserva pública de citas (lim-3): la página /reservar de Ecognia y el formulario de la página web de la clínica envían
 * esto a POST /api/publico/cita. Las MISMAS reglas en el navegador y en la API. La fecha admite los formatos que manda un
 * formulario web (AAAA-MM-DD o DD/MM/AAAA); la API la normaliza y revisa el rango de días y el horario de la clínica.
 */
const digitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const texto = (max: number) => z.preprocess((v) => String(v ?? '').replace(/<[^>]*>/g, '').trim(), z.string().max(max));

export const MENSAJES_RESERVA = {
  nombre: 'Escribe tu nombre y apellido (al menos 3 letras).',
  estudio: 'Elige el servicio o escribe el estudio (de 3 a 100 caracteres).',
  email: 'Escribe un correo válido, por ejemplo nombre@correo.com.',
  telefono: 'Escribe un teléfono de 10 a 15 dígitos.',
  fecha: 'Elige el día de la cita.',
  hora: 'Elige una hora libre.',
  documento: 'La cédula o el pasaporte tiene de 5 a 20 letras o números.',
} as const;

export const ReservaWebSchema = z
  .object({
    nombre: texto(120).pipe(z.string().min(3, MENSAJES_RESERVA.nombre)),
    documento: texto(20).pipe(z.string().refine((v) => v === '' || /^[A-Za-z0-9-]{5,20}$/.test(v), MENSAJES_RESERVA.documento)),
    email: texto(150).pipe(z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, MENSAJES_RESERVA.email)),
    telefono: z.preprocess(digitos, z.string().regex(/^\d{10,15}$/, MENSAJES_RESERVA.telefono)),
    fecha: texto(10).pipe(z.string().min(1, MENSAJES_RESERVA.fecha)),
    hora: texto(5).pipe(z.string().refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), MENSAJES_RESERVA.hora)),
    item_id: z.preprocess((v) => Number(v) || 0, z.number().int().min(0)),
    estudio: texto(150),
    mensaje: texto(2000),
  })
  // Con un servicio elegido, el estudio sale de él; sin servicio (formulario libre de la web), hay que escribirlo.
  .refine((r) => r.item_id > 0 || (r.estudio.length >= 3 && r.estudio.length <= 100), { message: MENSAJES_RESERVA.estudio, path: ['estudio'] });

export type ReservaWeb = z.infer<typeof ReservaWebSchema>;

/** Lo que la página /reservar necesita para empezar (GET /api/publico/cita): nada privado. */
export interface ConfigReserva {
  servicios: { id: number; nombre: string; precio: number; duracion: number }[];
  captcha: { tipo: 'turnstile' | 'recaptcha' | ''; sitekey: string };
  dias: { min: number; max: number };
  clinica: { nombre: string; logo: string; telefono: string; whatsapp: string; direccion: string };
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
  msg: string;
}
