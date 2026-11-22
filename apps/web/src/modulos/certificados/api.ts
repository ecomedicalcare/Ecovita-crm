import type { PlantillaCorreoCert, CertDetalle, MedicoCert, OpcionesCert, PacienteCert, PaginaCert, PdfCert, PulsoCert } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { registrarIdiomas } from './pdf/otros';

/** Certificados (certificados-actions.php → /api/certificados/:accion). */
const B = '/api/certificados/';
export interface FiltrosCert { q: string; tipo: string; estado: string; medico: number; empresa: number; paciente: number; desde: string; hasta: string; fecha: string; apostilla: string }
export const FILTROS0: FiltrosCert = { q: '', tipo: '', estado: '', medico: 0, empresa: 0, paciente: 0, desde: '', hasta: '', fecha: '', apostilla: '' };
export const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPC = `${B}opciones`;
/** Al cargar las opciones quedan registrados los idiomas (los creados traen sus textos para el modal y el PDF). */
export const opciones = () => api<OpcionesCert>(CLAVE_OPC).then((o) => { registrarIdiomas(o.idiomas); return o; });
export const CLAVE_PULSO = `${B}pulso`;
export const pulso = () => api<PulsoCert>(CLAVE_PULSO);
export const claveLista = (f: FiltrosCert, page: number) => `${B}lista?${qs({ ...f, page })}`;
export const lista = (k: string) => api<PaginaCert>(k);
export const claveDetalle = (id: number) => `${B}detalle?id=${id}`;
export const detalle = (k: string) => api<CertDetalle>(k);
export const pdfDatos = (id: number) => api<PdfCert>(`${B}pdf?id=${id}`, { cache: 'no-store' });
export const pdfsDatos = (ids: number[]) => api<PdfCert[]>(`${B}pdfs?ids=${ids.join(',')}`, { cache: 'no-store' });
export const buscarMedicos = (q: string) => api<{ medicos: MedicoCert[] }>(`${B}buscar_medicos?${qs({ q })}`).then((r) => r.medicos);
export const buscarPacientes = (q: string) => api<{ resultados: PacienteCert[] }>(`${B}pacientes?${qs({ q })}`).then((r) => r.resultados);
export const paciente = (id: number) => api<{ paciente: PacienteCert | null }>(`${B}pacientes?pid=${id}`, { cache: 'no-store' }).then((r) => r.paciente);
export const idsZip = (estado: string, ids: number[] = []) => api<{ ids: number[] }>(`${B}ids_zip?${qs({ estado, ids: ids.join(',') })}`, { cache: 'no-store' }).then((r) => r.ids);
export const urlCsv = (f: FiltrosCert) => `${B}csv?${qs({ ...f })}`;

/** POST y refresco de lo que dependa del cambio (lista, pulso, detalle). */
export async function enviar<T = { ok: boolean; msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  if (accion !== 'traducir') refrescar();
  return r;
}
export const refrescar = () => { invalidar(`${B}lista`); invalidar(CLAVE_PULSO); invalidar(`${B}detalle`); };

/* Apostilla (024): subir el documento apostillado (multipart), verlo, quitarlo y enviarlo; plantillas de correo. */
export const urlApostilla = (id: number, bajar = false) => `${B}apostilla?id=${id}${bajar ? '&descargar=1' : ''}`;
export async function subirApostilla(id: number, archivo: File) {
  const fd = new FormData(); fd.append('id', String(id)); fd.append('archivo', archivo);
  const r = await api<{ ok: boolean; msg: string }>(`${B}subir_apostilla`, { method: 'POST', body: fd });
  refrescar();
  return r;
}
export const CLAVE_CORREO = `${B}correo_plantilla`;
export const correoPlantilla = () => api<{ plantilla: PlantillaCorreoCert }>(CLAVE_CORREO, { cache: 'no-store' }).then((r) => r.plantilla);
export async function guardarCorreo(p: PlantillaCorreoCert) {
  const r = await api<{ ok: boolean; msg: string; plantilla: PlantillaCorreoCert }>(CLAVE_CORREO, { method: 'POST', body: JSON.stringify(p) });
  invalidar(CLAVE_CORREO);
  return r;
}
