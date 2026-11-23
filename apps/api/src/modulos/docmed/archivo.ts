import { env } from '@/lib/env';
import { leerArchivo, TIPOS as TIPOS_PRIV } from '@/lib/archivos';
import { HttpError } from '@/lib/http';

/**
 * Imagen del CRM (logo, firma, sello) servida desde Ecognia, para que el navegador pueda dibujar el PDF que se adjunta
 * al correo o va en el ZIP (una imagen de otro dominio no se puede copiar al lienzo). Solo imágenes de images/ y uploads/.
 */
const RUTA = /^(images|uploads)\/[\w\-./ ]+\.(png|jpe?g|webp|gif|svg)$/i;
const TIPOS: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };

/**
 * Imágenes subidas en Ecognia desde Configuraciones (logos, firma del director, sello): «ecognia:configuracion/…» en la
 * carpeta privada. Solo esa subcarpeta: ninguna otra ruta privada (archivos clínicos) sale por aquí.
 */
export const PREFIJO_PROPIA = 'ecognia:';
const PROPIA = /^ecognia:configuracion\/[\w\-/]+\.(png|jpg|webp)$/;
async function propia(r: string): Promise<{ b: Buffer; tipo: string }> {
  if (!PROPIA.test(r) || r.includes('..')) throw new HttpError(400, 'Archivo no permitido.', 'archivo');
  const ruta = r.slice(PREFIJO_PROPIA.length);
  return { b: await leerArchivo(ruta), tipo: TIPOS_PRIV[ruta.split('.').pop()!] ?? 'image/png' };
}

export async function archivoCrm(ruta: string): Promise<Response> {
  if (ruta.startsWith(PREFIJO_PROPIA)) {
    const { b, tipo } = await propia(ruta);
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': tipo, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
  }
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
  if (r.startsWith(PREFIJO_PROPIA)) {
    try { const { b, tipo } = await propia(r); return `data:${tipo};base64,${b.toString('base64')}`; } catch { return null; }
  }
  try {
    const res = await archivoCrm(r);
    const tipo = res.headers.get('Content-Type') ?? 'image/png';
    return `data:${tipo};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

/**
 * Ruta de imagen lista para mandar al navegador: las del CRM siguen siendo su ruta (urlCrm las muestra desde el CRM);
 * las subidas en Ecognia viajan incrustadas (data URI), porque no tienen dirección pública.
 */
export async function imgPara(ruta: string | null | undefined): Promise<string> {
  const r = String(ruta ?? '');
  return r.startsWith(PREFIJO_PROPIA) ? (await comoDataUri(r)) ?? '' : r;
}
