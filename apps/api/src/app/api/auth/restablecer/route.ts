import { leerObjeto } from '@/lib/cuerpo';
import { json, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { datosEnlace, restablecer } from '@/modulos/acceso/recuperacion';

export const runtime = 'nodejs';

/** GET /api/auth/restablecer?t=…[&invitacion=1] — ¿sirve el enlace? y de quién es. */
export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const datos = await datosEnlace(u.searchParams.get('t') ?? '', u.searchParams.has('invitacion'));
    return json(datos ? { valido: true, ...datos } : { valido: false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return responderError(e);
  }
}

/** POST /api/auth/restablecer — guarda la contraseña nueva con el enlace del correo (o activa la cuenta invitada). */
export async function POST(req: Request) {
  try {
    const d = (await leerObjeto(req)) as { t?: unknown; invitacion?: unknown; password?: unknown; password2?: unknown };
    return json(await restablecer(String(d.t ?? ''), d.invitacion === true, String(d.password ?? ''), String(d.password2 ?? ''), peticionDe(req)));
  } catch (e) {
    return responderError(e);
  }
}
