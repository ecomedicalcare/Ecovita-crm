import { SignJWT, errors, jwtVerify, type JWTPayload, type JWTVerifyOptions } from 'jose';
import { createHash, randomUUID } from 'node:crypto';
import type { AccessClaims } from '@ecovita/shared';
import { claveDe, clavesDe } from '../claves';
import { env } from '../env';

const clave = (s: string) => new TextEncoder().encode(s);

/** Prueba cada clave aceptada; solo pasa a la siguiente si lo que falla es la firma (vencido es vencido). */
async function verificar(token: string, claves: Uint8Array[], o: JWTVerifyOptions): Promise<JWTPayload> {
  for (const [i, k] of claves.entries())
    try { return (await jwtVerify(token, k, { ...o, algorithms: ['HS256'] })).payload; }
    catch (e) { if (i === claves.length - 1 || !(e instanceof errors.JWSSignatureVerificationFailed)) throw e; }
  throw new Error('sin claves');
}

/**
 * cap-1 (SEG-L-017/REN-309): el token ya no lleva la lista de permisos (eran ~5 KB que viajaban en CADA petición). La API
 * nunca los leía del token: conAuth los toma de la base en cada petición (estado.ts, H-03), y la web los recibe una vez
 * con el login. Un token viejo con la lista sigue valiendo hasta que vence (la lista se ignora).
 */
export async function firmarAccess(claims: Omit<AccessClaims, 'permisos'>): Promise<string> {
  const e = env();
  return new SignJWT({
    rol: claims.rol,
    ...(claims.cpw ? { cpw: true } : {}),
    ...(claims.f2fa ? { f2fa: true } : {}),
    ...(claims.fam ? { fam: claims.fam } : {}),
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(claims.sub)
    .setIssuer(e.JWT_ISSUER)
    .setAudience('ecovita-web')
    .setIssuedAt()
    .setExpirationTime(`${e.JWT_ACCESS_TTL}s`)
    .sign(claveDe('acceso'));
}

export async function verificarAccess(token: string): Promise<AccessClaims & JWTPayload> {
  const e = env();
  const payload = await verificar(token, clavesDe('acceso'), { issuer: e.JWT_ISSUER, audience: 'ecovita-web' });
  // Los permisos se leen de la base en conAuth; aquí van vacíos aunque un token viejo los traiga
  return { ...(payload as AccessClaims & JWTPayload), permisos: [] };
}

export interface RefreshClaims {
  sub: string;
  jti: string;
  fam: string;
}

export async function firmarRefresh(sub: string, familia: string): Promise<{ token: string; jti: string }> {
  const e = env();
  const jti = randomUUID();
  const token = await new SignJWT({ fam: familia })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(sub)
    .setJti(jti)
    .setIssuer(e.JWT_ISSUER)
    .setAudience('ecovita-refresh')
    .setIssuedAt()
    .setExpirationTime(`${e.JWT_REFRESH_TTL}s`)
    .sign(clave(e.JWT_REFRESH_SECRET));
  return { token, jti };
}

export async function verificarRefresh(token: string): Promise<RefreshClaims> {
  const e = env();
  const payload = await verificar(token, [e.JWT_REFRESH_SECRET, e.JWT_REFRESH_SECRET_ANTERIOR].filter(Boolean).map(clave), { issuer: e.JWT_ISSUER, audience: 'ecovita-refresh' });
  if (!payload.sub || !payload.jti || typeof payload.fam !== 'string') throw new Error('refresh incompleto');
  return { sub: payload.sub, jti: payload.jti, fam: payload.fam };
}

export const hashJti = (jti: string) => createHash('sha256').update(jti).digest('hex');

/**
 * des-2 · Pase de imágenes: va en una cookie httpOnly que solo viaja a /api/archivos, para que un <img> del mismo sitio
 * pueda pedir fotos, logos, firmas y sellos sin el token (que vive en memoria). Audiencia propia: no sirve como token de
 * acceso, y la API comprueba en cada uso que su sesión (familia) siga viva.
 */
export interface PaseImagen { sub: string; rol: string; fam: string }
export async function firmarPaseImagen(p: PaseImagen): Promise<string> {
  const e = env();
  // Sin la lista de permisos (la cookie pasaría de 4 KB y el navegador la descartaría): se consultan en el servidor
  return new SignJWT({ rol: p.rol, fam: p.fam })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(p.sub).setIssuer(e.JWT_ISSUER).setAudience('ecognia-img')
    .setIssuedAt().setExpirationTime(`${e.JWT_REFRESH_TTL}s`).sign(claveDe('imagenes'));
}
export async function verificarPaseImagen(token: string): Promise<PaseImagen> {
  const e = env();
  const payload = await verificar(token, clavesDe('imagenes'), { issuer: e.JWT_ISSUER, audience: 'ecognia-img' });
  return { sub: String(payload.sub ?? ''), rol: String(payload.rol ?? ''), fam: String(payload.fam ?? '') };
}
