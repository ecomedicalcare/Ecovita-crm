import { leerArchivo, tipoReal, TIPOS } from './archivos';
import { HttpError } from './http';

/**
 * Una sola puerta para las imágenes de marca y de personas (logos, fotos, firmas, sellos, imágenes de ítems y la receta
 * traída a la cita): solo «ecognia:<sub>/…», la carpeta privada de Ecognia. Desde lim-1b (Carlos, 10-dic-2026) no se
 * piden ni se buscan imágenes del sistema anterior: una ruta que no sea de Ecognia se trata como «Sin imagen».
 * Los archivos clínicos (PACS, estudios, PDF, comprobantes) NO salen por aquí: cada módulo los sirve con su permiso.
 */
export const PREFIJO = 'ecognia:';

/** Subcarpetas que salen por esta puerta y qué permiso piden (null = cualquier usuario con sesión). */
export const SUBS: Record<string, string[] | null> = {
  configuracion: null, clinica: null, usuarios: null, medicos: null, empresas: null, items: null,
  pacientes: ['puede_ver_pacientes', 'puede_ver_citas', 'puede_ver_historia_clinica', 'puede_ver_evaluaciones', 'puede_ver_certificados', 'puede_ver_pacs'],
  agenda: ['puede_ver_citas'],
};
export interface Imagen { b: Buffer; tipo: string; sub: string }

const limpia = (r: string) => r.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^https?:\/\/[^/]+\//i, '');

async function propia(ruta: string): Promise<Imagen> {
  const rel = ruta.slice(PREFIJO.length), sub = rel.split('/')[0] ?? '';
  if (!(sub in SUBS) || rel.includes('..') || !/^[\w\-/]+\.(png|jpg|webp|gif)$/.test(rel)) throw new HttpError(400, 'Archivo no permitido.', 'archivo');
  const b = await leerArchivo(rel), ext = tipoReal(b);
  if (!ext || ext === 'pdf') throw new HttpError(415, 'No es una imagen.', 'archivo');
  return { b, tipo: TIPOS[ext]!, sub };
}

/** La imagen de una ruta guardada en la base; solo las de la carpeta de Ecognia. */
export async function resolverImagen(ruta: string | null | undefined): Promise<Imagen> {
  const r = limpia(String(ruta ?? '').trim());
  if (!r.startsWith(PREFIJO)) throw new HttpError(404, 'Sin imagen.', 'no_encontrado');
  return propia(r);
}

/** ¿Puede ver una imagen de esa subcarpeta quien tiene estos permisos? */
export function puedeVer(sub: string, permisos: readonly string[], superadmin: boolean): boolean {
  if (!(sub in SUBS)) return false;
  const pide = SUBS[sub];
  return superadmin || !pide || pide.some((p) => permisos.includes(p));
}

/** Respuesta HTTP de una imagen: privada, con caché corta del navegador y aislada. */
export function responderImagen(i: Imagen, cache = 'private, max-age=3600'): Response {
  return new Response(new Uint8Array(i.b), { headers: { 'Content-Type': i.tipo, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin' } });
}

/** Como data URI (páginas públicas y PDF que viajan por correo): la ruta nunca sale al navegador. */
export async function comoDataUri(ruta: string | null | undefined): Promise<string | null> {
  const r = String(ruta ?? '').trim();
  if (!r || r.startsWith('data:')) return r || null;
  try { const i = await resolverImagen(r); return `data:${i.tipo};base64,${i.b.toString('base64')}`; } catch { return null; }
}
