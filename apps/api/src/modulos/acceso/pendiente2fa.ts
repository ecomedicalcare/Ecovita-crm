import { randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '@/lib/env';
import { gastarToken, intentos as contar, permitir, tokenGastado } from '@/lib/limites';

/**
 * Acceso pendiente de la verificación en dos pasos = $_SESSION['pending_2fa_*'] del CRM (5 minutos, 5 intentos, vía).
 * Aquí no hay sesión PHP: es un token firmado de 5 minutos que la web guarda solo en memoria, y los intentos se
 * cuentan en el servidor por su identificador (jti), en PostgreSQL (seguridad.limites y seguridad.tokens_gastados,
 * auditoría H-10: antes en la memoria del proceso). Al terminar (bien o mal) el token queda gastado.
 */
const clave = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:2fa`);
const VIGENCIA_S = 300;
export const MAX_INTENTOS_2FA = 5;
export interface Pendiente {
  uid: number;
  via: string;
  jti: string;
  expira: number;
}

export async function crearPendiente(uid: number, via: string): Promise<{ token: string; expira: number }> {
  const expira = Math.floor(Date.now() / 1000) + VIGENCIA_S;
  const token = await new SignJWT({ via, typ: '2fa' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(uid))
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(expira)
    .sign(clave());
  return { token, expira };
}

/** null si no es válido, venció o ya se gastó. */
export async function leerPendiente(token: string): Promise<Pendiente | null> {
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ['HS256'] });
    if (payload.typ !== '2fa' || !payload.jti || (await tokenGastado(payload.jti))) return null;
    return { uid: Number(payload.sub), via: String(payload.via ?? 'contraseña'), jti: payload.jti, expira: Number(payload.exp) };
  } catch {
    return null;
  }
}

/** Suma un intento y devuelve cuántos lleva. */
export async function sumarIntento(p: Pendiente): Promise<number> {
  await permitir(`2fa:${p.jti}`, 1000, VIGENCIA_S * 2);
  return contar(`2fa:${p.jti}`, VIGENCIA_S * 2);
}
export const intentosDe = (p: Pendiente) => contar(`2fa:${p.jti}`, VIGENCIA_S * 2);

export const gastar = (p: Pendiente) => gastarToken(p.jti, p.expira);
