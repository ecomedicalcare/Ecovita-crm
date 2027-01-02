import { buscarUsuario } from '@/lib/auth/cuenta';
import { leerCon } from '@/lib/esquema';
import { json, responderError } from '@/lib/http';
import { emitirSesion } from '@/lib/auth/sesion';
import { entrarConLlave, opcionesEntrada } from '@/modulos/acceso/llaves/entrada';
import { rpDe } from '@/modulos/acceso/llaves/rp';
import { anotarEntrada } from '@/modulos/acceso/login';
import { destinoDe } from '@/modulos/acceso/pasos';
import { entrarLlaveSchema } from '@/modulos/acceso/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };

/**
 * POST /api/auth/llave — acc-1, entrar con una llave de acceso (pública, como el login).
 * { accion: 'opciones' } → { ok, opciones, reto }; { accion: 'entrar', reto, respuesta } → { ok, ir, …sesión }.
 */
export async function POST(req: Request) {
  try {
    const p = peticionDe(req);
    const rp = rpDe(req);
    const d = await leerCon(req, entrarLlaveSchema, 60_000);
    if (d.accion === 'opciones') return json(await opcionesEntrada(rp, p), SIN_CACHE);
    const r = await entrarConLlave(d.reto, d.respuesta, rp, p);
    if (!r.ok) return json(r);
    const user = await buscarUsuario(r.uid);
    if (!user) return json({ ok: false, error: 'No se pudo entrar con la llave.' });
    const sesion = await emitirSesion(user, { ip: p.ip, userAgent: p.ua, dosPasos: true });
    await anotarEntrada(r.uid, 'llave de acceso', p);
    return json({ ok: true, ir: destinoDe(sesion.usuario.pasos), ...sesion }, SIN_CACHE);
  } catch (e) {
    return responderError(e);
  }
}
