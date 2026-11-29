import { urlArchivo } from '@/lib/archivos';
import { api } from '@/lib/api';

/**
 * Logo de la empresa (empresas-2): el subido a Ecognia llega incrustado (data URI); el del CRM, por su ruta mientras
 * convivan. Al subir, el navegador lo achica a 256 px (PNG) para que pese poco.
 */
export const srcLogo = (l: string | null) => (!l ? null : l.startsWith('data:') ? l : urlArchivo(l));

async function achicar(f: File): Promise<string> {
  const bm = await createImageBitmap(f);
  const k = Math.min(1, 256 / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bm.width * k));
  c.height = Math.max(1, Math.round(bm.height * k));
  c.getContext('2d')!.drawImage(bm, 0, 0, c.width, c.height);
  bm.close();
  return c.toDataURL('image/png').split(',')[1]!;
}

export async function subirLogo(id: number, f: File) {
  if (!f.type.startsWith('image/')) throw new Error('Elige una imagen (PNG, JPG o WEBP).');
  return api<{ logo: string | null; mensaje: string }>(`/api/empresas/${id}/logo`, { method: 'POST', body: JSON.stringify({ b64: await achicar(f) }) });
}
export const quitarLogo = (id: number) => api<{ mensaje: string }>(`/api/empresas/${id}/logo`, { method: 'DELETE' });
