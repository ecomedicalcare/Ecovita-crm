import type { TarifaArs } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, type Quien } from '../ventas/comun';

/**
 * fin-9b · tarifario de cada ARS: cuánto cubre de cada estudio (porcentaje del precio o monto fijo) y si pide autorización.
 * Lo ve quien ve las ARS («Ver facturas») y lo cambia quien factura («Facturar»), como el catálogo de ARS. La cita lo usa para
 * llenar sola la cobertura (`coberturaSugerida`) y para exigir la autorización (`exigeAutorizacion`).
 * fin-9e · tarifa por plan: plan '' = la general; la de un plan (Básico, Platino…) manda sobre la general para sus afiliados.
 */
const planDe = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);

/** Los planes de una ARS: los que tienen tarifa propia y los que traen sus afiliados. */
export async function planesDe(q: Quien, arsId: number): Promise<string[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las ARS.');
  return (await sel<{ p: string }>(`SELECT DISTINCT p FROM (SELECT plan AS p FROM finanzas.ars_tarifas WHERE ars_id = :a AND deleted_at IS NULL AND plan <> ''
      UNION SELECT trim(plan) FROM clinico.paciente_seguros WHERE ars_id = :a AND deleted_at IS NULL AND coalesce(trim(plan), '') <> '') x ORDER BY p`, { a: arsId })).map((x) => x.p);
}
export async function tarifasDe(q: Quien, arsId: number, plan = ''): Promise<TarifaArs[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las ARS.');
  return sel<TarifaArs>(`SELECT i.id::int AS item_id, i.nombre, coalesce(i.precio, 0)::float AS precio, t.tipo, t.valor::float AS valor, coalesce(t.requiere_autorizacion, false) AS requiere_autorizacion,
      CASE WHEN :p <> '' AND g.id IS NOT NULL THEN json_build_object('tipo', g.tipo, 'valor', g.valor::float, 'requiere_autorizacion', g.requiere_autorizacion) END AS general
    FROM finanzas.items i LEFT JOIN finanzas.ars_tarifas t ON t.item_id = i.id AND t.ars_id = :a AND t.plan = :p AND t.deleted_at IS NULL
    LEFT JOIN finanzas.ars_tarifas g ON g.item_id = i.id AND g.ars_id = :a AND g.plan = '' AND g.deleted_at IS NULL
    WHERE i.deleted_at IS NULL AND coalesce(i.tipo_item, 'servicio') = 'servicio' AND (i.activo OR t.id IS NOT NULL) ORDER BY i.nombre`, { a: arsId, p: planDe(plan) });
}

/** Guarda el tarifario de una ARS de una vez: las filas sin valor se quitan. */
export async function guardarTarifas(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para editar las ARS.');
  const ars = Number(i.ars_id) || 0, plan = planDe(i.plan), filas = Array.isArray(i.tarifas) ? (i.tarifas as Record<string, unknown>[]).slice(0, 2000) : [];
  if (!(await uno('SELECT 1 AS x FROM finanzas.ars WHERE id = :a AND deleted_at IS NULL', { a: ars }))) throw err('Esa ARS no existe.', 404, 'no_encontrado');
  // Una fila por estudio (si se repite, vale la última); todo en 2 consultas en vez de 2 por fila (arq-3, N2)
  const porItem = new Map<number, { tipo: string; valor: number; aut: boolean }>();
  for (const f of filas) {
    const item = Number(f.item_id) || 0, tipo = f.tipo === 'monto' ? 'monto' : 'porcentaje', valor = Math.round(Math.max(0, Number(f.valor) || 0) * 100) / 100;
    if (!item) continue;
    if (tipo === 'porcentaje' && valor > 100) throw err('El porcentaje de cobertura no puede pasar de 100 %.', 422, 'validacion');
    porItem.delete(item);
    porItem.set(item, { tipo, valor, aut: f.requiere_autorizacion === true });
  }
  const llenas = [...porItem].filter(([, x]) => x.valor !== 0 || x.aut), n = llenas.length;
  await tx(async (c) => {
    await ej(`UPDATE finanzas.ars_tarifas SET deleted_at = now() WHERE ars_id = :a AND plan = :p AND item_id = ANY(:is::bigint[]) AND deleted_at IS NULL`, { a: ars, p: plan, is: [...porItem.keys()] }, c);
    if (!n) return;
    await ej(`INSERT INTO finanzas.ars_tarifas (ars_id, item_id, plan, tipo, valor, requiere_autorizacion, actualizado_por)
      SELECT :a, x.i, :p, x.t, x.v, x.r, :u FROM unnest(:is::bigint[], :ts::text[], :vs::numeric[], :rs::boolean[]) AS x(i, t, v, r)`,
      { a: ars, p: plan, u: q.uid, is: llenas.map(([i]) => i), ts: llenas.map(([, x]) => x.tipo), vs: llenas.map(([, x]) => x.valor), rs: llenas.map(([, x]) => x.aut) }, c);
  });
  await registrarLog(q.uid, 'tarifario_ars', 'finanzas', `Tarifario de la ARS #${ars}${plan ? ` (plan ${plan})` : ''}: ${n} estudio(s) con cobertura`, p, { referencia: ars });
  return { mensaje: `Tarifario${plan ? ` del plan ${plan}` : ''} guardado: ${n} estudio${n === 1 ? '' : 's'} con cobertura.` };
}

/** La tarifa que vale de cada ítem: la del plan del afiliado si la tiene; si no, la general. */
const VIGENTE = `SELECT DISTINCT ON (item_id) * FROM finanzas.ars_tarifas WHERE ars_id = :a AND item_id IN (:i) AND plan IN ('', :p) AND deleted_at IS NULL ORDER BY item_id, plan DESC`;

/** Lo que cubre la ARS de cada ítem a su precio (para llenar la cita). */
export async function coberturaSugerida(arsId: number, items: number[], plan = '', c?: Cliente) {
  if (!arsId || !items.length) return [];
  return sel<{ item_id: number; tipo: 'porcentaje' | 'monto'; valor: number; requiere_autorizacion: boolean }>(`SELECT item_id::int AS item_id, tipo, valor::float AS valor, requiere_autorizacion
    FROM (${VIGENTE}) t`, { a: arsId, i: items, p: planDe(plan) }, c);
}

/** Estudios de la cita cuya tarifa pide autorización (el servidor no agenda cobertura sin ella). */
export async function exigeAutorizacion(arsId: number, items: number[], plan = '', c?: Cliente): Promise<string[]> {
  if (!arsId || !items.length) return [];
  return (await sel<{ n: string }>(`SELECT i.nombre AS n FROM (${VIGENTE}) t JOIN finanzas.items i ON i.id = t.item_id WHERE t.requiere_autorizacion`,
    { a: arsId, i: items, p: planDe(plan) }, c)).map((x) => x.n);
}
