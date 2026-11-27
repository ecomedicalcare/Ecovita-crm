import { tieneAlgunPermiso, type CxP } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import { exigir, r2, type Quien } from './comun';

/**
 * Cuentas por pagar (reporte_cxp del CRM) y por cobrar (fin-7c2), con la misma antigüedad desde el vencimiento (o la
 * fecha): por vencer, 0–30, 31–60, 61–90 y más de 90, en total y por contacto (enlazado a su estado de cuenta).
 * Por pagar = gastos pendientes + saldo de facturas de compra; por cobrar = saldo de facturas de venta emitidas.
 */
type Fila = { nombre: string; contacto_id: number | null; total: number; dias: number };
const corteDe = (c: string | null) => (/^\d{4}-\d{2}-\d{2}$/.test(c ?? '') ? c! : new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10));
/** El contacto de un gasto (que guarda el proveedor escrito): por RNC o por nombre. */
export const CONTACTO_GASTO = (g: string) => `(SELECT c.id::int FROM finanzas.contactos c WHERE c.deleted_at IS NULL AND ((nullif(${g}.rnc, '') IS NOT NULL AND regexp_replace(coalesce(c.rnc, ''), '\\D', '', 'g') = ${g}.rnc)
  OR lower(sistema.sin_tildes(btrim(c.nombre))) = lower(sistema.sin_tildes(btrim(coalesce(${g}.proveedor, ''))))) ORDER BY c.id LIMIT 1)`;

function agrupar(corte: string, f: Fila[]): CxP {
  const tramos: CxP['tramos'] = { por_vencer: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0 }, por = new Map<string, CxP['proveedores'][number]>();
  for (const x of f) {
    const k = x.dias < 0 ? 'por_vencer' : x.dias <= 30 ? 'd0_30' : x.dias <= 60 ? 'd31_60' : x.dias <= 90 ? 'd61_90' : 'd90', clave = x.contacto_id ? `c${x.contacto_id}` : `n${x.nombre.toLowerCase()}`;
    tramos[k] = r2(tramos[k] + x.total);
    const pr = por.get(clave) ?? { proveedor: x.nombre, contacto_id: x.contacto_id, n: 0, total: 0, por_vencer: 0, d0_30: 0, d31_60: 0, d61_90: 0, d90: 0 };
    pr.n++; pr.total = r2(pr.total + x.total); pr[k] = r2(pr[k] + x.total); por.set(clave, pr);
  }
  return { corte, total: r2(Object.values(tramos).reduce((a, b) => a + b, 0)), tramos, proveedores: [...por.values()].sort((a, b) => b.total - a.total) };
}

export async function cuentasPorPagar(q: Quien, corte0: string | null): Promise<CxP> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const corte = corteDe(corte0);
  return agrupar(corte, await sel<Fila>(`SELECT coalesce(nullif(btrim(g.proveedor), ''), '(Sin proveedor)') AS nombre, ${CONTACTO_GASTO('g')} AS contacto_id, g.total::float AS total,
      (:corte::date - coalesce(g.fecha_vencimiento, g.fecha))::int AS dias FROM contabilidad.gastos g
    WHERE g.deleted_at IS NULL AND coalesce(g.estatus, 'activo') = 'activo' AND g.estado = 'pendiente' AND g.fecha <= :corte::date
    UNION ALL SELECT f.proveedor, f.proveedor_id::int, (f.a_pagar - f.pagado)::float, (:corte::date - coalesce(f.vence, f.fecha))::int FROM compras.facturas f
    WHERE f.deleted_at IS NULL AND f.estado IN ('pendiente', 'parcial') AND f.fecha <= :corte::date LIMIT 5000`, { corte }));
}

export async function cuentasPorCobrar(q: Quien, corte0: string | null): Promise<CxP> {
  if (!tieneAlgunPermiso(q.claims.permisos, q.claims.rol, ['puede_ver_contabilidad', 'puede_ver_facturas'])) throw new HttpError(403, 'No tienes permiso.', 'sin_permiso');
  const corte = corteDe(corte0);
  return agrupar(corte, await sel<Fila>(`SELECT d.cliente_nombre AS nombre, d.contacto_id::int AS contacto_id, (d.total - d.acreditado - d.pagado)::float AS total,
      (:corte::date - coalesce(d.vence, d.fecha))::int AS dias FROM ventas.documentos d
    WHERE d.deleted_at IS NULL AND d.tipo = 'factura' AND d.estado IN ('emitida', 'parcial', 'vencida') AND d.total - d.acreditado - d.pagado > 0.004 AND d.fecha <= :corte::date LIMIT 5000`, { corte }));
}
