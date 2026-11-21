import type { DatosRs, FilaRs, FiltrosRs, UmbralesRs } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Reporte de salud (reporte-salud.php → /api/reporte-salud/:accion). Los filtros viven en la URL. */
const B = '/api/reporte-salud/';
export interface EmpresaRs { id: number; nombre: string; plantilla: number | null }
export interface OpcionesRs {
  empresas: { id: number; nombre: string }[]; umbrales: UmbralesRs;
  perm: { pdf: boolean; empresas: boolean; evaluaciones: boolean; umbrales: boolean; correo: boolean };
}
export interface RespDatosRs { datos: DatosRs; empresa: EmpresaRs | null }
export interface PaginaRs { items: FilaRs[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number }

export const qsRs = (f: FiltrosRs, extra: Record<string, string | number> = {}) => new URLSearchParams(Object.entries({
  empresa: f.empresa, desde: f.desde, hasta: f.hasta, sexo: f.sexo, edad_desde: f.edad_desde, edad_hasta: f.edad_hasta,
  estado: f.estado === 'finalizado' ? '' : f.estado, todas: f.todas ? 1 : 0, modo: f.modo === 'empresa' ? 'empresa' : '', ...extra,
}).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesRs>(CLAVE_OPC);
export const claveDatos = (f: FiltrosRs) => `${B}datos?${qsRs(f)}`;
export const datos = (k: string) => api<RespDatosRs>(k);
export const claveLista = (f: FiltrosRs, page: number, q: string, clas: string) => `${B}lista?${qsRs(f, { page: page > 1 ? page : 0, q, clas })}`;
export const lista = (k: string) => api<PaginaRs>(k);
export interface CentroRs { nombre: string; rnc: string; telefono: string; direccion: string; email: string; logo: string | null }
export type DatosPdfRs = RespDatosRs & { filas: FilaRs[]; centro: CentroRs; filtro: string };
export const datosPdf = (f: FiltrosRs) => api<DatosPdfRs>(`${B}pdf?${qsRs(f)}`, { cache: 'no-store' });

/** Rutas de Ecognia que abre el reporte. */
export const rutas = { evaluacion: (id: number) => `/evaluacion_medica/${id}`, empresa: (id: number) => `/empresas/${id}`, empresas: '/empresas' };

/** Umbrales y pesos del reporte (M2): solo quien configura Evaluación médica. */
export const guardarUmbrales = (u: UmbralesRs) => api<{ umbrales: UmbralesRs; mensaje: string }>(`${B}umbrales`, { method: 'POST', body: JSON.stringify({ umbrales: u }) });
