import { leerObjeto } from '@/lib/cuerpo';
import { json, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { pedirEnlace } from '@/modulos/acceso/recuperacion';

export const runtime = 'nodejs';

/** POST /api/auth/recuperar — «¿Olvidaste tu contraseña?». Respuesta siempre igual. */
export async function POST(req: Request) {
  try {
    const d = (await leerObjeto(req)) as { usuario?: unknown; captcha?: unknown };
    return json(await pedirEnlace(String(d.usuario ?? ''), String(d.captcha ?? ''), peticionDe(req)));
  } catch (e) {
    return responderError(e);
  }
}
