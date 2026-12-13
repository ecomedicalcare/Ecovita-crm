import { cfgTexto } from '@/modulos/acceso/config';
import { HttpError, json } from '@/lib/http';
import { resolverImagen, responderImagen } from '@/lib/imagenes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/logo?r=<ruta> — des-2. Solo los logos de la clínica (principal, para fondos oscuros, ícono cuadrado,
 * el de la pantalla TV de antes y los de fábrica), para las páginas públicas de validación por QR, que no tienen sesión. Cualquier otra ruta da 404: firmas,
 * sellos y fotos nunca salen por aquí (viajan incrustados en la respuesta de cada validación).
 */
const DE_FABRICA = ['images/logoadmin.png', 'images/logo-blanco.png', 'images/logo-white.png', 'images/logoinstitucional.png'];

export async function GET(req: Request) {
  try {
    const r = (new URL(req.url).searchParams.get('r') ?? '').trim();
    const permitidas = new Set([...DE_FABRICA, ...(await Promise.all(['clinic_logo_path', 'clinic_logo_white_path', 'clinic_icono_path', 'tv_logo_path'].map((k) => cfgTexto(k, '')))).map((v) => v.trim())].filter(Boolean));
    if (!r || !permitidas.has(r)) throw new HttpError(404, 'No se encontró el logo.', 'no_encontrado');
    return responderImagen(await resolverImagen(r), 'public, max-age=3600');
  } catch (e) {
    const h = e instanceof HttpError ? e : new HttpError(500, 'No se pudo leer el logo.', 'error');
    return json({ error: h.message, codigo: h.codigo }, { status: h.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
