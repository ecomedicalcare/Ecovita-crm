import type { CierreAnual, HistPeriodo, PaginaPeriodos, PropuestaPeriodo, RevisionCierre } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Contabilidad › Períodos (fin-8b1). Todo cambio refresca la Contabilidad entera (pulso, salud, asientos). */
const g = <T>(u: string) => api<T>(u, { cache: 'no-store' });
export const CLAVE_PER = '/api/contabilidad/periodos';
export const periodos = () => g<PaginaPeriodos>(CLAVE_PER);
export const revision = (id: number) => g<RevisionCierre>(`/api/contabilidad/periodo_revision?id=${id}`);
export const propuesta = (id: number, tipo: string) => g<PropuestaPeriodo[]>(`/api/contabilidad/periodo_propuesta?id=${id}&tipo=${tipo}`);
export const cierreAnual = (id: number) => g<CierreAnual>(`/api/contabilidad/cierre_anual?id=${id}`);
export const historial = (tipo: string, id: number) => g<HistPeriodo[]>(`/api/contabilidad/periodo_historial?tipo=${tipo}&id=${id}`);
const post = async (a: string, b: unknown) => { const r = await api<{ mensaje: string; id?: number }>(`/api/contabilidad/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/contabilidad'); return r; };
export const guardarFiscal = (f: Record<string, unknown>) => post('periodo_fiscal', f);
export const guardarPeriodo = (f: Record<string, unknown>) => post('periodo', f);
export const eliminar = (tipo: 'fiscal' | 'contable', id: number) => post('periodo_eliminar', { tipo, id });
export const generar = (id: number, tipo: string) => post('periodo_generar', { id, tipo });
export const siguiente = (id: number, tipo: string) => post('periodo_siguiente', { id, tipo });
export const accion = (b: { id: number; accion: string; motivo?: string; forzar?: boolean; cerrar_meses?: boolean }) => post('periodo_accion', b);
export const aplicarCierre = (id: number) => post('cierre_anual', { id });
export const revertirCierre = (id: number, motivo: string) => post('cierre_anual_revertir', { id, motivo });
