import type { FiltrosNotas, NotaFila, OpcionesNotas, OrigenBusca, PaginaNotas, PeriodoNotas, StatsNotas, ClaveVital, EstadoVital } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { toast } from '@/kit';

/** Notas de evolución (nota-evolucion-actions.php → /api/notas/:accion). Los filtros viven en la URL. */
const B = '/api/notas/';
export const qs = (o: Record<string, string | number | boolean | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v !== false && v != null).map(([k, v]) => [k, v === true ? '1' : String(v)])).toString();
const qf = (f: FiltrosNotas) => qs({ ...f, orden: f.orden === 'fecha_desc' ? '' : f.orden });

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesNotas>(CLAVE_OPC);
export const claveStats = (p: PeriodoNotas) => `${B}stats?periodo=${p}`;
export const stats = (k: string) => api<StatsNotas>(k);
export const claveLista = (f: FiltrosNotas, page: number) => `${B}lista?${qs({ ...Object.fromEntries(new URLSearchParams(qf(f))), page: page > 1 ? page : 0 })}`;
export const lista = (k: string) => api<PaginaNotas>(k);
export interface DetalleNota {
  fila: NotaFila; subjetivo: string; objetivo: string; analisis: string; plan: string; proximo_control: string | null; exequatur: string;
  vitales: { k: ClaveVital; valor: number; estado: EstadoVital; texto: string }[]; adendas: { id: number; texto: string; motivo: string; fecha: string; autor: string }[];
}
export const detalle = (id: number) => api<DetalleNota>(`${B}detalle?id=${id}`, { cache: 'no-store' });
export const origenes = (q: string, paciente = 0) => api<OrigenBusca[]>(`${B}origenes?${qs({ q, paciente })}`, { cache: 'no-store' });
export const bajarCsv = (f: FiltrosNotas) => descargarArchivo(`${B}csv?${qf(f)}`, 'notas_evolucion.csv');

export async function enviar<T = { ok: boolean; msg: string; n?: number }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  refrescar();
  return r;
}
export const refrescar = () => { invalidar(`${B}lista`); invalidar(`${B}stats`); invalidar(CLAVE_OPC); invalidar(`${B}detalle`); invalidar(`${B}episodio`); };

/** Rutas de Ecognia del módulo (notas-2). */
export const rutasNotas = {
  nota: (id: number) => `/notas-evolucion/${id}`,
  episodio: (n: Pick<NotaFila, 'origen' | 'evaluacion_id' | 'consulta_id'>) => `/notas-evolucion/${n.origen}/${(n.origen === 'consulta' ? n.consulta_id : n.evaluacion_id) ?? 0}`,
  nueva: (origen: 'evaluacion' | 'consulta', id: number) => `/notas-evolucion/nueva?${origen}=${id}`,
};
/** ¿Tiene PDF? (firmada o anulada; el borrador no, como el CRM). */
export const conPdf = (n: { estado: string }) => n.estado !== 'borrador';
/** Ver o descargar el PDF propio (notas-3) con el aviso de error. */
export const pdf = (id: number, bajar = false) =>
  void import('./pdf/acciones').then((m) => (bajar ? m.descargarPdfNota(id) : m.verPdfNota(id))).catch((e: Error) => toast('error', e.message));
/** ZIP con los PDF de las firmadas: la selección (ids) o todo el filtro. */
export const zip = (c: { ids?: number[]; todo?: boolean; filtros?: FiltrosNotas }) =>
  void import('./pdf/acciones').then((m) => m.zipNotas(c)).then((n) => toast('ok', `ZIP con ${n} ${n === 1 ? 'nota' : 'notas'} descargado.`)).catch((e: Error) => toast('error', e.message));
export const abrir = (url: string) => void window.open(url, '_blank', 'noopener');
