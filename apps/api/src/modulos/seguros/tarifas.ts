import type { TarifaArs } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, type Quien } from '../ventas/comun';

/**
 * fin-9b · tarifario de cada ARS: cuánto cubre de cada estudio (porcentaje del precio o monto fijo) y si pide autorización.
 * Lo ve quien ve las ARS («Ver facturas») y lo cambia quien factura («Facturar»), como el catálogo de ARS. La cita lo usa para
 * llenar sola la cobertura (`coberturaSugerida`) y para exigir la autorización (`exigeAutorizacion`).
 */
export async function tarifasDe(q: Quien, arsId: number): Promise<TarifaArs[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las ARS.');
  return sel<TarifaArs>(`SELECT i.id::int AS item_id, i.nombre, coalesce(i.precio, 0)::float AS precio, t.tipo, t.valor::float AS valor, coalesce(t.requiere_autorizacion, false) AS requiere_autorizacion
    FROM finanzas.items i LEFT JOIN finanzas.ars_tarifas t ON t.item_id = i.id AND t.ars_id = :a AND t.deleted_at IS NULL
    WHERE i.deleted_at IS NULL AND coalesce(i.tipo_item, 'servicio') = 'servicio' AND (i.activo OR t.id IS NOT NULL) ORDER BY i.nombre`, { a: arsId });
}

/** Guarda el tarifario de una ARS de una vez: las filas sin valor se quitan. */
export async function guardarTarifas(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para editar las ARS.');
  const ars = Number(i.ars_id) || 0, filas = Array.isArray(i.tarifas) ? (i.tarifas as Record<string, unknown>[]).slice(0, 2000) : [];
  if (!(await uno('SELECT 1 AS x FROM finanzas.ars WHERE id = :a AND deleted_at IS NULL', { a: ars }))) throw err('Esa ARS no existe.', 404, 'no_encontrado');
  let n = 0;
  await tx(async (c) => {
    for (const f of filas) {
      const item = Number(f.item_id) || 0, tipo = f.tipo === 'monto' ? 'monto' : 'porcentaje', valor = Math.round(Math.max(0, Number(f.valor) || 0) * 100) / 100;
      if (!item) continue;
      if (tipo === 'porcentaje' && valor > 100) throw err('El porcentaje de cobertura no puede pasar de 100 %.', 422, 'validacion');
      const vacia = valor === 0 && f.requiere_autorizacion !== true;
      await ej(`UPDATE finanzas.ars_tarifas SET deleted_at = now() WHERE ars_id = :a AND item_id = :i AND deleted_at IS NULL`, { a: ars, i: item }, c);
      if (vacia) continue;
      await ej(`INSERT INTO finanzas.ars_tarifas (ars_id, item_id, tipo, valor, requiere_autorizacion, actualizado_por) VALUES (:a, :i, :t, :v, :r, :u)`,
        { a: ars, i: item, t: tipo, v: valor, r: f.requiere_autorizacion === true, u: q.uid }, c);
      n++;
    }
  });
  await registrarLog(q.uid, 'tarifario_ars', 'finanzas', `Tarifario de la ARS #${ars}: ${n} estudio(s) con cobertura`, p, { referencia: ars });
  return { mensaje: `Tarifario guardado: ${n} estudio${n === 1 ? '' : 's'} con cobertura.` };
}

/** Lo que cubre la ARS de cada ítem a su precio (para llenar la cita). */
export async function coberturaSugerida(arsId: number, items: number[], c?: Cliente) {
  if (!arsId || !items.length) return [];
  return sel<{ item_id: number; tipo: 'porcentaje' | 'monto'; valor: number; requiere_autorizacion: boolean }>(`SELECT item_id::int AS item_id, tipo, valor::float AS valor, requiere_autorizacion
    FROM finanzas.ars_tarifas WHERE ars_id = :a AND item_id IN (:i) AND deleted_at IS NULL`, { a: arsId, i: items }, c);
}

/** Estudios de la cita cuya tarifa pide autorización (el servidor no agenda cobertura sin ella). */
export async function exigeAutorizacion(arsId: number, items: number[], c?: Cliente): Promise<string[]> {
  if (!arsId || !items.length) return [];
  return (await sel<{ n: string }>(`SELECT i.nombre AS n FROM finanzas.ars_tarifas t JOIN finanzas.items i ON i.id = t.item_id
    WHERE t.ars_id = :a AND t.item_id IN (:i) AND t.deleted_at IS NULL AND t.requiere_autorizacion`, { a: arsId, i: items }, c)).map((x) => x.n);
}
