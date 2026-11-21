import type { FiltrosNotas, NotaFila, OpcionesNotas, OrigenBusca, PaginaNotas, PeriodoNotas, StatsNotas, ClaveVital, EstadoVital } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';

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
export const refrescar = () => { invalidar(`${B}lista`); invalidar(`${B}stats`); invalidar(CLAVE_OPC); };

/**
 * Lo que llega en notas-2 y notas-3 (formulario, episodio, PDF y ZIP): mientras tanto se abre en el CRM, en otra
 * pestaña, como hicieron los demás módulos durante su migración. La vista rápida, la lista y sus acciones ya son de Ecognia.
 */
export const crm = {
  nota: (n: Pick<NotaFila, 'id' | 'evaluacion_id'>) => urlCrm(`nota-evolucion.php?evaluacion_id=${n.evaluacion_id ?? 0}&id=${n.id}`)!,
  evaluacion: (evalId: number) => urlCrm(`nota-evolucion.php?evaluacion_id=${evalId}`)!,
  nueva: (evalId: number) => urlCrm(`nota-evolucion.php?evaluacion_id=${evalId}&nueva=1`)!,
  pdf: (id: number, bajar = false) => urlCrm(`nota-evolucion-pdf.php?id=${id}${bajar ? '&download=1' : ''}`)!,
  zip: (ids?: number[]) => urlCrm(`nota-evolucion-zip.php?${ids ? `modo=seleccion&ids=${ids.join(',')}` : 'modo=todo'}`)!,
};
export const abrir = (url: string) => void window.open(url, '_blank', 'noopener');
