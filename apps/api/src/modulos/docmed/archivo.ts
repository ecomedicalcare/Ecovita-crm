import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';

/**
 * Imagen del CRM (logo, firma, sello) servida desde Ecognia, para que el navegador pueda dibujar el PDF que se adjunta
 * al correo o va en el ZIP (una imagen de otro dominio no se puede copiar al lienzo). Solo imágenes de images/ y uploads/.
 */
const RUTA = /^(images|uploads)\/[\w\-./ ]+\.(png|jpe?g|webp|gif|svg)$/i;
const TIPOS: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };

export async function archivoCrm(ruta: string): Promise<Response> {
  const r = ruta.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!RUTA.test(r) || r.includes('..')) throw new HttpError(400, 'Archivo no permitido.', 'archivo');
  const base = env().CRM_PUBLICO_URL.replace(/\/$/, '');
  const res = await fetch(`${base}/${r.split('/').map(encodeURIComponent).join('/')}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) throw new HttpError(404, 'No se encontró la imagen.', 'no_encontrado');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 5_000_000) throw new HttpError(413, 'La imagen es muy grande.', 'archivo');
  return new Response(buf, { headers: { 'Content-Type': TIPOS[r.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}

/**
 * Imagen del CRM como data URI, para las páginas públicas (validación por QR): la firma y el sello del médico y el sello
 * del centro viajan incrustados, sin publicar la ruta del archivo (así lo hacía validar-indicacion.php con base64).
 * Auditoría R-01: con la ruta, cualquiera podía bajar la firma y el sello para falsificar documentos.
 */
export async function comoDataUri(ruta: string | null | undefined): Promise<string | null> {
  const r = String(ruta ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!r || r.startsWith('data:')) return r || null;
  try {
    const res = await archivoCrm(r);
    const tipo = res.headers.get('Content-Type') ?? 'image/png';
    return `data:${tipo};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}
