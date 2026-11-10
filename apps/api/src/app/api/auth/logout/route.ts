import { cookies } from 'next/headers';
import { json, responderError } from '@/lib/http';
import { verificarRefresh } from '@/lib/auth/jwt';
import { COOKIE_REFRESH, borrarCookieRefresh, revocarFamilia } from '@/lib/auth/sesion';
import { peticionDe } from '@/modulos/acceso/peticion';
import { segLog } from '@/modulos/acceso/registro';

export const runtime = 'nodejs';

/** POST /api/auth/logout — cierra la sesión de este dispositivo y anota «Cerró sesión» (logout.php del CRM). */
export async function POST(req: Request) {
  try {
    const token = (await cookies()).get(COOKIE_REFRESH)?.value;
    if (token) {
      try {
        const { fam, sub } = await verificarRefresh(token);
        await revocarFamilia(fam);
        await segLog('logout', 'Cerró sesión', Number(sub), peticionDe(req));
      } catch {
        // token vencido o alterado: basta con borrar la cookie
      }
    }
    await borrarCookieRefresh();
    return json({ ok: true });
  } catch (e) {
    return responderError(e);
  }
}
