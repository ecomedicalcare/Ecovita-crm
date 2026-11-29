/**
 * des-2 · Imágenes guardadas en la base (logos, fotos, firmas, sellos…) servidas por Ecognia, nunca por el CRM viejo
 * (docs/plan-desvincular-crm.md). La API las busca en la carpeta propia («ecognia:…») o en la copia de des-1, y pide el
 * permiso de cada carpeta con el pase de imágenes de la sesión (una cookie que el navegador manda solo a /api/archivos).
 * Las que ya vienen incrustadas («data:») o creadas en el navegador («blob:») se usan tal cual.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/** Una ruta absoluta del dominio viejo se trata como su ruta (uploads/…); cualquier otra dirección externa se ignora. */
function normal(ruta: string): string | null {
  if (/^https?:\/\//i.test(ruta)) return /^https?:\/\/(www\.)?ecomedicc\.do\//i.test(ruta) ? ruta.replace(/^https?:\/\/[^/]+\//i, '') : null;
  return ruta.replace(/\\/g, '/').replace(/^\/+/, '');
}

/** Imagen para las pantallas y los PDF de quien tiene sesión. */
export function urlArchivo(ruta: string | null | undefined): string | null {
  if (!ruta) return null;
  if (/^(data|blob):/i.test(ruta)) return ruta;
  const r = normal(ruta);
  return r ? `${BASE}/api/archivos/img?r=${encodeURIComponent(r)}` : null;
}

/** Logo de la clínica en las páginas públicas (validación por QR), que no tienen sesión. */
export function urlLogoPublico(ruta: string | null | undefined): string | null {
  if (!ruta) return null;
  if (/^(data|blob):/i.test(ruta)) return ruta;
  const r = normal(ruta);
  return r ? `${BASE}/api/publico/logo?r=${encodeURIComponent(r)}` : null;
}
