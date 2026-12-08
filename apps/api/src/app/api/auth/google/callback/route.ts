import { responderError } from '@/lib/http';
import { vuelta } from '@/modulos/acceso/externo/rutas';

export const runtime = 'nodejs';

/** GET /api/auth/google/callback — acc-2/acc-3: la vuelta del proveedor; entra, pide el 2FA o vincula. */
export async function GET(req: Request) {
  try {
    return await vuelta('google', req);
  } catch (e) {
    return responderError(e);
  }
}
