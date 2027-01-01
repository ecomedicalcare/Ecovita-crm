import { cookies } from 'next/headers';
import { buscarUsuario } from '@/lib/auth/cuenta';
import { conAuth } from '@/lib/auth/guard';
import { verificarRefresh } from '@/lib/auth/jwt';
import { COOKIE_REFRESH, borrarCookieRefresh, emitirSesion } from '@/lib/auth/sesion';
import { leerObjeto } from '@/lib/cuerpo';
import { json } from '@/lib/http';
import { cambiarObligatoria } from '@/modulos/acceso/cambio';
import { destinoDe } from '@/modulos/acceso/pasos';
import { peticionDe } from '@/modulos/acceso/peticion';

export const runtime = 'nodejs';

/**
 * POST /api/auth/cambiar-contrasena — el paso obligatorio. Responde con la sesión renovada
 * (ya sin el paso pendiente) y el destino; si la cuenta se bloqueó por fallos, cierra la sesión y manda al login.
 */
export const POST = conAuth(null, async (req, { usuarioId }) => {
  const p = peticionDe(req);
  const d = (await leerObjeto(req)) as { actual?: unknown; password?: unknown; password2?: unknown };
  const rt = (await cookies()).get(COOKIE_REFRESH)?.value;
  const familia = rt ? await verificarRefresh(rt).then((c) => c.fam).catch(() => undefined) : undefined;
  const r = await cambiarObligatoria(usuarioId, String(d.actual ?? ''), String(d.password ?? ''), String(d.password2 ?? ''), familia, p);
  if (!r.success) return json(r);
  if (!r.renovar) {
    await borrarCookieRefresh();
    return json({ success: true, ir: r.ir, boton: r.boton });
  }
  const user = await buscarUsuario(usuarioId);
  if (!user) return json({ success: true, ir: '/login', boton: r.boton });
  const sesion = await emitirSesion(user, { ip: p.ip, userAgent: p.ua, familia });
  return json({ success: true, ir: r.ir ?? destinoDe(sesion.usuario.pasos), boton: r.boton, ...sesion });
}, { conPasosPendientes: true });
