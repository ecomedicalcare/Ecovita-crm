import { cookies } from 'next/headers';
import { buscarUsuario, inicioFamilia, reclamarSesion, sesionPorJti } from '@/lib/auth/cuenta';
import { tx } from '@/lib/pg';
import { HttpError, ipDe, json, responderError } from '@/lib/http';
import { hashJti, verificarRefresh } from '@/lib/auth/jwt';
import { COOKIE_REFRESH, borrarCookieRefresh, emitirSesion, revocarFamilia } from '@/lib/auth/sesion';
import { politica } from '@/modulos/acceso/politica';

export const runtime = 'nodejs';

/**
 * Rota el refresh token (cookie httpOnly) y entrega un access token nuevo.
 * Si llega un refresh ya usado o revocado, se revoca toda su familia (posible robo).
 */
export async function POST(req: Request) {
  try {
    const token = (await cookies()).get(COOKIE_REFRESH)?.value;
    if (!token) throw new HttpError(401, 'Sin sesión', 'sin_refresh');

    let claims;
    try {
      claims = await verificarRefresh(token);
    } catch {
      await borrarCookieRefresh();
      throw new HttpError(401, 'Sesión vencida', 'refresh_invalido');
    }

    const sesion = await sesionPorJti(hashJti(claims.jti));

    if (!sesion || sesion.revocadoEn || sesion.usuarioId !== Number(claims.sub)) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'Sesión revocada', 'refresh_reutilizado');
    }

    // Inactividad y tope absoluto de Configuraciones › Seguridad (requiereAutenticacion del CRM): la última renovación
    // marca la última actividad y la primera de la familia, la hora en que entró.
    const pol = await politica();
    const inicio = await inicioFamilia(claims.fam);
    const vencida =
      Date.now() - new Date(sesion.creadoEn).getTime() > pol.inactividadSeg * 1000 ||
      (pol.sesionMaxHoras > 0 && inicio > 0 && Date.now() - inicio > pol.sesionMaxHoras * 3600_000);
    if (vencida) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'Tu sesión se cerró por inactividad.', 'sesion_expirada');
    }

    const user = await buscarUsuario(sesion.usuarioId);
    if (!user || Number(user.isActive) !== 1) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'La cuenta ya no está activa', 'inactiva');
    }

    // Rotación atómica: la sesión vieja se reclama y la nueva se crea en la misma transacción. Nadie ve la familia sin una
    // sesión viva a mitad de la rotación (conAuth la consulta en cada petición) y dos refresh simultáneos no ganan los dos.
    const nueva = await tx(async (c) => {
      if (!(await reclamarSesion(sesion.id, c))) return null;
      return emitirSesion(user, { ip: ipDe(req), userAgent: req.headers.get('user-agent'), familia: claims.fam, cliente: c });
    });
    if (!nueva) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'Sesión revocada', 'refresh_reutilizado');
    }
    return json(nueva);
  } catch (e) {
    return responderError(e);
  }
}
