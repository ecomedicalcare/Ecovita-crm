import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, log, puede, s, type Quien } from './comun';

/**
 * «Desde la Agenda» (evaluacion-4): qué subcategorías del catálogo generan una evaluación «solicitada» al completar la
 * cita. Mientras Finanzas › Ítems no esté en Ecognia, se elige aquí; solo quien configura el sistema lo cambia.
 */
/** Si la subcategoría genera evaluación: lo elegido o, si nadie lo eligió, el de fábrica (certificados y evaluaciones). */
export const GENERA_SQL = `coalesce(sc.genera_evaluacion, sistema.sin_tildes(coalesce(sc.nombre, '')) ~ '(certificad|evaluacion|ocupacional|pre.?empleo)')`;

export interface SubcatEval { id: number; nombre: string; categoria: string; items: number; genera: boolean }

export async function subcategoriasEval(q: Quien): Promise<{ lista: SubcatEval[]; puede: boolean }> {
  const lista = await sel<Record<string, unknown>>(`SELECT sc.id::int, coalesce(sc.nombre, '') AS nombre, coalesce(c.nombre, '') AS categoria, ${GENERA_SQL} AS genera,
      (SELECT count(*)::int FROM finanzas.items i WHERE i.subcategoria_id = sc.id AND i.deleted_at IS NULL AND coalesce(i.activo, true)) AS items
    FROM finanzas.item_subcategorias sc LEFT JOIN finanzas.item_categorias c ON c.id = sc.categoria_id
    WHERE sc.deleted_at IS NULL AND coalesce(sc.activo, true) ORDER BY ${GENERA_SQL} DESC, c.nombre, sc.nombre`);
  return { lista: lista.map((r) => ({ id: Number(r.id), nombre: s(r.nombre), categoria: s(r.categoria), items: Number(r.items) || 0, genera: r.genera === true })), puede: puede(q, 'puede_configurar_sistema') };
}

export async function ponerSubcategoria(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Solo quien configura el sistema elige qué citas generan evaluación.');
  const id = Number(i.id) || 0, on = i.genera === true;
  const r = await uno<{ nombre: string }>(`UPDATE finanzas.item_subcategorias SET genera_evaluacion = :on WHERE id = :id AND deleted_at IS NULL RETURNING coalesce(nombre, '') AS nombre`, { id, on });
  if (!r) throw err('Subcategoría no encontrada.', 404, 'no_encontrado');
  await log(q, 'subcategoria_genera_evaluacion', `Subcategoría «${r.nombre}» ${on ? 'genera' : 'ya no genera'} evaluación médica al completar la cita`, p, id);
  return { ok: true, msg: on ? `Las citas de «${r.nombre}» crearán su evaluación al completarse.` : `Las citas de «${r.nombre}» ya no crean evaluación.` };
}
