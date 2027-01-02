import { buscarUsuario } from '@/lib/auth/cuenta';
import { leerObjeto } from '@/lib/cuerpo';
import { json, responderError } from '@/lib/http';
import { emitirSesion } from '@/lib/auth/sesion';
import { verificarDosPasos } from '@/modulos/acceso/dosPasos';
import { anotarEntrada } from '@/modulos/acceso/login';
import { destinoDe } from '@/modulos/acceso/pasos';
import { peticionDe } from '@/modulos/acceso/peticion';

export const runtime = 'nodejs';

/**
 * POST /api/auth/2fa — verificar-2fa.php con «X-Requested-With»: { ok, ir } al entrar, { ok:false, error, quedan }
 * con un código incorrecto, o { ok:false, ir:'/login?error=…' } si hay que volver al login (tiempo, intentos, bloqueo).
 */
export async function POST(req: Request) {
  try {
    const p = peticionDe(req);
    const d = (await leerObjeto(req)) as { pendiente?: unknown; codigo?: unknown; confiar?: unknown };
    const r = await verificarDosPasos(String(d.pendiente ?? ''), String(d.codigo ?? '').slice(0, 20), d.confiar === true, p);
    if (!r.ok) return json(r);
    const user = await buscarUsuario(r.uid);
    if (!user) return json({ ok: false, ir: '/login?error=cuenta_inactiva' });
    const sesion = await emitirSesion(user, { ip: p.ip, userAgent: p.ua, dosPasos: true });
    await anotarEntrada(r.uid, r.via, p);
    const res = json({ ok: true, ir: destinoDe(sesion.usuario.pasos), ...sesion });
    if (r.cookieConfianza) res.headers.append('Set-Cookie', r.cookieConfianza);
    return res;
  } catch (e) {
    return responderError(e);
  }
}
