import { leerCon } from '@/lib/esquema';
import { json, responderError } from '@/lib/http';
import { enlaceSchema } from '@/modulos/acceso/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { confirmarCambio, datosCambio, esCambio } from '@/modulos/perfil/cambioCorreo';
import { confirmarCorreo, datosVerificacion } from '@/modulos/acceso/verificacionCorreo';

export const runtime = 'nodejs';

/** GET /api/auth/verificar-correo?t=… — ¿sirve el enlace? y para qué correo. */
export async function GET(req: Request) {
  try {
    const t = new URL(req.url).searchParams.get('t') ?? '';
    const datos = esCambio(t) ? await datosCambio(t) : await datosVerificacion(t);
    return json(datos ? { valido: true, ...datos } : { valido: false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return responderError(e);
  }
}

/** POST /api/auth/verificar-correo — confirma el correo de una solicitud de acceso (y avisa a los superadministradores) o el correo nuevo de una cuenta. */
export async function POST(req: Request) {
  try {
    const { t } = await leerCon(req, enlaceSchema);
    if (esCambio(t)) return json((await confirmarCambio(t, peticionDe(req))) ? { success: true, ir: '/login?ok=correo_cambiado' } : { success: false });
    const ok = await confirmarCorreo(t, peticionDe(req));
    return json(ok ? { success: true, ir: '/login?ok=correo_verificado' } : { success: false });
  } catch (e) {
    return responderError(e);
  }
}
