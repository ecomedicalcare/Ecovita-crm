import type { DetalleConversacion, ListaConversaciones } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

const B = '/api/conversaciones/';
export interface Filtros { ver: 'pendientes' | 'todas'; q: string; pagina: number; canal?: '' | 'whatsapp' | 'instagram' }
export const INICIO: Filtros = { ver: 'pendientes', q: '', pagina: 1, canal: '' };
export const claveLista = (f: Filtros) => `${B}listar?ver=${f.ver}&q=${encodeURIComponent(f.q)}&pagina=${f.pagina}${f.canal ? `&canal=${f.canal}` : ''}`;
export const listar = (clave: string) => api<ListaConversaciones>(clave);
export const claveDetalle = (id: number) => `${B}abrir?id=${id}`;
export const abrir = (clave: string) => api<DetalleConversacion>(clave);
export async function enviar(accion: 'contestar' | 'tomar' | 'devolver' | 'atendida', datos: { id: number; texto?: string }): Promise<string> {
  try {
    return (await api<{ mensaje: string }>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) })).mensaje;
  } finally {
    // También si falla: el mensaje que no salió queda en la conversación
    invalidar(B);
    invalidar('/api/marco');
  }
}

/** Tanda L: respuestas rápidas de la clínica. */
export const CLAVE_RAPIDAS = `${B}rapidas`;
export const rapidas = () => api<{ respuestas: string[]; editar: boolean }>(CLAVE_RAPIDAS);
export async function guardarRapidas(respuestas: string[]) {
  const r = await api<{ mensaje: string }>(CLAVE_RAPIDAS, { method: 'POST', body: JSON.stringify({ respuestas }) });
  invalidar(CLAVE_RAPIDAS);
  return r.mensaje;
}
