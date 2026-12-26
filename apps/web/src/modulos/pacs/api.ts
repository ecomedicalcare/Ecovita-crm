import type { AlertaPuente, DatosSinAsignar, AvisoCritico, ContactoCriticoPacs, GuardarAdenda, VersionPlantillaPacs, FrasePacs, GuardarFrasePacs, DatosPlantillasPacs, DatosInformePacs, FirmaMedicoEval, GuardarInformePacs, RespGuardarInformePacs, ActividadPacs, EstadisticasPacs, EstudioPacs, FiltrosPacs, LineaPacs, OpcionesPacs, PacienteBuscaPacs, PaginaPacs, PulsoPacs } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** PACS (pacs-actions.php → /api/pacs/:accion). Las claves de caché salen de aquí para que la lista, el pulso y la historia se refresquen juntos. */
const B = '/api/pacs/';
export const qs = (o: Record<string, string | number | boolean | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v !== false && v != null).map(([k, v]) => [k, v === true ? '1' : String(v)])).toString();
const fq = (f: FiltrosPacs) => ({ ...f, tab: f.tab === 'todos' ? '' : f.tab });

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesPacs>(CLAVE_OPC);
/** El pulso cuenta las pestañas con los filtros (sin la pestaña ni la vista). */
export const clavePulso = (f: FiltrosPacs) => `${B}pulso?${qs({ ...fq(f), tab: '', vista: '' })}`;
export const pulso = (k: string) => api<PulsoPacs>(k);
export const claveLista = (f: FiltrosPacs, page: number) => `${B}lista?${qs({ ...fq(f), page })}`;
export const lista = (k: string) => api<PaginaPacs>(k);
export const claveHistoria = (pid: number) => `${B}historia?paciente_id=${pid}`;
export const historia = (k: string) => api<LineaPacs>(k, { cache: 'no-store' });
export const claveEstudio = (id: number) => `${B}estudio?id=${id}`;
export const estudio = (k: string) => api<EstudioPacs>(k, { cache: 'no-store' });
export const claveActividad = (id: number) => `${B}actividad?id=${id}`;
export const actividad = (k: string) => api<{ items: ActividadPacs[] }>(k, { cache: 'no-store' });
export const previos = (id: number) => api<{ estudios: { id: number; numero: string; modalidad: string; tipo: string; fecha: string; archivos: number }[] }>(`${B}previos?id=${id}`, { cache: 'no-store' });
export const recetaCollage = (id: number) => api<{ receta: Record<string, unknown> | null }>(`${B}receta?id=${id}`, { cache: 'no-store' });
export const claveInforme = (id: number) => `${B}informe?id=${id}`;
export const datosInforme = (k: string) => api<DatosInformePacs>(k, { cache: 'no-store' });
/** Firma y sello del médico incrustados (la ruta nunca viaja al navegador). */
export const firmaMedico = (id: number) => api<FirmaMedicoEval>(`${B}firma?id=${id}`);
/** pacs-m2: firmar un informe crítico abre un aviso pendiente; la campana (/api/marco) se refresca enseguida. */
export const guardarInforme = async (d: GuardarInformePacs) => {
  const r = await api<RespGuardarInformePacs>(`${B}guardar_informe`, { method: 'POST', body: JSON.stringify(d) });
  if (d.finalizar && d.critico) invalidar('/api/marco');
  return r;
};
export const CLAVE_PLANTILLAS = `${B}plantillas`;
export const plantillas = () => api<DatosPlantillasPacs>(CLAVE_PLANTILLAS, { cache: 'no-store' });
/** inf-3b: versiones de una plantilla y «Restaurar». */
export const versionesPlantilla = (id: number) => api<{ versiones: VersionPlantillaPacs[] }>(`${B}plantilla_versiones?id=${id}`, { cache: 'no-store' });
export const restaurarPlantilla = (id: number, version: number) => enviar<{ ok: boolean; msg: string }>('restaurar_plantilla', { plantilla_id: id, version_id: version });
/** inf-4: frases rápidas «/» del informe. */
export const CLAVE_FRASES = `${B}frases`;
export const frases = () => api<FrasePacs[]>(CLAVE_FRASES);
export const guardarFrase = (d: GuardarFrasePacs) => enviar<{ ok: boolean; msg: string; id: number }>('guardar_frase', d);
export const borrarFrase = (id: number) => enviar('borrar_frase', { frase_id: id });
export const CLAVE_STATS = `${B}estadisticas`;
export const estadisticas = () => api<EstadisticasPacs>(CLAVE_STATS, { cache: 'no-store' });
export const buscarPacientes = (q: string) => api<{ resultados: PacienteBuscaPacs[] }>(`${B}pacientes?${qs({ q })}`).then((r) => r.resultados);
export const pacientePorId = (id: number) => api<{ resultados: PacienteBuscaPacs[] }>(`${B}pacientes?id=${id}`).then((r) => r.resultados[0] ?? null);
/** Imagen del estudio (siempre por la API, con sesión). `mini` = miniatura sin bitácora. */
export const urlArchivo = (id: number, modo: 'mini' | 'ver' | 'descargar' | 'video' = 'ver') => `${B}archivo?id=${id}&modo=${modo}`;
export const urlCsv = (f: FiltrosPacs, ids: number[] = []) => `${B}csv?${ids.length ? qs({ ids: ids.join(',') }) : qs({ ...fq(f), vista: '' })}`;

