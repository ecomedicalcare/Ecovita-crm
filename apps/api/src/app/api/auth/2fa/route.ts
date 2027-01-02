import { buscarUsuario } from '@/lib/auth/cuenta';
import { leerCon } from '@/lib/esquema';
import { json, responderError } from '@/lib/http';
import { emitirSesion } from '@/lib/auth/sesion';
import { verificarDosPasos } from '@/modulos/acceso/dosPasos';
import { anotarEntrada } from '@/modulos/acceso/login';
import { destinoDe } from '@/modulos/acceso/pasos';
import { dosPasosSchema } from '@/modulos/acceso/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';

export const runtime = 'nodejs';

/**
 * POST /api/auth/2fa — verificar-2fa.php con «X-Requested-With»: { ok, ir } al entrar, { ok:false, error, quedan }
 * con un código incorrecto, o { ok:false, ir:'/login?error=…' } si hay que volver al login (tiempo, intentos, bloqueo).
 */
export async function POST(req: Request) {
  try {
    const p = peticionDe(req);
    const d = await leerCon(req, dosPasosSchema);
    const r = await verificarDosPasos(d.pendiente, d.codigo, d.confiar, p);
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
