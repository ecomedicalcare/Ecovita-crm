import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../env';

/**
 * Seguridad S5 (8-dic-2026): el secreto TOTP se guarda cifrado con AES-256-GCM si el servidor tiene DOSFA_CLAVE.
 * Quien lea una copia de la base ya no puede generar los códigos de nadie. Formato «enc1:» + base64(iv | etiqueta | dato).
 * Los secretos guardados antes, sin prefijo, se siguen leyendo tal cual hasta que la persona vuelva a activar el 2FA.
 */
const PREFIJO = 'enc1:';
const llave = () => createHash('sha256').update(env().DOSFA_CLAVE).digest();

export function cifrarSecreto(secreto: string): string {
  if (!env().DOSFA_CLAVE) return secreto;
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', llave(), iv);
  const dato = Buffer.concat([c.update(secreto, 'utf8'), c.final()]);
  return PREFIJO + Buffer.concat([iv, c.getAuthTag(), dato]).toString('base64');
}

/** El secreto en claro, o '' si está cifrado y falta la clave o no cuadra (el código se rechaza, no se cae el login). */
export function descifrarSecreto(guardado: string): string {
  if (!guardado.startsWith(PREFIJO)) return guardado;
  if (!env().DOSFA_CLAVE) return '';
  try {
    const b = Buffer.from(guardado.slice(PREFIJO.length), 'base64');
    const d = createDecipheriv('aes-256-gcm', llave(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch {
    console.error('[2fa] No se pudo descifrar el secreto: revisa DOSFA_CLAVE');
    return '';
  }
}
