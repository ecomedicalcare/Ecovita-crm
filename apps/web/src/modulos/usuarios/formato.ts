import { ROLES_INFO } from '@ecovita/shared';

/** Ayudas de la lista de usuarios (gestionar-usuarios.js): rol y conexión. */
export const ACENTO = 'var(--ck-acc)';
export const rolInfo = (r: string) => ROLES_INFO[r] ?? ([r, 'user-round', '#64748b', ''] as const);
/** «Conectado ahora» = alguna sesión con actividad en los últimos 15 minutos. */
export const conectado = (actividad: string | null) => !!actividad && Date.now() - new Date(actividad).getTime() < 15 * 60_000;
