import type { CitaAgenda } from '@ecovita/shared';
import { esWeb, estudiosTxt, vis } from '../util';

/**
 * Filtro de la vista Lista (pedido de Carlos, 20-nov-2026): sobre las citas que ya están cargadas (responde al instante):
 * estados (varios a la vez), pago (cobradas / por cobrar), método de pago, origen (web / personal), estudio y médico.
 * Los totales del encabezado y la impresión usan lo filtrado.
 */
export interface FiltroLista { estados: string[]; pago: '' | 'cobradas' | 'porcobrar'; metodo: string; origen: '' | 'web' | 'admin'; estudio: string; medico: number }
export const FILTRO_LISTA_VACIO: FiltroLista = { estados: [], pago: '', metodo: '', origen: '', estudio: '', medico: 0 };
export const ESTADOS_LISTA: [string, string][] = [['pendiente', 'Pendientes'], ['confirmada', 'Confirmadas'], ['completada', 'Completadas'], ['cancelada', 'Canceladas'], ['no_show', 'No se presentaron']];

export function filtrarLista(citas: CitaAgenda[], f: FiltroLista) {
  return citas.filter((c) => (!f.estados.length || f.estados.includes(vis(c)))
    && (!f.pago || (f.pago === 'cobradas' ? c.pagado : !c.pagado && !['cancelada', 'no_show'].includes(vis(c))))
    && (!f.metodo || (c.metodo_pago_nombre ?? '') === f.metodo)
    && (!f.origen || (f.origen === 'web' ? esWeb(c) : !esWeb(c)))
    && (!f.estudio || estudiosTxt(c).split(', ').includes(f.estudio))
    && (!f.medico || c.medico_id === f.medico));
}
export const cuantosFiltros = (f: FiltroLista) => [f.estados.length > 0, f.pago, f.metodo, f.origen, f.estudio, f.medico].filter(Boolean).length;

/** Las opciones que de verdad hay en el rango (métodos de pago, estudios y médicos), ordenadas. */
export function opcionesLista(citas: CitaAgenda[]) {
  const uno = (l: (string | null | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es'));
  const medicos = new Map<number, string>();
  for (const c of citas) if (c.medico_id && c.medico_nombre) medicos.set(c.medico_id, c.medico_nombre);
  return { metodos: uno(citas.map((c) => c.metodo_pago_nombre)), estudios: uno(citas.flatMap((c) => estudiosTxt(c).split(', '))),
    medicos: [...medicos].sort((a, b) => a[1].localeCompare(b[1], 'es')) };
}

/** Total general (lo que suman las citas no canceladas) y lo facturado (cobrado). */
export function totalesLista(citas: CitaAgenda[]) {
  const vivas = citas.filter((c) => !['cancelada', 'no_show'].includes(vis(c)));
  return { general: vivas.reduce((t, c) => t + Number(c.costo_final ?? 0), 0), cobrado: citas.filter((c) => c.pagado).reduce((t, c) => t + Number(c.monto_pagado ?? c.costo_final ?? 0), 0) };
}
