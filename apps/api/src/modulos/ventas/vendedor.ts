import type { OpcionesVenta } from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import { err, type Quien } from './comun';

/**
 * fac-1 (decisión de Carlos: «el usuario que emite, editable»): el vendedor de la factura es quien la hace, salvo que elija
 * otro; la sucursal, la del vendedor o la principal. Si quien factura todavía no es vendedor, se registra solo (tipo
 * «Cajero», sucursal principal) para que cada factura tenga su vendedor sin pasos de más.
 */
type T = Cliente | undefined;
const PRINCIPAL = `SELECT id::int AS id, nombre FROM finanzas.sucursales WHERE principal AND deleted_at IS NULL LIMIT 1`;

async function vendedorDeUsuario(uid: number, t?: T) {
  const v = await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.vendedores WHERE usuario_id = :u AND deleted_at IS NULL`, { u: uid }, t);
  if (v) return v.id;
  return (await uno<{ id: number }>(`INSERT INTO finanzas.vendedores (usuario_id, nombre, tipo_id, sucursal_id, creado_por)
    SELECT u.id, coalesce(nullif(btrim(u.nombre), ''), u.usuario),
      (SELECT id FROM finanzas.tipos_vendedor WHERE lower(nombre) = 'cajero' AND deleted_at IS NULL LIMIT 1), (SELECT id FROM finanzas.sucursales WHERE principal AND deleted_at IS NULL LIMIT 1), u.id
    FROM seguridad.usuarios u WHERE u.id = :u
    ON CONFLICT DO NOTHING RETURNING id::int AS id`, { u: uid }, t))?.id
    ?? (await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.vendedores WHERE usuario_id = :u AND deleted_at IS NULL`, { u: uid }, t))?.id ?? 0;
}

/** Vendedor y sucursal de una factura, con el nombre y el tipo del momento (para el impreso). */
export async function vendedorYSucursal(t: T, q: Quien, i: Record<string, unknown>) {
  // Si Configuraciones no deja elegir otro vendedor, la factura es siempre de quien la emite
  const mio = await vendedorDeUsuario(q.uid, t), pedido = (await cfgBool('fac_vendedor_cambiar', true)) ? Number(i.vendedor_id) || 0 : 0, vid = pedido || mio;
  const v = vid ? await uno<{ id: number; nombre: string; tipo: string | null; suc: number | null; activo: boolean }>(`SELECT v.id::int AS id, v.nombre, t.nombre AS tipo,
      v.sucursal_id::int AS suc, v.activo FROM finanzas.vendedores v LEFT JOIN finanzas.tipos_vendedor t ON t.id = v.tipo_id WHERE v.id = :id AND v.deleted_at IS NULL`, { id: vid }, t) : null;
  if (pedido && (!v || !v.activo)) throw err('Ese vendedor ya no está activo: elige otro.');
  const sp = Number(i.sucursal_id) || 0;
  const s = (sp ? await uno<{ id: number; nombre: string; activo: boolean }>(`SELECT id::int AS id, nombre, activo FROM finanzas.sucursales WHERE id = :id AND deleted_at IS NULL`, { id: sp }, t) : null)
    ?? (v?.suc ? await uno<{ id: number; nombre: string; activo: boolean }>(`SELECT id::int AS id, nombre, activo FROM finanzas.sucursales WHERE id = :id AND deleted_at IS NULL AND activo`, { id: v.suc }, t) : null)
    ?? (await uno<{ id: number; nombre: string }>(PRINCIPAL, {}, t));
  if (sp && (!s || ('activo' in s && !s.activo))) throw err('Esa sucursal ya no está activa: elige otra.');
  return { vendedor_id: v?.id ?? null, vendedor_nombre: v?.nombre ?? null, vendedor_tipo: v?.tipo ?? null, sucursal_id: s?.id ?? null, sucursal_nombre: s?.nombre ?? null };
}

/** GET /api/ventas/opciones_venta: listas para los selectores de Ventas, POS y Agenda, con lo que toca por defecto. */
export async function opcionesVenta(q: Quien): Promise<OpcionesVenta> {
  const [sucursales, vendedores, mio] = await Promise.all([
    sel<OpcionesVenta['sucursales'][number]>(`SELECT id::int AS id, nombre, principal FROM finanzas.sucursales WHERE deleted_at IS NULL AND activo ORDER BY principal DESC, orden, nombre`),
    sel<OpcionesVenta['vendedores'][number]>(`SELECT v.id::int AS id, v.nombre, coalesce(t.nombre, '') AS tipo, v.sucursal_id::int AS sucursal_id
      FROM finanzas.vendedores v LEFT JOIN finanzas.tipos_vendedor t ON t.id = v.tipo_id WHERE v.deleted_at IS NULL AND v.activo ORDER BY v.nombre`),
    uno<{ id: number; suc: number | null }>(`SELECT id::int AS id, sucursal_id::int AS suc FROM finanzas.vendedores WHERE usuario_id = :u AND deleted_at IS NULL AND activo`, { u: q.uid }),
  ]);
  const principal = sucursales.find((s) => s.principal)?.id ?? sucursales[0]?.id ?? null;
  const cambiar = await cfgBool('fac_vendedor_cambiar', true);
  return { sucursales, vendedores: cambiar ? vendedores : vendedores.filter((v) => v.id === mio?.id), vendedor_id: mio?.id ?? null, sucursal_id: (mio?.suc && sucursales.some((s) => s.id === mio.suc) ? mio.suc : null) ?? principal };
}
