import type { AvisoTareas, BandejaTareas, EstadoBandeja, ListaTareas, Tarea, VistaTareas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { editarConsultas, invalidar } from '@/lib/consulta';

/** Llamadas de Tareas (agenda-tareas-actions.php → /api/tareas/:accion). */
const B = '/api/tareas/';
export const claveLista = (anio: number, vista: VistaTareas) => `${B}listar?desde=${anio}-01-01&hasta=${anio}-12-31&vista=${vista}`;
export const listar = (clave: string) => api<ListaTareas>(clave);
export const CLAVE_RESUMEN = `${B}resumen`;
export const resumen = () => api<{ hoy: number; vencidas: number; semana: number; hechas_hoy: number }>(CLAVE_RESUMEN);
export const claveBandeja = (o: { ver: VistaTareas; estado: EstadoBandeja; q: string; persona: number; pagina: number }) =>
  `${B}bandeja?ver=${o.ver}&estado=${o.estado}&q=${encodeURIComponent(o.q)}&persona=${o.persona}&pagina=${o.pagina}`;
export const bandeja = (clave: string) => api<BandejaTareas>(clave);
export const CLAVE_AVISO = `${B}aviso`;
export const aviso = () => api<AvisoTareas>(CLAVE_AVISO);
export const CLAVE_USUARIOS = `${B}usuarios`;
export const usuarios = () => api<{ usuarios: { id: number; nombre: string; yo: boolean }[] }>(CLAVE_USUARIOS).then((r) => r.usuarios);
export interface PacienteBusca { id: number; nombre: string; codigo: string | null; telefono: string | null }
export const pacientes = (q: string) => api<{ pacientes: PacienteBusca[] }>(`${B}pacientes?q=${encodeURIComponent(q)}`).then((r) => r.pacientes);
export type Resp = { ok: true; msg: string; tarea?: Tarea; siguiente?: Tarea | null; id?: number };
/**
 * LAT-018 (cap-2): marcar hecha o reabrir se ve al instante en todas las listas guardadas; si el servidor dice que no,
 * vuelve. Solo se piden de nuevo los conteos y la bandeja (su filtro puede sacarla); el calendario ya quedó al día.
 */
export async function marcarTarea(t: Pick<Tarea, 'id' | 'completada'>, completada: boolean): Promise<Resp> {
  const marcar = (v: boolean) => editarConsultas<ListaTareas>(`${B}listar`, (d) => {
    if (!d.tareas.some((x) => x.id === t.id) && !d.vencidas.some((x) => x.id === t.id)) return undefined;
    const tareas = d.tareas.map((x) => (x.id === t.id ? { ...x, completada: v } : x));
    // Una vencida que se marca hecha sale de «Vencidas»; reabrir una pasada la devuelve al volver a pedir la lista
    return { ...d, tareas, vencidas: v ? d.vencidas.filter((x) => x.id !== t.id) : d.vencidas };
  });
  marcar(completada);
  try {
    const r = await api<Resp>(`${B}completar`, { method: 'POST', body: JSON.stringify({ id: t.id, completada }) });
    invalidar(B, completada && !r.siguiente ? [`${B}listar`] : []);
    return r;
  } catch (e) {
    invalidar(`${B}listar`);
    throw e;
  }
}

/** Escritura: al terminar se refresca todo lo de Tareas. */
export async function enviar(accion: string, datos: Record<string, unknown>): Promise<Resp> {
  const r = await api<Resp>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  return r;
}
