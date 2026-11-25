import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from './env';

/**
 * Cifrado de secretos guardados en la base (fin-5b: certificado .p12, su clave y la API key del proveedor de e-CF).
 * AES-256-GCM con la clave ECF_CLAVE_CIFRADO del .env; si falta, se deriva de JWT_REFRESH_SECRET (funciona, pero el
 * asistente pide poner una propia: si se rota el JWT, los secretos ya no se podrían leer).
 */
const clave = () => createHash('sha256').update(`ecognia-ecf:${env().ECF_CLAVE_CIFRADO || env().JWT_REFRESH_SECRET}`).digest();
export const cifradoPropio = () => !!env().ECF_CLAVE_CIFRADO;

export function cifrar(datos: Buffer): Buffer {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', clave(), iv);
  const cuerpo = Buffer.concat([c.update(datos), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), cuerpo]);
}

export function descifrar(b: Buffer): Buffer {
  const d = createDecipheriv('aes-256-gcm', clave(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}
