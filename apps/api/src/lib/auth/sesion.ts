import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../db';
import { PERMISOS, esSuperAdmin, resolverPermisos, type LoginResponse, type PasosObligatorios, type Permiso, type UsuarioSesion } from '@ecovita/shared';
import { pasosDe } from '@/modulos/acceso/pasos';
import { modelos } from '@/models';
import type { AdminUser } from '@/models/AdminUser';
import { env } from '../env';
import { firmarAccess, firmarRefresh, hashJti } from './jwt';

export const COOKIE_REFRESH = 'eco_rt';

/** Lee los permisos `puede_*` del usuario (superadmin = todos), como `cargarPermisos()` en PHP. */
export async function permisosDe(user: AdminUser): Promise<Permiso[]> {
  if (esSuperAdmin(user.rol)) return [...PERMISOS];
  // SELECT * a propósito: el PHP crea columnas `puede_*` nuevas sobre la marcha (perm_asegurar_columnas),
  // así que una columna que aún no exista se toma como «sin permiso» en vez de romper la consulta.
  const filas = await sequelize().query<Record<string, unknown>>(
    'SELECT * FROM permisos WHERE admin_user_id = ? LIMIT 1',
    { replacements: [user.id], type: QueryTypes.SELECT },
  );
  // Misma regla que el CRM: columnas que falten heredan del permiso viejo (perm_herencia)
  return resolverPermisos(filas[0], user.rol);
}

export function usuarioSesion(user: AdminUser, permisos: Permiso[], pasos: PasosObligatorios): UsuarioSesion {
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

/** Emite access + refresh, guarda el refresh (hash) en `jwt_sesiones` y lo pone en cookie httpOnly. */
export async function emitirSesion(
  user: AdminUser,
  meta: { ip: string | null; userAgent: string | null; familia?: string },
): Promise<LoginResponse> {
  const e = env();
  const { JwtSesion } = modelos();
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

  await JwtSesion.create({
    adminUserId: user.id,
    jtiHash: hashJti(jti),
    familia,
    expiraEn: new Date(Date.now() + e.JWT_REFRESH_TTL * 1000),
    revocadoEn: null,
    ip: meta.ip,
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
  });

  (await cookies()).set(COOKIE_REFRESH, refresh, {
    httpOnly: true,
    secure: e.COOKIE_SECURE,
    // 'none' solo con HTTPS: necesario si la web y la API están en subdominios distintos.
    sameSite: e.COOKIE_SECURE ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: e.JWT_REFRESH_TTL,
  });

  return { accessToken, expiraEn: e.JWT_ACCESS_TTL, usuario: usuarioSesion(user, permisos, pasos) };
}

/** Revoca todas las sesiones vivas de una familia (reutilización detectada o logout). */
export async function revocarFamilia(familia: string) {
  const { JwtSesion } = modelos();
  await JwtSesion.update({ revocadoEn: new Date() }, { where: { familia, revocadoEn: { [Op.is]: null } } });
}

export async function borrarCookieRefresh() {
  (await cookies()).delete({ name: COOKIE_REFRESH, path: '/api/auth' });
}
