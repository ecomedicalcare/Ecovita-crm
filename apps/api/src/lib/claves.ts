import { hkdfSync } from 'node:crypto';
import { env } from './env';

/**
 * N2-07 (auditoría de seguridad) · Una clave por uso. De JWT_ACCESS_SECRET sale una clave distinta para cada cosa que se
 * firma (HKDF-SHA256): conocer una no sirve para falsificar otra. Los pases cortos de entrar y de dos pasos ya llevan
 * la suya. Para cambiar un secreto sin sacar a nadie, el viejo se deja un tiempo en su variable `…_ANTERIOR`
 * (docs/rotacion-claves.md): se acepta al leer, pero lo nuevo se firma siempre con el actual.
 */
export type UsoClave = 'acceso' | 'imagenes' | 'pase-documento' | 'portal' | 'huella-ip' | 'mi-cita' | 'cambio-correo';

export const derivar = (secreto: string, uso: UsoClave) => Buffer.from(hkdfSync('sha256', secreto, 'ecognia', uso, 32));

/** La clave con la que se firma hoy. */
export const claveDe = (uso: UsoClave) => derivar(env().JWT_ACCESS_SECRET, uso);

/** Las que se aceptan al leer: la de hoy y, si se está cambiando el secreto, la anterior. */
export function clavesDe(uso: UsoClave): Buffer[] {
  const e = env();
  return [e.JWT_ACCESS_SECRET, e.JWT_ACCESS_SECRET_ANTERIOR].filter(Boolean).map((s) => derivar(s!, uso));
}
