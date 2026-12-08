import { responderError } from '@/lib/http';
import { ida } from '@/modulos/acceso/externo/rutas';

export const runtime = 'nodejs';

/** GET /api/auth/microsoft — acc-2/acc-3: lleva a la página del proveedor (o vincula, con ?vincular= desde Mi perfil). */
export async function GET(req: Request) {
  try {
    return await ida('microsoft', req);
  } catch (e) {
    return responderError(e);
  }
}
