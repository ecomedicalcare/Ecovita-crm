import type { GuardarPaleta, GuardarPlantillaDoc, PaletaDoc, PlantillaDocFila } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { CLAVE_IM } from '../api';
import type { TipoHoja } from './tipos';

/**
 * doc-3, doc-4a y doc-4b: el diseño de la hoja de cada documento (recetas y órdenes, informe de PACS, evaluación médica,
 * médico-legales) y su interruptor «Usar el diseño nuevo».
 */
export const claveHoja = (tipo: TipoHoja) => `/api/documentos/listar?tipo=${tipo}`;
export const listarHoja = (tipo: TipoHoja) => () => api<{ rows: PlantillaDocFila[] }>(claveHoja(tipo));
export const CLAVE_DISENOS = '/api/plantillas/disenos';
export const leerDisenos = () => api<Partial<Record<TipoHoja, boolean>>>(CLAVE_DISENOS);

type Resp = { ok: true; plantilla: PlantillaDocFila; msg: string };
const enviar = async <T>(accion: string, cuerpo: unknown) => {
  const r = await api<T>(`/api/documentos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/documentos/');
  invalidar('/api/pacs/'); // pl-pacs2: el estudio trae los valores de inicio del collage del diseño publicado
  return r;
};
export const guardarHoja = (p: GuardarPlantillaDoc) => enviar<Resp>('guardar', p);
export const publicarHoja = (id: number) => enviar<Resp>('publicar', { id });
export async function ponerHojaNueva(tipo: TipoHoja, activo: boolean) {
  const r = await api<{ ok: true; activo: boolean; msg: string }>('/api/plantillas/diseno', { method: 'POST', body: JSON.stringify({ tipo, activo }) });
  invalidar(CLAVE_IM);
  invalidar(CLAVE_DISENOS);
  if (tipo === 'imagenes_pacs') invalidar('/api/pacs/');
  return r;
}

/** pl-pacs3: estilos guardados con nombre, de todo el centro (sirven en cualquier hoja). */
export const CLAVE_PALETAS = '/api/documentos/paletas';
export const leerPaletas = () => api<{ rows: PaletaDoc[] }>(CLAVE_PALETAS);
const paleta = async <T>(accion: string, cuerpo: unknown) => {
  try { return await api<T>(`/api/documentos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) }); } finally { invalidar(CLAVE_PALETAS); } // también si otro la borró
};
export const guardarPaleta = (p: GuardarPaleta) => paleta<{ ok: true; paleta: PaletaDoc; msg: string }>('paleta_guardar', p);
export const borrarPaleta = (id: number) => paleta<{ ok: true; msg: string }>('paleta_borrar', { id });
