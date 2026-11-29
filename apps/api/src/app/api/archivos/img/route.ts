import { cookies } from 'next/headers';
import { esSuperAdmin } from '@ecovita/shared';
import { verificarPaseImagen } from '@/lib/auth/jwt';
import { COOKIE_IMG, permisosDe } from '@/lib/auth/sesion';
import { HttpError, json } from '@/lib/http';
import { puedeVer, resolverImagen, responderImagen } from '@/lib/imagenes';
import { uno } from '@/lib/pg';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/archivos/img?r=<ruta guardada en la base> — des-2. Fotos, logos, firmas, sellos, imágenes de ítems y la receta
 * de la cita, sin el CRM viejo. La sesión llega en el pase de imágenes (cookie httpOnly que solo viaja a /api/archivos,
 * lib/auth/sesion.ts) porque un <img> no puede mandar el token. Cada subcarpeta pide su permiso (lib/imagenes.ts SUBS) y
 * el pase deja de valer en cuanto se cierra o se revoca su sesión.
 */
const vivas = new Map<string, { hasta: number; permisos: string[] }>();
/** Permisos de la sesión si sigue viva (cerrada, revocada o vencida = null). Se recuerda 60 s. */
async function permisosVivos(fam: string, uid: number, rol: string): Promise<string[] | null> {
  const c = vivas.get(fam);
  if (c && c.hasta > Date.now()) return c.permisos;
  const ok = !!(await uno(`SELECT 1 AS ok FROM seguridad.sesiones WHERE familia = :f::uuid AND usuario_id = :u AND revocado_en IS NULL AND expira_en > now() LIMIT 1`,
    { f: fam, u: uid }).catch(() => null));
  if (!ok) { vivas.delete(fam); return null; }
  const permisos = await permisosDe({ id: uid, rol });
  vivas.set(fam, { hasta: Date.now() + 60_000, permisos });
  return permisos;
}

export async function GET(req: Request) {
  try {
    const token = (await cookies()).get(COOKIE_IMG)?.value;
    if (!token) throw new HttpError(401, 'Sin sesión.', 'sin_sesion');
    const pase = await verificarPaseImagen(token).catch(() => { throw new HttpError(401, 'Sesión vencida.', 'sin_sesion'); });
    const uid = Number(pase.sub);
    const permisos = /^[0-9a-f-]{36}$/i.test(pase.fam) && uid > 0 ? await permisosVivos(pase.fam, uid, pase.rol) : null;
    if (!permisos) throw new HttpError(401, 'Sesión cerrada.', 'sin_sesion');
    const img = await resolverImagen(new URL(req.url).searchParams.get('r'));
    if (!puedeVer(img.sub, permisos, esSuperAdmin(pase.rol))) throw new HttpError(403, 'No tienes permiso para ver esta imagen.', 'sin_permiso');
    return responderImagen(img);
  } catch (e) {
    const h = e instanceof HttpError ? e : new HttpError(500, 'No se pudo leer la imagen.', 'error');
    return json({ error: h.message, codigo: h.codigo }, { status: h.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
