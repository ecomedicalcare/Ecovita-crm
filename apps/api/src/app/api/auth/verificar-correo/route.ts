import { json, responderError } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { confirmarCorreo, datosVerificacion } from '@/modulos/acceso/verificacionCorreo';

export const runtime = 'nodejs';

/** GET /api/auth/verificar-correo?t=… — ¿sirve el enlace? y para qué correo (verificar-correo.php). */
export async function GET(req: Request) {
  try {
    const datos = await datosVerificacion(new URL(req.url).searchParams.get('t') ?? '');
    return json(datos ? { valido: true, ...datos } : { valido: false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return responderError(e);
  }
}

/** POST /api/auth/verificar-correo — confirma el correo y avisa a los superadministradores. */
export async function POST(req: Request) {
  try {
    const d = (await req.json().catch(() => ({}))) as { t?: unknown };
    const ok = await confirmarCorreo(String(d.t ?? ''), peticionDe(req));
    return json(ok ? { success: true, ir: '/login?ok=correo_verificado' } : { success: false });
  } catch (e) {
    return responderError(e);
  }
}
