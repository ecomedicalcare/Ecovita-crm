import type { ConfigReserva, HorasReserva, RespuestaReserva } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Reserva pública (lim-3): sin sesión; la API solo da servicios, días, contacto de la clínica y horas libres sin nombres. */
export const B = '/api/publico/cita';
export const claveHoras = (fecha: string, item: number) => `${B}/horas?fecha=${fecha}&item=${item}`;
export const pedirConfig = (s?: AbortSignal) => api<ConfigReserva>(B, { signal: s });
export const pedirHoras = (clave: string) => (s?: AbortSignal) => api<HorasReserva>(clave, { signal: s, cache: 'no-store' });
export const enviarReserva = (d: Record<string, unknown>) =>
  api<RespuestaReserva>(B, { method: 'POST', body: JSON.stringify(d), headers: { Accept: 'application/json' } });
