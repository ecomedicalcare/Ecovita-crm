import { leerArchivo, tipoReal, TIPOS } from './archivos';
import { env } from './env';
import { HttpError } from './http';
import { uno } from './pg';

/**
 * des-2 · Una sola puerta para las imágenes de marca y de personas (logos, fotos, firmas, sellos, imágenes de ítems y la
 * receta traída a la cita), sin depender del CRM viejo (docs/plan-desvincular-crm.md):
 *   1. «ecognia:<sub>/…» → la carpeta privada de Ecognia;
 *   2. una ruta del CRM («uploads/…», «images/…») ya copiada en des-1 → su copia (sistema.archivos_copiados);
 *   3. solo mientras conviven, si todavía no se copió y CRM_PUBLICO_URL tiene valor, se pide al CRM desde el servidor.
 *      Vaciar CRM_PUBLICO_URL corta ese último lazo (des-4).
 * Los archivos clínicos (PACS, estudios, PDF, comprobantes) NO salen por aquí: cada módulo los sirve con su permiso.
 */
export const PREFIJO = 'ecognia:';

/** Subcarpetas que salen por esta puerta y qué permiso piden (null = cualquier usuario con sesión). */
export const SUBS: Record<string, string[] | null> = {
  configuracion: null, clinica: null, usuarios: null, medicos: null, empresas: null, items: null,
  pacientes: ['puede_ver_pacientes', 'puede_ver_citas', 'puede_ver_historia_clinica', 'puede_ver_evaluaciones', 'puede_ver_certificados', 'puede_ver_pacs'],
  agenda: ['puede_ver_citas'],
};
/** Carpetas del CRM clínicas: nunca por esta puerta (ni siquiera en la transición). */
const CLINICAS = /^(uploads\/)?(pacs|legales|certificados_pdf|recetas|gastos|evaluaciones|notas_evolucion|temp_downloads|eco-voz)\//i;
const RUTA_CRM = /^[\w\-./ ()]+\.(png|jpe?g|webp|gif|svg)$/i;
const TIPO_EXT: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };

export interface Imagen { b: Buffer; tipo: string; sub: string }

const limpia = (r: string) => r.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^https?:\/\/[^/]+\//i, '');

async function propia(ruta: string): Promise<Imagen> {
  const rel = ruta.slice(PREFIJO.length), sub = rel.split('/')[0] ?? '';
  if (!(sub in SUBS) || rel.includes('..') || !/^[\w\-/]+\.(png|jpg|webp|gif)$/.test(rel)) throw new HttpError(400, 'Archivo no permitido.', 'archivo');
  const b = await leerArchivo(rel), ext = tipoReal(b);
  if (!ext || ext === 'pdf') throw new HttpError(415, 'No es una imagen.', 'archivo');
  return { b, tipo: TIPOS[ext]!, sub };
}

/** Subcarpeta que le toca a una ruta vieja del CRM (para el permiso mientras no se copia). */
function subDeCrm(r: string): string {
  if (/^(uploads\/)?pacientes\//i.test(r)) return 'pacientes';
  if (/^(uploads\/)?(avatars)\//i.test(r)) return 'usuarios';
  return 'clinica';
}

async function delCrm(r: string): Promise<Imagen> {
  const base = env().CRM_PUBLICO_URL.replace(/\/$/, '');
  if (!base || !RUTA_CRM.test(r) || r.includes('..') || CLINICAS.test(r)) throw new HttpError(404, 'No se encontró la imagen.', 'no_encontrado');
  const ruta = /^(images|uploads)\//i.test(r) ? r : `uploads/${r}`;
  const res = await fetch(`${base}/${ruta.split('/').map(encodeURIComponent).join('/')}`, { signal: AbortSignal.timeout(10_000), redirect: 'error' }).catch(() => null);
  if (!res?.ok) throw new HttpError(404, 'No se encontró la imagen.', 'no_encontrado');
  const b = Buffer.from(await res.arrayBuffer());
  if (b.length > 5_000_000) throw new HttpError(413, 'La imagen es muy grande.', 'archivo');
  const ext = r.split('.').pop()!.toLowerCase();
  return { b, tipo: TIPO_EXT[ext] ?? 'application/octet-stream', sub: subDeCrm(r) };
}

/** La imagen de una ruta guardada en la base (propia, copiada o, en la transición, del CRM). */
export async function resolverImagen(ruta: string | null | undefined): Promise<Imagen> {
  const r = limpia(String(ruta ?? '').trim());
  if (!r) throw new HttpError(404, 'Sin imagen.', 'no_encontrado');
  if (r.startsWith(PREFIJO)) return propia(r);
  if (CLINICAS.test(r)) throw new HttpError(403, 'Ese archivo no sale por aquí.', 'sin_permiso');
  const copia = await uno<{ ruta_nueva: string }>(`SELECT ruta_nueva FROM sistema.archivos_copiados
    WHERE estado = 'copiado' AND ruta_crm IN (:r, :r2) ORDER BY id LIMIT 1`, { r, r2: String(ruta ?? '').trim() }).catch(() => null);
  if (copia?.ruta_nueva?.startsWith(PREFIJO)) {
    const sub = copia.ruta_nueva.slice(PREFIJO.length).split('/')[0] ?? '';
    if (sub in SUBS) return propia(copia.ruta_nueva);
  }
  return delCrm(r);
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
