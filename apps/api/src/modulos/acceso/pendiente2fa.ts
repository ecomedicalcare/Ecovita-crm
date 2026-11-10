import { randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '@/lib/env';

/**
 * Acceso pendiente de la verificación en dos pasos = $_SESSION['pending_2fa_*'] del CRM (5 minutos, 5 intentos, vía).
 * Aquí no hay sesión PHP: es un token firmado de 5 minutos que la web guarda solo en memoria, y los intentos se
 * cuentan en el servidor por su identificador (jti). Al terminar (bien o mal) el token queda gastado.
 */
const clave = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:2fa`);
const VIGENCIA_S = 300;
export const MAX_INTENTOS_2FA = 5;
const intentos = new Map<string, { n: number; hasta: number }>();
const gastados = new Map<string, number>();

function limpiar() {
  const ahora = Date.now();
  for (const [k, v] of intentos) if (v.hasta < ahora) intentos.delete(k);
  for (const [k, hasta] of gastados) if (hasta < ahora) gastados.delete(k);
}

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
    if (payload.typ !== '2fa' || !payload.jti || gastados.has(payload.jti)) return null;
    return { uid: Number(payload.sub), via: String(payload.via ?? 'contraseña'), jti: payload.jti, expira: Number(payload.exp) };
  } catch {
    return null;
  }
}

/** Suma un intento y devuelve cuántos lleva. */
export function sumarIntento(p: Pendiente): number {
  limpiar();
  const v = intentos.get(p.jti) ?? { n: 0, hasta: p.expira * 1000 };
  v.n += 1;
  intentos.set(p.jti, v);
  return v.n;
}
export const intentosDe = (p: Pendiente) => intentos.get(p.jti)?.n ?? 0;

export function gastar(p: Pendiente) {
  gastados.set(p.jti, p.expira * 1000);
  intentos.delete(p.jti);
}
