import { createHmac, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '@/lib/env';
import { ej } from '@/lib/pg';

/**
 * acc-1 · Llaves de acceso (WebAuthn): de quién es la llave (el «RP») y el reto de cada ceremonia.
 * El RP es el dominio de Ecognia (APP_URL); una llave creada aquí solo sirve aquí, así que un sitio falso no puede
 * usarla (por eso las llaves resisten el phishing). El reto viaja en un token firmado de 5 minutos y de un solo uso
 * (jti gastado en PostgreSQL), como el pendiente del 2FA: no hace falta guardar estado en el servidor.
 */
export const NOMBRE_RP = 'Ecognia';
const VIGENCIA_S = 300;
const clave = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:llave`);

export interface Rp {
  id: string;
  origen: string;
}

/** Dominio y origen esperados: los de APP_URL; sin APP_URL (desarrollo), los de la página que llama. */
export function rpDe(req: Request): Rp {
  const base = env().APP_URL || req.headers.get('origin') || `http://${req.headers.get('host') ?? 'localhost'}`;
  const u = new URL(base);
  return { id: u.hostname, origen: u.origin };
}

/** Identificador opaco del usuario para el autenticador (no revela el id ni el nombre de usuario). */
export const idOpaco = (uid: number) => new Uint8Array(createHmac('sha256', clave()).update(`u:${uid}`).digest().subarray(0, 16));

type Tipo = 'llave-reg' | 'llave-ent';

export async function firmarReto(tipo: Tipo, reto: string, uid = 0) {
  return new SignJWT({ typ: tipo, ch: reto })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(uid))
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + VIGENCIA_S)
    .sign(clave());
}

/** Lee y GASTA el reto: null si no es válido, venció, es de otro tipo o ya se usó. */
export async function gastarReto(tipo: Tipo, token: string): Promise<{ reto: string; uid: number } | null> {
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ['HS256'] });
    if (payload.typ !== tipo || !payload.jti || typeof payload.ch !== 'string') return null;
    // Gastar y comprobar en una sola sentencia: dos envíos a la vez del mismo reto no pueden pasar los dos
    const n = await ej('INSERT INTO seguridad.tokens_gastados (jti, vence_en) VALUES (:j, to_timestamp(:v)) ON CONFLICT (jti) DO NOTHING', {
      j: payload.jti,
      v: Number(payload.exp),
    });
    if (n !== 1) return null;
    return { reto: payload.ch, uid: Number(payload.sub) };
  } catch {
    return null;
  }
}
