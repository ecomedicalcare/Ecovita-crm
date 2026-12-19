import type { GuardarPlantillaDoc, PlantillaDocFila } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { CLAVE_IM } from '../api';

/** doc-3: el diseño común de recetas, órdenes, referimientos e indicaciones y su interruptor «Usar el diseño nuevo». */
export const CLAVE_HOJA = '/api/documentos/listar?tipo=receta';
export const listarHoja = () => api<{ rows: PlantillaDocFila[] }>(CLAVE_HOJA);

type Resp = { ok: true; plantilla: PlantillaDocFila; msg: string };
const enviar = async <T>(accion: string, cuerpo: unknown) => {
  const r = await api<T>(`/api/documentos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/documentos/');
  return r;
};
export const guardarHoja = (p: GuardarPlantillaDoc) => enviar<Resp>('guardar', p);
export const publicarHoja = (id: number) => enviar<Resp>('publicar', { id });
export async function ponerHojaNueva(activo: boolean) {
  const r = await api<{ ok: true; activo: boolean; msg: string }>('/api/plantillas/diseno', { method: 'POST', body: JSON.stringify({ activo }) });
  invalidar(CLAVE_IM);
  return r;
}
