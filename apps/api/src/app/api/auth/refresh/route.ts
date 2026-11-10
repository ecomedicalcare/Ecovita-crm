import { cookies } from 'next/headers';
import { modelos } from '@/models';
import { HttpError, ipDe, json, responderError } from '@/lib/http';
import { hashJti, verificarRefresh } from '@/lib/auth/jwt';
import { COOKIE_REFRESH, borrarCookieRefresh, emitirSesion, revocarFamilia } from '@/lib/auth/sesion';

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
