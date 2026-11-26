import { METODOS_COBRO, calcularTotales, type LineaVenta } from '@ecovita/shared';
import { ej, sel } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { imagenPara } from '../items/comun';
import { sesionAbierta } from './caja';
import { cobrarVenta } from './cobros';
import { err, exigir, s, type Quien } from './comun';
import { emitirVenta } from './emitir';
import { guardarVenta } from './guardar';

/**
 * POS táctil en línea (pos-1, docs/plan-pos.md). No inventa otra factura: el catálogo sale de Ítems y «vender» hace en el
 * servidor lo mismo que Ventas, en orden: guardar el borrador → emitir (número, NCF y e-CF) → registrar los cobros del turno.
 * Antes de tocar nada revisa los pagos y la caja, para que una venta de contado no quede emitida sin poder cobrarse.
 * Permisos del CRM: ver con «Ver facturas», vender con «Facturar» (los mismos de Ventas).
 */
export interface ItemPos { id: number; codigo: string; nombre: string; precio: number; itbis: number; tipo: string; categoria_id: number | null; imagen: string | null }
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function catalogoPos(q: Quien) {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para facturar.');
  const filas = await sel<Omit<ItemPos, 'imagen'> & { imagen_path: string | null }>(`SELECT i.id::int AS id, coalesce(i.codigo, '') AS codigo, i.nombre, coalesce(i.precio, 0)::float AS precio,
      coalesce(i.itbis_pct, 0)::float AS itbis, coalesce(i.tipo_item, 'servicio') AS tipo, i.categoria_id::int AS categoria_id, i.imagen_path
    FROM finanzas.items i WHERE i.deleted_at IS NULL AND coalesce(i.activo, true) AND coalesce(i.estatus, 'activo') <> 'inactivo' AND coalesce(i.nombre, '') <> ''
    ORDER BY i.nombre LIMIT 600`);
  const items: ItemPos[] = await Promise.all(filas.map(async ({ imagen_path, ...x }) => ({ ...x, imagen: await imagenPara(imagen_path) })));
  const usadas = new Set(items.map((x) => x.categoria_id));
  const categorias = (await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, nombre FROM finanzas.item_categorias WHERE deleted_at IS NULL AND coalesce(activo, true)
    ORDER BY coalesce(orden, 999), nombre`)).filter((c) => usadas.has(c.id));
  return { items, categorias };
}

interface Pago { metodo: string; monto: number; referencia: string }

export async function venderPos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const lineas = (Array.isArray(i.lineas) ? i.lineas : []) as LineaVenta[];
  if (!lineas.length) throw err('Agrega al menos un servicio a la venta.');
  const { totales } = calcularTotales(lineas), credito = i.credito === true;
  if (!(totales.total > 0)) throw err('La venta está en cero.');
  // Pagos: el efectivo puede pasar del total (se devuelve el cambio); lo demás no
  const pagos: Pago[] = (Array.isArray(i.pagos) ? i.pagos : []).map((x: Record<string, unknown>) => ({ metodo: s(x.metodo), monto: r2(Number(x.monto) || 0), referencia: s(x.referencia).slice(0, 80) }))
    .filter((x: Pago) => x.monto > 0);
  if (pagos.some((x) => !METODOS_COBRO.some(([k]) => k === x.metodo))) throw err('Elige el método de pago.');
  let cambio = 0;
  if (!credito) {
    const otros = r2(pagos.filter((x) => x.metodo !== 'efectivo').reduce((a, x) => a + x.monto, 0)), efectivo = r2(pagos.filter((x) => x.metodo === 'efectivo').reduce((a, x) => a + x.monto, 0));
    if (otros > totales.total) throw err('Los pagos con tarjeta o transferencia pasan del total.');
    if (r2(otros + efectivo) < totales.total) throw err(`Faltan ${(totales.total - otros - efectivo).toFixed(2)} para completar el pago.`);
    cambio = r2(otros + efectivo - totales.total);
    // El efectivo que se registra es lo que queda después de los otros métodos (el resto es el cambio)
    let resta = r2(totales.total - otros);
    for (const x of pagos) if (x.metodo === 'efectivo') { x.monto = r2(Math.min(x.monto, resta)); resta = r2(resta - x.monto); }
    if (!(await sesionAbierta(q.uid)) && (await cfgBool('caja_obligatoria', false))) throw err('Abre tu turno de caja antes de cobrar.', 409, 'sin_caja');
  }
  const cliente = (i.cliente ?? { tipo: 'final', nombre: 'Consumidor final' }) as Record<string, unknown>;
  const { id } = await guardarVenta(q, { tipo: 'factura', cliente, ncf_tipo_id: Number(i.ncf_tipo_id) || null, moneda: 'DOP', notas: s(i.notas).slice(0, 1000), lineas }, p);
  let e: { numero: string; ncf: string };
  try { e = await emitirVenta(q, id, p); } catch (x) {
    // Sin emitir no queda un borrador huérfano del POS: se borra y se avisa el motivo
    await ej(`UPDATE ventas.documentos SET deleted_at = now() WHERE id = :id AND estado = 'borrador'`, { id });
    throw x;
  }
  const recibos: string[] = [];
  let aviso = '';
  if (!credito) for (const x of pagos.filter((y) => y.monto > 0)) {
    try { recibos.push((await cobrarVenta(q, { id, monto: x.monto, metodo: x.metodo, referencia: x.referencia }, p)).recibo); }
    catch (y) { aviso = `La factura quedó emitida, pero no se registró un cobro: ${(y as Error).message} Cóbralo desde Ventas.`; break; }
  }
  return { id, numero: e.numero, ncf: e.ncf, total: totales.total, cambio, recibos, aviso, mensaje: `Venta ${e.numero} emitida con el NCF ${e.ncf}.` };
}
