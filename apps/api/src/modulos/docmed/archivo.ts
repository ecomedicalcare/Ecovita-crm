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
