import type { DetalleDl, FilaDl, OpcionesDlBandeja, PacienteDl, PaginaDl, PdfDl, StatsDl } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Documentos médico-legales (documentos_legales_actions.php → /api/medico-legales/:accion). */
const B = '/api/medico-legales/';
export const CAMPOS = ['q', 'estado', 'tipo', 'proc', 'medico', 'desde', 'hasta', 'firmante', 'modo', 'orden', 'per', 'page'] as const;
export type FiltrosDl = Record<(typeof CAMPOS)[number], string>;
export const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesDlBandeja>(CLAVE_OPC);
export const claveStats = (periodo: string) => `${B}stats?periodo=${periodo}`;
export const stats = (k: string) => api<StatsDl>(k);
export const claveLista = (f: Partial<FiltrosDl>) => `${B}lista?${qs(f)}`;
export const lista = (k: string) => api<PaginaDl>(k);
export const claveDetalle = (id: number) => `${B}detalle?id=${id}`;
export const detalle = (id: number) => api<DetalleDl>(claveDetalle(id), { cache: 'no-store' });
export const pacientes = (q: string) => api<{ pacientes: PacienteDl[]; recientes: boolean }>(`${B}pacientes?${qs({ q })}`, { cache: 'no-store' });
export interface ExportDl { filas: FilaDl[]; clinica: string; logo: string; director: { nombre: string; cmd: string } }
export const exportar = (f: Partial<FiltrosDl>) => api<ExportDl>(`${B}exportar?${qs({ ...f, page: '', per: '' })}`, { cache: 'no-store' });
export const idsFiltro = (f: Partial<FiltrosDl>) => api<{ ids: number[] }>(`${B}ids?${qs({ ...f, page: '', per: '' })}`, { cache: 'no-store' }).then((r) => r.ids);
export const pdfDatos = (id: number) => api<PdfDl>(`${B}pdf?id=${id}`, { cache: 'no-store' });

export async function enviar<T = { ok: boolean; msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  if (accion !== 'evento') refrescar();
  return r;
}
export const refrescar = () => { invalidar(`${B}lista`); invalidar(`${B}stats`); invalidar(`${B}detalle`); invalidar(CLAVE_OPC); };
export const preparar = (q: string) => api<import('@ecovita/shared').PrepFirmaDl>(`${B}preparar?${q}`, { cache: 'no-store' });
