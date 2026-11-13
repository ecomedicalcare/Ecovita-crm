import { json } from '@/lib/http';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { disponible } from '@/modulos/usuarios/alta';

export const runtime = 'nodejs';

/** GET /api/usuarios/disponible?campo=username|email&valor&id — verificar_username / verificar_email. */
export const GET = soloSuperadmin(async (req) => {
  const u = new URL(req.url).searchParams;
  const campo = u.get('campo') === 'email' ? 'email' : 'username';
  return json({ disponible: await disponible(campo, (u.get('valor') ?? '').slice(0, 190), Number(u.get('id')) || 0) }, { headers: { 'Cache-Control': 'no-store' } });
});
