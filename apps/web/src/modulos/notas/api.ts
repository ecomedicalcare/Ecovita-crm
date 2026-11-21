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

/** Rutas de Ecognia del módulo (notas-2). */
export const rutasNotas = {
  nota: (id: number) => `/notas-evolucion/${id}`,
  episodio: (n: Pick<NotaFila, 'origen' | 'evaluacion_id' | 'consulta_id'>) => `/notas-evolucion/${n.origen}/${(n.origen === 'consulta' ? n.consulta_id : n.evaluacion_id) ?? 0}`,
  nueva: (origen: 'evaluacion' | 'consulta', id: number) => `/notas-evolucion/nueva?${origen}=${id}`,
};
/**
 * Lo que llega en notas-3 (PDF y ZIP): mientras tanto se abre en el CRM con el id **del CRM** (`legacy_id`); una nota creada
 * en Ecognia no existe allá, así que no ofrece PDF hasta notas-3 (nunca se usa el id de Ecognia en el CRM).
 */
export const crm = {
  pdf: (legacyId: number, bajar = false) => urlCrm(`nota-evolucion-pdf.php?id=${legacyId}${bajar ? '&download=1' : ''}`)!,
  zip: (legacyIds?: number[]) => urlCrm(`nota-evolucion-zip.php?${legacyIds ? `modo=seleccion&ids=${legacyIds.join(',')}` : 'modo=todo'}`)!,
};
/** ¿Tiene PDF del CRM por ahora? (firmada o anulada, y migrada del CRM). */
export const conPdf = (n: { estado: string; legacy_id: number | null }) => n.estado !== 'borrador' && n.legacy_id != null;
export const abrir = (url: string) => void window.open(url, '_blank', 'noopener');
