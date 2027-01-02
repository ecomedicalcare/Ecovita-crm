import { randomUUID } from 'node:crypto';
import { sel, type Cliente } from '../pg';
import { PERMISOS, esSuperAdmin, resolverPermisos, type LoginResponse, type PasosObligatorios, type Permiso, type UsuarioSesion } from '@ecovita/shared';
import { marcarDosPasos } from '@/modulos/acceso/delicados';
import { pasosDe } from '@/modulos/acceso/pasos';
import { crearSesion, revocarFamiliaPg, type Usuario } from './cuenta';
import { env } from '../env';
import { borrarCookie, cookieSegura, ponerCookie } from './galletas';
import { firmarAccess, firmarPaseImagen, firmarRefresh, hashJti } from './jwt';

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
  meta: { ip: string | null; userAgent: string | null; familia?: string; cliente?: Cliente; /** Entró con un código o una llave: abre los módulos delicados */ dosPasos?: boolean },
): Promise<LoginResponse> {
  const e = env();
  const permisos = await permisosDe(user);
  const familia = meta.familia ?? randomUUID();
  if (meta.dosPasos) await marcarDosPasos(user.id, familia);
  const pasos = await pasosDe(user.id, familia);

  const accessToken = await firmarAccess({
    sub: String(user.id),
    rol: user.rol,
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
  await ponerCookie(COOKIE_REFRESH, refresh, {
    // 'none' solo con HTTPS y si la web y la API están en dominios distintos (COOKIE_SAMESITE); por defecto 'strict'.
    sameSite: e.COOKIE_SAMESITE === 'none' && !seguro ? 'lax' : e.COOKIE_SAMESITE,
    path: '/api/auth',
    maxAge: e.JWT_REFRESH_TTL,
  });
  await ponerCookie(COOKIE_IMG, await firmarPaseImagen({ sub: String(user.id), rol: user.rol, fam: familia }), {
    sameSite: 'strict', path: RUTA_IMG, maxAge: e.JWT_REFRESH_TTL,
  });

  return { accessToken, expiraEn: e.JWT_ACCESS_TTL, usuario: usuarioSesion(user, permisos, pasos) };
}

/** Revoca todas las sesiones vivas de una familia (reutilización detectada o logout). */
export async function revocarFamilia(familia: string) {
  await revocarFamiliaPg(familia);
}

export async function borrarCookieRefresh() {
  await borrarCookie(COOKIE_REFRESH, '/api/auth');
  await borrarCookie(COOKIE_IMG, RUTA_IMG);
}
