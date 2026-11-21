import { useEffect, useState } from 'react';
import { apiBlob } from '@/lib/api';
import { urlArchivo } from '../../api';

/**
 * Imágenes privadas del estudio en el navegador: se piden por la API con la sesión y se guardan como URL local
 * (blob:) mientras la pantalla está abierta, para que cambiar de imagen o volver a una ya vista sea instantáneo.
 * `soltarImagenes()` las libera al salir del estudio.
 */
const cache = new Map<number, Promise<string>>();
export const urlLocal = (id: number) => {
  let u = cache.get(id);
  if (!u) { u = apiBlob(urlArchivo(id, 'mini')).then((b) => URL.createObjectURL(b)); u.catch(() => cache.delete(id)); cache.set(id, u); }
  return u;
};
export function soltarImagenes() {
  for (const u of cache.values()) void u.then((x) => URL.revokeObjectURL(x)).catch(() => undefined);
  cache.clear();
}

/** URL local de una imagen (null mientras carga; 'error' si no se pudo, p. ej. si sigue en el CRM). */
export function useImagen(id: number | null): string | null | 'error' {
  const [u, setU] = useState<string | null | 'error'>(null);
  useEffect(() => {
    if (!id) { setU(null); return; }
    let vivo = true;
    setU(null);
    urlLocal(id).then((x) => vivo && setU(x), () => vivo && setU('error'));
    return () => { vivo = false; };
  }, [id]);
  return u;
}
