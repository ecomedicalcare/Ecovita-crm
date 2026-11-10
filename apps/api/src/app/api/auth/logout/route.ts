import { cookies } from 'next/headers';
import { json, responderError } from '@/lib/http';
import { verificarRefresh } from '@/lib/auth/jwt';
import { COOKIE_REFRESH, borrarCookieRefresh, revocarFamilia } from '@/lib/auth/sesion';

export const runtime = 'nodejs';

export async function POST() {
  try {
    const token = (await cookies()).get(COOKIE_REFRESH)?.value;
    if (token) {
      try {
        const { fam } = await verificarRefresh(token);
        await revocarFamilia(fam);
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
