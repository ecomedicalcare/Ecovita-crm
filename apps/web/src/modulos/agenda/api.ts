import type { AnioAgenda, DetalleCita, EventosAgenda, KpisAgenda, OpcionesAgenda } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';

/** Llamadas de la Agenda (api-agenda.php → /api/agenda/:accion). */
const B = '/api/agenda/';
export interface FiltrosAgenda { estado: string; origen: string; medico: number; buscar: string }
export const FILTROS_INICIO: FiltrosAgenda = { estado: '', origen: '', medico: 0, buscar: '' };
const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPCIONES = `${B}opciones`;
export const opciones = () => api<OpcionesAgenda>(CLAVE_OPCIONES);
export const claveEventos = (vista: string, fecha: string, f: FiltrosAgenda, desde?: string, hasta?: string) =>
  `${B}eventos?${qs({ vista, fecha, desde, hasta, ...f })}`;
export const eventos = (clave: string) => api<EventosAgenda>(clave);
export const CLAVE_KPIS = `${B}kpis`;
export const kpis = () => api<KpisAgenda>(CLAVE_KPIS);
export const claveAnio = (y: number) => `${B}anio?year=${y}`;
export const anio = (y: number) => api<AnioAgenda>(claveAnio(y));
export const claveCita = (id: number) => `${B}cita?id=${id}`;
export const cita = (id: number) => api<DetalleCita>(claveCita(id));
export interface Hallazgo { id: number; nombre: string; estudio: string | null; telefono: string | null; fecha: string; estado: string; medico: string | null }
export const buscar = (q: string) => api<{ rows: Hallazgo[] }>(`${B}buscar?${qs({ q })}`).then((r) => r.rows);

/** Escritura: al terminar se refresca todo lo de la Agenda. */
export async function enviar<T = { ok: true; msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  return r;
}

/** Lo que sigue en el CRM hasta sus rondas (crear / editar / cobrar / recordatorios / TV / tareas). */
export const enCrm = {
  agenda: (q = '') => urlCrm(`agenda.php${q}`)!,
  cita: (id: number) => urlCrm(`agenda.php?cita=${id}`)!,
  nueva: (fecha?: string, hora?: string) => urlCrm(`agenda.php?nueva=1${fecha ? `&fecha=${fecha}` : ''}${hora ? `&hora=${hora}` : ''}`)!,
  tv: () => urlCrm('agenda-tv.php')!,
  tareas: () => urlCrm('tareas.php')!,
};
