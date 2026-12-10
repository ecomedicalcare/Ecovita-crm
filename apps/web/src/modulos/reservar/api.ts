import type { ConfigReserva, HorasReserva, MiCita, MiCitaAccion, RespuestaMiCita, RespuestaReserva } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Reserva pública (lim-3): sin sesión; la API solo da servicios, días, contacto de la clínica y horas libres sin nombres. */
export const B = '/api/publico/cita';
export const claveHoras = (fecha: string, item: number) => `${B}/horas?fecha=${fecha}&item=${item}`;
export const pedirConfig = (s?: AbortSignal) => api<ConfigReserva>(B, { signal: s });
export const pedirHoras = (clave: string) => (s?: AbortSignal) => api<HorasReserva>(clave, { signal: s, cache: 'no-store' });
export const enviarReserva = (d: Record<string, unknown>) =>
  api<RespuestaReserva>(B, { method: 'POST', body: JSON.stringify(d), headers: { Accept: 'application/json' } });

/** «Mi cita» (lim-3b): el código firmado del enlace del correo da acceso solo a esa cita. */
export const M = '/api/publico/mi-cita';
export const claveMiCita = (c: string) => `${M}?c=${encodeURIComponent(c)}`;
export const claveHorasMiCita = (c: string, fecha: string) => `${M}/horas?c=${encodeURIComponent(c)}&fecha=${fecha}`;
export const pedirMiCita = (clave: string) => (s?: AbortSignal) => api<MiCita>(clave, { signal: s, cache: 'no-store' });
export const enviarMiCita = (d: MiCitaAccion) => api<RespuestaMiCita>(M, { method: 'POST', body: JSON.stringify(d), headers: { Accept: 'application/json' } });