export async function enviar<T = { ok: boolean; msg?: string }>(accion: string, datos: Record<string, unknown>, borrado?: number): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  refrescar(borrado);
  return r;
}
// pacs-m2 · hallazgo crítico (F1) y adenda (F5). Avisar también refresca la campana (/api/marco).
export const contactoCritico = (id: number) => api<ContactoCriticoPacs>(`${B}critico_contacto?id=${id}`, { cache: 'no-store' });
export const avisarCritico = async (d: AvisoCritico) => { const r = await enviar<{ ok: boolean; msg: string }>('critico_avisar', d); invalidar('/api/marco'); return r; };
export const correoCritico = (estudio_id: number, medico_id: number) => enviar<{ ok: boolean; msg: string }>('critico_correo', { estudio_id, medico_id });
export const firmarAdenda = (d: GuardarAdenda) => enviar<{ ok: boolean; msg: string; id: number }>('adenda', d);
// pacs-d3 · Imágenes sin asignar y confirmar el paciente
export const CLAVE_SIN_ASIGNAR = `${B}sin_asignar`;
export const sinAsignar = () => api<DatosSinAsignar>(CLAVE_SIN_ASIGNAR, { cache: 'no-store' });
export const CLAVE_SALUD = `${B}puente_salud`; // pacs-d3d
export const saludPuente = () => api<{ alertas: AlertaPuente[] }>(CLAVE_SALUD, { cache: 'no-store' });
export const urlSinAsignar = (id: number) => `${B}sin_asignar_archivo?id=${id}`;
export const estudiosParaAsignar = (q: string) => api<{ estudios: { id: number; numero: string; paciente: string; tipo: string; fecha: string }[] }>(`${B}sin_asignar_estudios?${qs({ q })}`).then((r) => r.estudios);
export const asignarImagenes = (clave: string, estudio_id: number) => enviar<{ ok: boolean; msg: string }>('sin_asignar_asignar', { clave, estudio_id });
export const descartarImagenes = (clave: string, motivo: string) => enviar<{ ok: boolean; msg: string }>('sin_asignar_descartar', { clave, motivo });
export const confirmarPaciente = (estudio_id: number) => enviar<{ ok: boolean; msg: string }>('confirmar_paciente', { estudio_id });
/** `borrado`: el estudio que se acaba de mandar a la papelera no se vuelve a pedir (daba 404 en el detalle, BTN-004). */
export const refrescar = (borrado?: number) => { for (const k of ['lista', 'pulso', 'historia', 'estudio', 'actividad', 'estadisticas', 'informe', 'plantillas', 'frases', 'critico_contacto', 'sin_asignar']) invalidar(`${B}${k}`, borrado ? `${B}${k}?id=${borrado}` : undefined); };

/**
 * Rutas de Ecognia y lo que todavía vive en el CRM mientras se migran las rondas siguientes:
 * la papelera (módulo propio) y el envío y ZIP (pacs-4). Se abren en otra pestaña.
 */
export const rutas = {
  lista: '/pacs', nuevo: (pid?: number) => `/pacs/nuevo${pid ? `?paciente_id=${pid}` : ''}`,
  ver: (id: number, cmp?: number) => `/pacs/${id}${cmp ? `?cmp=${cmp}` : ''}`, informe: (id: number) => `/pacs/${id}/informe`, mapa: (id: number) => `/pacs/${id}/mapa`,
  sinAsignar: '/pacs/sin-asignar', plantillas: '/pacs/plantillas', frases: '/pacs/plantillas/frases', plantillasDe: (m: string) => `/pacs/plantillas?modalidad=${encodeURIComponent(m)}`,
  plantilla: (id: number | 'nueva', o: { modalidad?: string; tipo?: string; dup?: number } = {}) => `/pacs/plantillas/${id}${id === 'nueva' ? `?${qs(o)}` : ''}`,
};
export const abrir = (url: string) => void window.open(url, '_blank', 'noopener');
