import { cookies } from 'next/headers';
import { modelos } from '@/models';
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

    const { JwtSesion, AdminUser } = modelos();
    const sesion = await JwtSesion.findOne({ where: { jtiHash: hashJti(claims.jti) } });

    if (!sesion || sesion.revocadoEn || sesion.adminUserId !== Number(claims.sub)) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'Sesión revocada', 'refresh_reutilizado');
    }

    // Inactividad y tope absoluto de Configuraciones › Seguridad (requiereAutenticacion del CRM): la última renovación
    // marca la última actividad y la primera de la familia, la hora en que entró.
    const pol = await politica();
    const inicio = await JwtSesion.min('creadoEn', { where: { familia: claims.fam } });
    const vencida =
      Date.now() - new Date(sesion.creadoEn).getTime() > pol.inactividadSeg * 1000 ||
      (pol.sesionMaxHoras > 0 && inicio instanceof Date && Date.now() - inicio.getTime() > pol.sesionMaxHoras * 3600_000);
    if (vencida) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'Tu sesión se cerró por inactividad.', 'sesion_expirada');
    }

    await sesion.update({ revocadoEn: new Date() });

    const user = await AdminUser.findByPk(sesion.adminUserId);
    if (!user || Number(user.isActive) !== 1) {
      await revocarFamilia(claims.fam);
      await borrarCookieRefresh();
      throw new HttpError(401, 'La cuenta ya no está activa', 'inactiva');
    }

    const nueva = await emitirSesion(user, {
      ip: ipDe(req),
      userAgent: req.headers.get('user-agent'),
      familia: claims.fam,
    });
    return json(nueva);
  } catch (e) {
    return responderError(e);
  }
}
