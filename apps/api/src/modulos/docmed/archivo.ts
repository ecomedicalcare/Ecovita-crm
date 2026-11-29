import { PREFIJO, comoDataUri as dataUri, resolverImagen, responderImagen } from '@/lib/imagenes';

/**
 * Imágenes de marca y de personas para los PDF y las pantallas (logo, firma, sello). Desde des-2 todo pasa por
 * lib/imagenes.ts: la carpeta propia de Ecognia, las copias de des-1 y, solo en la transición, el CRM desde el servidor.
 * Se conservan estos nombres porque los usan más de 20 módulos.
 */
export const PREFIJO_PROPIA = PREFIJO;

/** GET …?accion=archivo&r=… de Certificados, Recetas y Órdenes y Médico-legales (el lienzo del PDF necesita el mismo origen). */
export async function archivoCrm(ruta: string): Promise<Response> {
  return responderImagen(await resolverImagen(ruta));
}

/** Data URI para las páginas públicas (validación por QR) y los PDF: la ruta nunca sale al navegador (auditoría R-01). */
export const comoDataUri = dataUri;

/**
 * Ruta lista para el navegador: las de Ecognia viajan incrustadas (data URI); las viejas del CRM siguen como ruta y la web
 * las pide a /api/archivos/img (lib/archivos.ts de la web), que las sirve desde la copia.
 */
export async function imgPara(ruta: string | null | undefined): Promise<string> {
  const r = String(ruta ?? '');
  return r.startsWith(PREFIJO) ? (await dataUri(r)) ?? '' : r;
}
