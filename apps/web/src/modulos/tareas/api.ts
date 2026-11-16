import type { AvisoTareas, BandejaTareas, EstadoBandeja, ListaTareas, Tarea, VistaTareas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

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
/** Escritura: al terminar se refresca todo lo de Tareas. */
export async function enviar(accion: string, datos: Record<string, unknown>): Promise<Resp> {
  const r = await api<Resp>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  return r;
}
