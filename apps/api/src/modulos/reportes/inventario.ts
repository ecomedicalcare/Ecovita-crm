import type { ConciliacionInv } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { exigir, puede, type Quien } from '../agenda/comun';
import { SALDO_CTA } from '../contabilidad/cuentas';
import { registrarLog } from '../perfil/registro';

/**
 * rep-3 · Conciliación de inventario (docs/plan-reportes.md): el valor del almacén al corte contra el saldo de las cuentas
 * de inventario de la contabilidad a la misma fecha, con la diferencia y su detalle.
 * - Almacén (kardex): lo de hoy (existencia × costo promedio) menos lo que entró o salió DESPUÉS del corte, a su costo.
 *   Las transferencias entre almacenes no cambian el total (su salida y su entrada se anulan).
 * - Contabilidad: saldo de apertura + asientos confirmados hasta el corte de las cuentas elegidas (por defecto, las de
 *   activo cuyo nombre dice «inventario»). Pide «Ver contabilidad»; sin él solo se ve el lado del almacén.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
// Movimientos vigentes posteriores al corte (fecha de Santo Domingo), con signo: entrada suma, salida resta
const DESPUES = `m.deleted_at IS NULL AND m.creado_en >= ((:corte::date + 1)::timestamp AT TIME ZONE 'America/Santo_Domingo')`;
const SIGNO = `CASE WHEN m.tipo = 'entrada' THEN 1 WHEN m.tipo = 'salida' THEN -1 ELSE 0 END`;

export async function conciliacionInv(q: Quien, g: URLSearchParams): Promise<ConciliacionInv> {
  exigir(puede(q, 'puede_ver_inventario'), 'Necesitas «Ver inventario» para este reporte.');
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(g.get('corte') ?? '') && g.get('corte')! <= hoy() ? g.get('corte')! : hoy(), ctb = puede(q, 'puede_ver_contabilidad');
  const filas = await sel<ConciliacionInv['filas'][number]>(`WITH d AS (
      SELECT m.articulo_id, sum(${SIGNO} * m.cantidad) AS c, sum(${SIGNO} * m.cantidad * coalesce(m.costo_unitario, 0)) AS v
      FROM inventario.movimientos m WHERE ${DESPUES} GROUP BY m.articulo_id)
    SELECT a.id::int AS id, coalesce(a.codigo, '') AS codigo, coalesce(a.nombre, '') AS nombre, coalesce(a.unidad, '') AS unidad, coalesce(a.categoria, '') AS categoria,
      round(coalesce(a.stock_actual, 0) - coalesce(d.c, 0), 2)::float AS cantidad,
      round(coalesce(a.stock_actual, 0) * coalesce(a.costo_unitario, 0) - coalesce(d.v, 0), 2)::float AS valor, 0::float AS costo
    FROM inventario.articulos a LEFT JOIN d ON d.articulo_id = a.id
    WHERE a.deleted_at IS NULL AND (coalesce(a.stock_actual, 0) <> 0 OR d.c IS NOT NULL)
    ORDER BY 7 DESC, a.nombre LIMIT 3000`, { corte });
  // Sin existencia al corte no hay valor (quedan centavos del costo promedio con 4 decimales)
  for (const f of filas) { if (Math.abs(f.cantidad) < 0.005) { f.cantidad = 0; f.valor = 0; } f.costo = f.cantidad > 0 ? Math.round((f.valor / f.cantidad) * 10000) / 10000 : 0; }
  const vivas = filas.filter((f) => f.cantidad !== 0);
  // Por almacén: la cantidad de cada lote al corte por el costo promedio del artículo al corte
  const almacenes = await sel<ConciliacionInv['almacenes'][number]>(`WITH d AS (
      SELECT m.articulo_id, m.almacen_id, sum(${SIGNO} * m.cantidad) AS c FROM inventario.movimientos m WHERE ${DESPUES} GROUP BY 1, 2),
    ex AS (SELECT l.articulo_id, l.almacen_id, sum(l.cantidad) AS c FROM inventario.lotes l GROUP BY 1, 2),
    q AS (SELECT coalesce(ex.articulo_id, d.articulo_id) AS articulo_id, coalesce(ex.almacen_id, d.almacen_id) AS almacen_id, coalesce(ex.c, 0) - coalesce(d.c, 0) AS c
      FROM ex FULL JOIN d ON d.articulo_id = ex.articulo_id AND d.almacen_id = ex.almacen_id)
    SELECT al.id::int AS id, al.nombre, count(*) FILTER (WHERE q.c > 0)::int AS articulos, round(sum(q.c * coalesce(:costos::jsonb ->> q.articulo_id::text, '0')::numeric), 2)::float AS valor
    FROM q JOIN inventario.almacenes al ON al.id = q.almacen_id GROUP BY al.id, al.nombre HAVING sum(abs(q.c)) > 0 ORDER BY 4 DESC`,
  { corte, costos: JSON.stringify(Object.fromEntries(vivas.map((f) => [f.id, f.costo]))) });
  const valor = Math.round(vivas.reduce((a, f) => a + f.valor, 0) * 100) / 100;
  const movs = (await uno<{ n: number }>(`SELECT count(*)::int AS n FROM inventario.movimientos m WHERE ${DESPUES}`, { corte }))?.n ?? 0;
  const base: ConciliacionInv = { corte, generado: new Date().toISOString(), valor_almacen: valor, saldo_contable: null, diferencia: null, cuentas: [], almacenes, filas: vivas,
    sin_costo: vivas.filter((f) => f.cantidad > 0 && !(f.costo > 0)).length, negativos: vivas.filter((f) => f.cantidad < -0.004).length, movs_despues: movs, permisos: { contabilidad: ctb } };
  if (!ctb) return base;
  // Cuentas que se pueden conciliar: las de activo con movimiento; elegidas las de la URL o, si no, las de «inventario»
  const pedidas = (g.get('cuentas') ?? '').split(',').map(Number).filter((x) => x > 0);
  const cuentas = await sel<ConciliacionInv['cuentas'][number]>(`SELECT c.id::int AS id, coalesce(c.codigo, '') AS codigo, c.nombre, ${SALDO_CTA(':corte::date')}::float AS saldo,
      CASE WHEN cardinality(:ids::bigint[]) > 0 THEN c.id = ANY(:ids::bigint[]) ELSE unaccent(lower(c.nombre)) LIKE '%inventario%' END AS elegida
    FROM contabilidad.cuentas c WHERE c.deleted_at IS NULL AND coalesce(c.tipo, 'activo') = 'activo' AND coalesce(c.permite_movimiento, true)
      AND (unaccent(lower(c.nombre)) ~ '(inventario|mercancia|insumo|suministro|material)' OR c.id = ANY(:ids::bigint[]))
    ORDER BY c.codigo, c.nombre`, { corte, ids: pedidas });
  for (const c of cuentas) c.saldo = Math.round(c.saldo * 100) / 100;
  const saldo = Math.round(cuentas.filter((c) => c.elegida).reduce((a, c) => a + c.saldo, 0) * 100) / 100;
  return { ...base, cuentas, saldo_contable: saldo, diferencia: Math.round((valor - saldo) * 100) / 100 };
}

/** CSV de la conciliación: se arma en la pantalla; aquí queda en la bitácora. */
export async function csvConciliacion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_ver_inventario'), 'Necesitas «Ver inventario» para este reporte.');
  await registrarLog(q.uid, 'exportar_csv', 'reportes', `Exportó a CSV la conciliación de inventario al ${String(i.corte ?? '').slice(0, 10)}`, p);
  return { ok: true as const };
}
