import { cookies, headers } from 'next/headers';
import { env } from '../env';

/**
 * Cookies de acceso con prefijo (N1-10): con «__Secure-» o «__Host-» el navegador solo las acepta por https, y la segunda
 * además solo de este mismo sitio, así que otro subdominio no puede plantar una. Por http (desarrollo) van sin prefijo,
 * porque el navegador las rechazaría.
 */

/** SEG-C-012: Secure con COOKIE_SECURE o, aunque falte, cuando la petición llega por https (iisnode lo pasa en x-iisnode-https). */
export async function cookieSegura(): Promise<boolean> {
  if (env().COOKIE_SECURE) return true;
  const h = await headers();
  return (h.get('x-iisnode-https') ?? '').toLowerCase() === 'on' || h.get('x-forwarded-proto') === 'https';
}

/** Hasta este día se aceptan también las cookies de antes, sin prefijo, para que nadie tenga que entrar otra vez. */
const FIN_SIN_PREFIJO = Date.UTC(2027, 1, 1, 4);

export type Prefijo = '__Secure-' | '__Host-';

/** Nombres al escribir: el que se pone y el de antes, que se borra. */
export const nombresCookie = (base: string, seguro: boolean, prefijo: Prefijo = '__Secure-') => (seguro ? [prefijo + base, base] : [base]);

/** Nombres que se aceptan al leer. La de prefijo va primero siempre: por http el navegador nunca la manda. */
export const nombresLeer = (base: string, seguro: boolean, prefijo: Prefijo = '__Secure-', ahora = Date.now()) =>
  !seguro || ahora < FIN_SIN_PREFIJO ? [prefijo + base, base] : [prefijo + base];

export async function leerCookie(base: string): Promise<string | undefined> {
  const jar = await cookies();
  for (const n of nombresLeer(base, await cookieSegura())) {
    const v = jar.get(n)?.value;
    if (v) return v;
  }
  return undefined;
}

export async function ponerCookie(base: string, valor: string, o: { sameSite: 'strict' | 'lax' | 'none'; path: string; maxAge: number }) {
  const seguro = await cookieSegura(), jar = await cookies();
  const [nombre, ...viejas] = nombresCookie(base, seguro);
  jar.set(nombre!, valor, { httpOnly: true, secure: seguro, ...o });
  for (const v of viejas) jar.set(v, '', { httpOnly: true, secure: seguro, ...o, maxAge: 0 });
}

/** Con prefijo, el navegador solo acepta borrarla si el borrado también va Secure: por eso no se usa `delete()`. */
export async function borrarCookie(base: string, path: string) {
  const seguro = await cookieSegura(), jar = await cookies();
  for (const n of nombresCookie(base, seguro)) jar.set(n, '', { httpOnly: true, secure: seguro, sameSite: 'lax', path, maxAge: 0 });
}
