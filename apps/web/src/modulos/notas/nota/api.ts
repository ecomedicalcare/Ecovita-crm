import type { ContextoNota, EpisodioNotas, GuardarNota, MedicoFirmante, OrigenNota, RespGuardarNota } from '@ecovita/shared';
import { api } from '@/lib/api';
import { refrescar } from '../api';

/** Formulario, lectura y episodio de una nota (notas-2) → /api/notas/:accion. */
const B = '/api/notas/';
export const claveContexto = (id: number, origen: OrigenNota, origenId: number) => `${B}nota?${id ? `id=${id}` : `origen=${origen}&origen_id=${origenId}`}`;
export const contexto = (k: string) => api<ContextoNota>(k, { cache: 'no-store' });
export const claveMedico = (id: number) => `${B}medico?id=${id}`;
export const medico = (k: string) => api<MedicoFirmante>(k, { cache: 'no-store' });
export const claveEpisodio = (origen: OrigenNota, id: number) => `${B}episodio?origen=${origen}&id=${id}`;
export const episodio = (k: string) => api<EpisodioNotas>(k, { cache: 'no-store' });
const post = async <T,>(accion: string, c: unknown) => { const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(c) }); refrescar(); return r; };
export const guardar = (g: GuardarNota) => post<RespGuardarNota>('guardar', g);
export const firmar = (id: number) => post<{ ok: true; msg: string }>('firmar', { id });
export const adenda = (id: number, texto: string, motivo: string) => post<{ ok: true; msg: string }>('adenda', { id, texto, motivo });

/** Rutas del módulo. */
export const rutas = {
  lista: '/notas-evolucion',
  nota: (id: number) => `/notas-evolucion/${id}`,
  nueva: (o: OrigenNota, id: number) => `/notas-evolucion/nueva?${o}=${id}`,
  episodio: (o: OrigenNota, id: number) => `/notas-evolucion/${o}/${id}`,
  evaluacion: (id: number) => `/evaluacion_medica/${id}`,
};
