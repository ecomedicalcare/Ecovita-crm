import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';

/**
 * Enlace privado «Mi cita» (lim-3b, Carlos 10-dic-2026): va en el correo de la cita para que el paciente la cambie o la
 * cancele sin llamar. El código es el número de la cita más una firma HMAC con la clave del servidor (128 bits): no se
 * puede adivinar ni pasar de una cita a otra, y no hace falta guardarlo en la base.
 */
const firma = (id: number) =>
  createHmac('sha256', env().MI_CITA_SECRET || env().JWT_ACCESS_SECRET).update(`mi-cita:${id}`).digest('hex').slice(0, 32);

export const tokenCita = (id: number) => `${id}-${firma(id)}`;

/** Dirección completa del enlace, o '' si el servidor no tiene APP_URL (desarrollo): entonces el correo no lo lleva. */
export function enlaceCita(id: number, idioma: 'es' | 'en' = 'es'): string {
  const base = env().APP_URL.replace(/\/$/, '');
  return base ? `${base}/mi-cita?c=${tokenCita(id)}${idioma === 'en' ? '&lang=en' : ''}` : '';
}

/** Número de la cita de un código válido; si no lo es, 404 sin decir por qué. */
export function idDeToken(t: string): number {
  const m = /^(\d{1,12})-([a-f0-9]{32})$/.exec(t);
  const id = m ? Number(m[1]) : 0;
  if (!m || !id || !timingSafeEqual(Buffer.from(m[2]!), Buffer.from(firma(id))))
    throw new HttpError(404, 'El enlace no es válido o ya no existe.', 'no_encontrado');
  return id;
}
