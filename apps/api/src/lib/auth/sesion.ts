import { randomUUID } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { sel, type Cliente } from '../pg';
import { PERMISOS, esSuperAdmin, resolverPermisos, type LoginResponse, type PasosObligatorios, type Permiso, type UsuarioSesion } from '@ecovita/shared';
import { pasosDe } from '@/modulos/acceso/pasos';
import { crearSesion, revocarFamiliaPg, type Usuario } from './cuenta';
import { env } from '../env';
import { firmarAccess, firmarPaseImagen, firmarRefresh, hashJti } from './jwt';

/**
 * SEG-C-012 (auditoría 27-dic-2026): las cookies van Secure con COOKIE_SECURE o, aunque falte, cuando la petición llega
 * por https (iisnode lo pasa en x-iisnode-https). Así un .env sin esa línea no deja viajar la sesión por http.
 */
export async function cookieSegura(): Promise<boolean> {
  if (env().COOKIE_SECURE) return true;
  const h = await headers();
  return (h.get('x-iisnode-https') ?? '').toLowerCase() === 'on' || h.get('x-forwarded-proto') === 'https';
}

export const COOKIE_REFRESH = 'eco_rt';
/** Pase de imágenes (des-2): solo viaja a /api/archivos. */
export const COOKIE_IMG = 'eco_img';
export const RUTA_IMG = '/api/archivos';

/**
 * Permisos del usuario (superadmin = todos), como `cargarPermisos()` en PHP. En PostgreSQL cada permiso concedido es
 * una fila de seguridad.usuario_permisos (la herencia de permisos viejos se resolvió al copiar).
 */
export async function permisosDe(user: Pick<Usuario, 'id' | 'rol'>): Promise<Permiso[]> {
  if (esSuperAdmin(user.rol)) return [...PERMISOS];
  const concedidos = new Set((await sel<{ permiso: string }>('SELECT permiso FROM seguridad.usuario_permisos WHERE usuario_id = :id', { id: user.id })).map((f) => f.permiso));
  return resolverPermisos(Object.fromEntries(PERMISOS.map((p) => [p, concedidos.has(p) ? 1 : 0])), user.rol);
}

export function usuarioSesion(user: Usuario, permisos: Permiso[], pasos: PasosObligatorios): UsuarioSesion {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    nombreCompleto: user.nombreCompleto,
    rol: user.rol,
    requiereCambioPassword: Number(user.requiereCambioPassword) === 1,
    permisos,
    pasos,
  };
}

/** Emite access + refresh, guarda el refresh (hash) en `seguridad.sesiones` y lo pone en cookie httpOnly. */
export async function emitirSesion(
  user: Usuario,
  meta: { ip: string | null; userAgent: string | null; familia?: string; cliente?: Cliente },
): Promise<LoginResponse> {
  const e = env();
  const permisos = await permisosDe(user);
  const pasos = await pasosDe(user.id);
  const familia = meta.familia ?? randomUUID();

  const accessToken = await firmarAccess({
    sub: String(user.id),
    rol: user.rol,
    permisos,
    cpw: pasos.cambiarPassword !== null,
    f2fa: pasos.configurar2fa,
    fam: familia,
  });
  const { token: refresh, jti } = await firmarRefresh(String(user.id), familia);

  await crearSesion({
    usuarioId: user.id,
    jtiHash: hashJti(jti),
    familia,
    expiraEn: new Date(Date.now() + e.JWT_REFRESH_TTL * 1000),
    ip: meta.ip,
    agente: meta.userAgent?.slice(0, 255) ?? null,
  }, meta.cliente);

  const seguro = await cookieSegura();
  (await cookies()).set(COOKIE_REFRESH, refresh, {
    httpOnly: true,
    secure: seguro,
    // 'none' solo con HTTPS y si la web y la API están en dominios distintos (COOKIE_SAMESITE); por defecto 'strict'.
    sameSite: e.COOKIE_SAMESITE === 'none' && !seguro ? 'lax' : e.COOKIE_SAMESITE,
    path: '/api/auth',
    maxAge: e.JWT_REFRESH_TTL,
  });
  (await cookies()).set(COOKIE_IMG, await firmarPaseImagen({ sub: String(user.id), rol: user.rol, fam: familia }), {
    httpOnly: true, secure: seguro, sameSite: 'strict', path: RUTA_IMG, maxAge: e.JWT_REFRESH_TTL,
  });

  return { accessToken, expiraEn: e.JWT_ACCESS_TTL, usuario: usuarioSesion(user, permisos, pasos) };
}

/** Revoca todas las sesiones vivas de una familia (reutilización detectada o logout). */
export async function revocarFamilia(familia: string) {
  await revocarFamiliaPg(familia);
}

export async function borrarCookieRefresh() {
  (await cookies()).delete({ name: COOKIE_REFRESH, path: '/api/auth' });
  (await cookies()).delete({ name: COOKIE_IMG, path: RUTA_IMG });
}
