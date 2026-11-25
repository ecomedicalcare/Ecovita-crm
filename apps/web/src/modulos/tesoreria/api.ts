import type { MovsTes, OpcionCta, PaginaTes, TipoCuentaTes } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Tesorería (fin-7a). */
export const CLAVE = '/api/tesoreria/pagina';
export const pagina = () => api<PaginaTes>(CLAVE, { cache: 'no-store' });
export const claveMovs = (t: TipoCuentaTes, id: number, p: number) => `/api/tesoreria/movimientos?tipo=${t}&id=${id}${p > 1 ? `&p=${p}` : ''}`;
export const movs = (k: string) => api<MovsTes>(k, { cache: 'no-store' });
export interface Catalogo { cuentas: OpcionCta[]; conceptos: { id: number; nombre: string; tipo: string }[] }
export const catalogo = () => api<Catalogo>('/api/tesoreria/catalogo');
const post = async (a: string, b: unknown) => { const r = await api<{ mensaje: string; id?: number }>(`/api/tesoreria/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/tesoreria'); return r; };
export const guardar = (f: Record<string, unknown>) => post('guardar', f);
export const accion = (tipo: TipoCuentaTes, id: number, a: string) => post('accion', { tipo, id, accion: a });
export const mov = (f: Record<string, unknown>) => post('mov', f);
export const contabilizar = (tipo: TipoCuentaTes, mov_id: number, contrapartida_id: number) => post('contabilizar', { tipo, mov_id, contrapartida_id });
export const transferir = (f: Record<string, unknown>) => post('transferir', f);
export const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
