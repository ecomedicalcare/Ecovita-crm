import type { ClaveCorreo, CorreoFicha, CorreoPlantilla, MarcaCorreo, SeccionCorreo } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Plantillas › Correos (doc-5a) → /api/correos/:accion. */
export const CLAVE_CORREOS = '/api/correos/listar';
export interface ListaCorreos {
  secciones: SeccionCorreo[];
  correos: CorreoFicha[];
  marca: MarcaCorreo;
}
type Resp = { ok: true; msg: string };
export const listar = () => api<ListaCorreos>(CLAVE_CORREOS, { cache: 'no-store' });

async function post(accion: string, cuerpo: Record<string, unknown>) {
  const r = await api<Resp>(`/api/correos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  if (accion !== 'prueba') invalidar('/api/correos');
  return r;
}
export const guardar = (clave: ClaveCorreo, contenido: CorreoPlantilla) => post('guardar', { clave, contenido });
export const publicar = (clave: ClaveCorreo) => post('publicar', { clave });
export const descartar = (clave: ClaveCorreo) => post('descartar', { clave });
export const prueba = (clave: ClaveCorreo, contenido: CorreoPlantilla) => post('prueba', { clave, contenido });
