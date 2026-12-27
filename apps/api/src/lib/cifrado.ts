import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from './env';

/**
 * Cifrado de secretos guardados en la base (fin-5b: certificado .p12, su clave y la API key del proveedor de e-CF).
 * AES-256-GCM con la clave ECF_CLAVE_CIFRADO del .env; si falta, se deriva de JWT_REFRESH_SECRET (funciona, pero el
 * asistente pide poner una propia: si se rota el JWT, los secretos ya no se podrían leer). Lo guardado antes de poner la
 * propia se sigue leyendo con la derivada (seg-claves, 27-dic-2026): ponerla más tarde no deja nada ilegible.
 */
const claveDe = (base: string) => createHash('sha256').update(`ecognia-ecf:${base}`).digest();
const actual = () => claveDe(env().ECF_CLAVE_CIFRADO || env().JWT_REFRESH_SECRET);
export const cifradoPropio = () => !!env().ECF_CLAVE_CIFRADO;

export function cifrar(datos: Buffer): Buffer {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', actual(), iv);
  const cuerpo = Buffer.concat([c.update(datos), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), cuerpo]);
}

function abrir(b: Buffer, clave: Buffer): Buffer {
  const d = createDecipheriv('aes-256-gcm', clave, b.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

/** Lo que dice y si lo abrió la clave de hoy (`vigente`) o la derivada de antes. Lanza si no lo abre ninguna. */
export function descifrarCon(b: Buffer): { datos: Buffer; vigente: boolean } {
  try {
    return { datos: abrir(b, actual()), vigente: true };
  } catch (e) {
    if (!cifradoPropio() || !env().JWT_REFRESH_SECRET) throw e;
    return { datos: abrir(b, claveDe(env().JWT_REFRESH_SECRET)), vigente: false };
  }
}
export const descifrar = (b: Buffer): Buffer => descifrarCon(b).datos;
