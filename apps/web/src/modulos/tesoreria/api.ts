import type { CeldaPulso, CxP, MovsTes, OpcionCta, PaginaGastos, PaginaTes, TipoCuentaTes, VistaGastos } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de Tesorería (fin-7a). */
export const pulso = () => api<CeldaPulso[]>('/api/tesoreria/pulso', { cache: 'no-store' });
export const CLAVE = '/api/tesoreria/pagina';
export const pagina = () => api<PaginaTes>(CLAVE, { cache: 'no-store' });
export const claveMovs = (t: TipoCuentaTes, id: number, p: number) => `/api/tesoreria/movimientos?tipo=${t}&id=${id}${p > 1 ? `&p=${p}` : ''}`;
export const movs = (k: string) => api<MovsTes>(k, { cache: 'no-store' });
export interface Catalogo { cuentas: OpcionCta[]; conceptos: { id: number; nombre: string; tipo: string }[]; centros: { id: number; nombre: string }[]; tipos_pago: { id: number; nombre: string }[]; origenes: { valor: string; nombre: string; saldo: number }[] }
export const catalogo = () => api<Catalogo>('/api/tesoreria/catalogo');
const post = async (a: string, b: unknown) => { const r = await api<{ mensaje: string; id?: number }>(`/api/tesoreria/${a}`, { method: 'POST', body: JSON.stringify(b) }); invalidar('/api/tesoreria'); return r; };
export const guardar = (f: Record<string, unknown>) => post('guardar', f);
export const accion = (tipo: TipoCuentaTes, id: number, a: string) => post('accion', { tipo, id, accion: a });
export const mov = (f: Record<string, unknown>) => post('mov', f);
export const contabilizar = (tipo: TipoCuentaTes, mov_id: number, contrapartida_id: number) => post('contabilizar', { tipo, mov_id, contrapartida_id });
export const transferir = (f: Record<string, unknown>) => post('transferir', f);
export const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const claveGastos = (v: VistaGastos, q: string, p: number) => `/api/tesoreria/gastos?${new URLSearchParams({ vista: v, ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;
export const gastos = (k: string) => api<PaginaGastos>(k, { cache: 'no-store' });
export const cxp = () => api<CxP>('/api/tesoreria/cxp', { cache: 'no-store' });
export const cxc = () => api<CxP>('/api/tesoreria/cxc', { cache: 'no-store' });
export const guardarGasto = (f: Record<string, unknown>) => post('gasto', f);
export const accionGasto = (id: number, a: string) => post('gasto_accion', { id, accion: a });
// fin-7d1: conciliación
export const concContable = (hasta: string) => api<{ hasta: string; items: import('@ecovita/shared').ConcContable[] }>(`/api/tesoreria/conc_contable?hasta=${hasta}`, { cache: 'no-store' });
export const conciliaciones = (banco: number) => api<{ items: import('@ecovita/shared').Conciliacion[] }>(`/api/tesoreria/conciliaciones?banco=${banco}`, { cache: 'no-store' });
export const conciliacion = (id: number) => api<import('@ecovita/shared').DetalleConciliacion>(`/api/tesoreria/conciliacion?id=${id}`, { cache: 'no-store' });
export const previa = (texto: string, mapa?: Record<string, number>) => api<import('@ecovita/shared').Previa>('/api/tesoreria/extracto_previa', { method: 'POST', body: JSON.stringify({ texto, mapa }) });
export const conciliar = (f: Record<string, unknown>) => post('conciliar', f);
export const concAccion = (id: number, accion: 'cerrar' | 'reabrir' | 'eliminar') => post('conciliacion_accion', { id, accion });
export const concLinea = (f: Record<string, unknown>) => post('conciliacion_linea', f);
export const concAuto = (id: number) => post('conciliacion_auto', { id });
// fin-7d2: tasas de cambio
export const tasas = () => api<import('@ecovita/shared').TasasHoy>('/api/tesoreria/tasas', { cache: 'no-store' });
export const guardarTasa = (f: Record<string, unknown>) => post('tasa', f);
export const borrarTasa = (id: number) => post('tasa_borrar', { id });
