/**
 * Imágenes guardadas en la base (logos, fotos, firmas, sellos…) servidas por Ecognia desde su carpeta propia
 * («ecognia:…»; lim-1b quitó la copia del sistema anterior). La API pide el
 * permiso de cada carpeta con el pase de imágenes de la sesión (una cookie que el navegador manda solo a /api/archivos).
 * Las que ya vienen incrustadas («data:») o creadas en el navegador («blob:») se usan tal cual.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/** Solo rutas guardadas por Ecognia; una dirección externa se ignora (lim-1b y lim-5: nada se pide al sistema anterior). */
function normal(ruta: string): string | null {
  if (/^https?:\/\//i.test(ruta)) return null;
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
