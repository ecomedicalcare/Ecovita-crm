import { rutaValidar } from '@ecovita/shared';
import type { AnteriorRs, ComparaRs, DatosRs, FilaRs, FiltrosRs, PrioritarioRs, PuntoTendRs, UmbralesRs } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Reporte de salud (reporte-salud.php → /api/reporte-salud/:accion). Los filtros viven en la URL. */
const B = '/api/reporte-salud/';
export interface EmpresaRs { id: number; nombre: string; plantilla: number | null }
export interface OpcionesRs {
  empresas: { id: number; nombre: string }[]; medicos: { id: number; nombre: string; sexo: string }[]; umbrales: UmbralesRs;
  perm: { pdf: boolean; empresas: boolean; evaluaciones: boolean; umbrales: boolean; correo: boolean; tareas: boolean; citas: boolean; atender: boolean; comparar: boolean };
}
/** Seguimiento de un prioritario (M11; solo en el modo interno). */
export interface SeguimientoRs { atendido_en: string | null; atendido_por: string; nota: string; tarea_id: number | null; tarea_hecha: boolean }
export type PrioSegRs = PrioritarioRs & { seg?: SeguimientoRs | null };
export interface RespDatosRs { datos: Omit<DatosRs, 'prioritarios'> & { prioritarios: PrioSegRs[] }; empresa: EmpresaRs | null }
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
export interface MedicoFirmaRs { nombre: string; especialidad: string; exequatur: string; cmd: string; firma: string | null; sello: string | null; sello_forma: string }
export interface EmisionRs { id: number; codigo: string; token: string; fecha: string; medico: MedicoFirmaRs | null }
export type DatosPdfRs = RespDatosRs & { filas: FilaRs[]; centro: CentroRs; filtro: string; pesos: UmbralesRs['pesos']; recomendaciones: string[] | null; emision: EmisionRs | null };
/** Datos del PDF: el de trabajo (filtro actual) o el de un reporte emitido (`emitido`, con sus filtros y recomendaciones guardados). */
export const datosPdf = (f: FiltrosRs, emitido = 0) => api<DatosPdfRs>(`${B}pdf?${emitido ? `emitido=${emitido}` : qsRs(f)}`, { cache: 'no-store' });
export interface EmitidoRs { id: number; codigo: string; modo: string; fecha: string; total: number; indice: { valor: number; nivel: string } | null; anulado: boolean; empresa: string | null; medico: string }
export const claveEmitidos = (empresa: number) => `${B}emitidos${empresa ? `?empresa=${empresa}` : ''}`;
export const emitidos = (k: string) => api<EmitidoRs[]>(k);
const post = <T>(accion: string, cuerpo: unknown) => api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
export const emitir = (filtros: FiltrosRs, medico_id: number, recomendaciones: string[]) => post<{ id: number; codigo: string; mensaje: string }>('emitir', { filtros, medico_id, recomendaciones });
export const anular = (id: number, motivo: string) => post<{ mensaje: string }>('anular', { id, motivo });
export const urlValidarRs = (t: string) => `${location.origin}${rutaValidar('reporte-salud', t)}`;

/** Rutas de Ecognia que abre el reporte. */
export const rutas = { evaluacion: (id: number) => `/evaluacion_medica/${id}`, empresa: (id: number) => `/empresas/${id}`, empresas: '/empresas' };

/** Umbrales y pesos del reporte (M2): solo quien configura Evaluación médica. */
export const guardarUmbrales = (u: UmbralesRs) => api<{ umbrales: UmbralesRs; mensaje: string }>(`${B}umbrales`, { method: 'POST', body: JSON.stringify({ umbrales: u }) });

/** Enviar a la empresa (M10): el contexto (correos, plantillas, variables) y el envío con el PDF emitido adjunto. */
export interface PlantillaRs { id: number; nombre: string; asunto: string; cuerpo: string; reporte: boolean; predeterminada: boolean }
export interface ContextoEnvioRs { codigo: string; empresa: string; email: string; email_rrhh: string; vars: Record<string, string>; plantillas: PlantillaRs[]; admin_email: string }
export const contextoEnvio = (id: number) => api<ContextoEnvioRs>(`${B}envio?id=${id}`, { cache: 'no-store' });
export const enviar = (c: { id: number; para: string; plantilla_id: number; asunto: string; cuerpo: string; copia_admin: boolean; guardar_email: boolean; adjunto: { b64: string; nombre: string } }) =>
  post<{ mensaje: string }>('enviar', c);
/** Excel del listado (M9): las filas del filtro; la API lo anota en la bitácora. */
export const datosExcel = (f: FiltrosRs) => api<{ filas: FilaRs[]; empresa: EmpresaRs | null; centro: string; filtro: string }>(`${B}excel?${qsRs(f)}`, { cache: 'no-store' });

/** Análisis (reporte-salud-3): tendencia por trimestre y «vs. período anterior» (M7), comparar empresas (M8, interno). */
export const claveTendencia = (f: FiltrosRs) => `${B}tendencia?${qsRs(f)}`;
export const tendencia = (k: string) => api<{ puntos: PuntoTendRs[]; anterior: AnteriorRs | null }>(k);
export const claveComparar = (f: FiltrosRs) => `${B}comparar?${qsRs({ ...f, empresa: 0 })}`;
export type ComparaFila = ComparaRs;
export const comparar = (k: string) => api<{ filas: ComparaRs[] }>(k);
/** Prioritarios accionables (M11): tarea de seguimiento, atendido / reabrir. */
export const seguimiento = (c: { evaluacion_id: number; accion: 'tarea' | 'atender' | 'reabrir'; nota?: string; nivel?: string; accion_txt?: string; motivos?: string[] }) =>
  post<{ mensaje: string; tarea_id?: number }>('seguimiento', c);
export const rutaAgendar = (paciente: number) => `/agenda?paciente_id=${paciente}`;
