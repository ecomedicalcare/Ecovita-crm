import type { CandidataChat, CanalChat, DetalleConversacion, FichaConversacion, ListaConversaciones, PlantillasChat, SemanaConversaciones, VistaChat } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

const B = '/api/conversaciones/';
export interface Filtros { ver: VistaChat; q: string; pagina: number; canal?: '' | CanalChat; etiqueta?: string }
export const INICIO: Filtros = { ver: 'pendientes', q: '', pagina: 1, canal: '', etiqueta: '' };
export const claveLista = (f: Filtros) => `${B}listar?ver=${f.ver}&q=${encodeURIComponent(f.q)}&pagina=${f.pagina}${f.canal ? `&canal=${f.canal}` : ''}${f.etiqueta ? `&etiqueta=${encodeURIComponent(f.etiqueta)}` : ''}`;
export const listar = (clave: string) => api<ListaConversaciones>(clave);
export const claveDetalle = (id: number) => `${B}abrir?id=${id}`;
export const abrir = (clave: string) => api<DetalleConversacion>(clave);
/** Con sus conversaciones unidas: si alguien la une o la separa desde otro equipo, se pide otra vez y no queda a la vista otro paciente. */
export const claveFicha = (d: Pick<DetalleConversacion, 'id' | 'unidas'>) => `${B}ficha?id=${d.id}&con=${d.unidas.map((u) => u.id).join('-')}`;
export const ficha = (clave: string) => api<FichaConversacion>(clave);
export const claveCandidatas = (id: number, q: string) => `${B}candidatas?id=${id}&q=${encodeURIComponent(q)}`;
export const candidatas = (clave: string) => api<CandidataChat[]>(clave);
export const CLAVE_PLANTILLAS = `${B}plantillas`;
export const plantillas = () => api<PlantillasChat>(CLAVE_PLANTILLAS);
export const CLAVE_SEMANA = `${B}semana`;
export const semana = () => api<SemanaConversaciones>(CLAVE_SEMANA);

/** Lo que cambia con cada mensaje: la lista y la conversación abierta. */
export const refrescar = () => { invalidar(`${B}listar`); invalidar(`${B}abrir`); };
/** Petición que se queda abierta: el servidor contesta en cuanto algo cambia (ronda 3). */
export const novedades = (v: string, signal: AbortSignal) => api<{ v: string }>(`${B}novedades?v=${encodeURIComponent(v)}`, { signal });

/** El último mensaje del paciente que está en pantalla, por este canal: si llega otro mientras se contesta, sigue por contestar. */
export const visto = (d: DetalleConversacion) => d.mensajes.filter((m) => m.autor === 'paciente' && m.canal === d.canal).at(-1)?.id ?? 0;

type Accion = 'contestar' | 'plantilla' | 'tomar' | 'devolver' | 'atendida' | 'asignar' | 'etiquetar' | 'nota' | 'nota_quitar' | 'unir' | 'separar';
export async function enviar(accion: Accion, datos: Record<string, unknown>): Promise<string> {
  try {
    return (await api<{ mensaje: string }>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) })).mensaje;
  } finally {
    // También si falla: el mensaje que no salió queda en la conversación
    refrescar();
    // Al unir o separar cambia el teléfono que se conoce y, con él, el paciente
    if (accion === 'unir' || accion === 'separar') invalidar(`${B}ficha`);
    invalidar('/api/marco');
  }
}
/** La IA propone; nunca envía. */
export const sugerir = (id: number) => api<{ texto: string; revisar: string[] }>(`${B}sugerir`, { method: 'POST', body: JSON.stringify({ id }) });
export const resumir = (id: number) => api<{ puntos: string[] }>(`${B}resumir`, { method: 'POST', body: JSON.stringify({ id }) });

/** Tanda L: respuestas rápidas de la clínica. */
export const CLAVE_RAPIDAS = `${B}rapidas`;
export const rapidas = () => api<{ respuestas: string[]; editar: boolean }>(CLAVE_RAPIDAS);
export async function guardarRapidas(respuestas: string[]) {
  const r = await api<{ mensaje: string }>(CLAVE_RAPIDAS, { method: 'POST', body: JSON.stringify({ respuestas }) });
  invalidar(CLAVE_RAPIDAS);
  return r.mensaje;
}
