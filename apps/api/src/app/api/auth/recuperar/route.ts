import { leerCon } from '@/lib/esquema';
import { json, responderError } from '@/lib/http';
import { recuperarSchema } from '@/modulos/acceso/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { pedirEnlace } from '@/modulos/acceso/recuperacion';

export const runtime = 'nodejs';

/** POST /api/auth/recuperar — «¿Olvidaste tu contraseña?». Respuesta siempre igual. */
export async function POST(req: Request) {
  try {
    const d = await leerCon(req, recuperarSchema);
    return json(await pedirEnlace(d.usuario, d.captcha, peticionDe(req)));
  } catch (e) {
    return responderError(e);
  }
}
