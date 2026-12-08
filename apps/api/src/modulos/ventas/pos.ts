import { METODOS_COBRO, calcularTotales, redondear2 } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { sesionAbierta } from './caja';
import { imagenPara } from '../items/comun';
import { cobrarVenta } from './cobros';
import { emitirVenta } from './emitir';
import { guardarVenta, lineasDe } from './guardar';
import { err, exigir, s, type Quien } from './comun';

/**
 * POS (pos-1, docs/plan-pos.md): el catálogo completo para las tarjetas (con su familia y su foto) y «vender» en un solo
 * paso: guarda la factura, la emite con su NCF y registra los pagos (efectivo, tarjeta, transferencia…) en el turno de
 * caja de quien cobra. Es la misma factura de Ventas: mismo cálculo, mismos permisos, mismo asiento.
 */
export async function catalogoPos(q: Quien) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const filas = await sel<Record<string, unknown>>(`SELECT i.id::int AS id, coalesce(i.codigo, '') AS codigo, i.nombre, coalesce(i.precio, 0)::float AS precio,
      coalesce(i.itbis_pct, 0)::float AS itbis, coalesce(i.tipo_item, 'servicio') AS tipo, i.categoria_id::int AS categoria_id, i.imagen_path
    FROM finanzas.items i WHERE i.deleted_at IS NULL AND coalesce(i.activo, true) AND coalesce(i.estatus, 'activo') <> 'inactivo' AND coalesce(i.precio, 0) >= 0
    ORDER BY i.nombre LIMIT 600`);
  const items = await Promise.all(filas.map(async (r) => ({ id: Number(r.id), codigo: s(r.codigo), nombre: s(r.nombre), precio: Number(r.precio), itbis: Number(r.itbis),
    tipo: s(r.tipo), categoria_id: r.categoria_id == null ? null : Number(r.categoria_id), imagen: await imagenPara(r.imagen_path) })));
  const usadas = new Set(items.map((i) => i.categoria_id).filter((x): x is number => x != null));
  const categorias = (await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, coalesce(nombre, '') AS nombre FROM finanzas.item_categorias
    WHERE deleted_at IS NULL AND coalesce(activo, true) ORDER BY orden NULLS LAST, nombre`)).filter((c) => usadas.has(c.id));
  // flu-1 (D3): el POS elige el médico de la cita
  const medicos = await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, btrim(coalesce(nombre, '') || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.medicos
    WHERE deleted_at IS NULL AND coalesce(activo, true) ORDER BY nombre, apellido`);
  return { items, categorias, medicos };
}

interface Pago { metodo: string; monto: number; referencia: string }
const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)

/** Pagos del POS: suman el total exacto (el cambio del efectivo se calcula en la pantalla y no se registra como cobro). */
export function pagosDe(v: unknown): Pago[] {
  const ps = (Array.isArray(v) ? v : []).slice(0, 6).map((x: Record<string, unknown>) => ({ metodo: s(x.metodo), monto: r2(Number(x.monto) || 0), referencia: s(x.referencia).slice(0, 80) }))
    .filter((p) => p.monto > 0);
  for (const p of ps) if (!METODOS_COBRO.some(([k]) => k === p.metodo)) throw err('Elige el método de pago.');
  return ps;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * El borrador de una venta con UUID: si un intento anterior lo dejó (la emisión falló), se reutiliza; si no, se crea y se
 * marca. Dos peticiones a la vez: el índice único deja pasar una sola; la otra borra el suyo y avisa con `repetida`.
 */
export async function borradorDe(uuid: string, crear: () => Promise<{ id: number }>, equipo?: number): Promise<{ id: number } | { repetida: true }> {
  const ya = await uno<{ id: number }>(`SELECT id::int AS id FROM ventas.documentos WHERE uuid_origen = :u AND estado = 'borrador' AND deleted_at IS NULL`, { u: uuid });
  if (ya) return ya;
  // H13: un documento borrado no se queda con el UUID (si no, el reintento quedaría bloqueado para siempre)
  await ej(`UPDATE ventas.documentos SET uuid_origen = NULL WHERE uuid_origen = :u AND deleted_at IS NOT NULL`, { u: uuid });
  const g = await crear();
  const ok = await ej(`UPDATE ventas.documentos SET uuid_origen = :u, pos_equipo_id = coalesce(:e, pos_equipo_id) WHERE id = :id`, { u: uuid, e: equipo ?? null, id: g.id }).then(() => true, () => false);
  if (ok) return g;
  await ej(`UPDATE ventas.documentos SET deleted_at = now() WHERE id = :id AND estado = 'borrador'`, { id: g.id });
  return { repetida: true };
}

async function yaVendida(uuid: string) {
  const d = await uno<{ id: number; numero: string; ncf: string; estado: string }>(`SELECT id::int AS id, coalesce(numero, '') AS numero, coalesce(ncf, '') AS ncf, estado
    FROM ventas.documentos WHERE uuid_origen = :u AND deleted_at IS NULL`, { u: uuid });
  if (!d || d.estado === 'borrador') return null;
  const recibos = (await sel<{ n: string }>(`SELECT numero AS n FROM ventas.cobros WHERE documento_id = :id AND anulado_en IS NULL ORDER BY id`, { id: d.id })).map((x) => x.n);
  const debe = d.estado === 'pagada' || d.estado === 'anulada' ? '' : `La factura ${d.numero} quedó con saldo pendiente: cóbralo desde Ventas.`; // H10
  return { id: d.id, numero: d.numero, ncf: d.ncf, mensaje: `Esta venta ya estaba registrada (factura ${d.numero}).`, recibos, aviso: debe };
}

export async function venderPos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const credito = s(i.condicion) === 'credito', pagos = credito ? [] : pagosDe(i.pagos);
  if (!credito && !pagos.length) throw err('Indica cómo paga el cliente.');
  // Antes de emitir: si la caja es obligatoria y no hay turno, no se deja una factura emitida sin cobrar
  if (!credito && !(await sesionAbierta(q.uid)) && (await cfgBool('caja_obligatoria', true))) throw err('Abre tu turno de caja antes de cobrar.', 409, 'sin_caja');
  // pos-3 / plan de flujos P4: cada venta lleva su UUID; si ya llegó (doble toque, reintento por red), se devuelve la misma
  // H14: el UUID es obligatorio (sin él un doble envío crearía dos facturas)
  if (!UUID.test(s(i.uuid))) throw err('La venta no trae su identificador: recarga el punto de venta.');
  const uuid = s(i.uuid).toLowerCase();
  { const ya = await yaVendida(uuid); if (ya) return ya; }
  // H10: de contado, los pagos tienen que sumar el total exacto (si no, la factura quedaría con saldo sin que nadie lo note)
  if (!credito) {
    const total = calcularTotales(lineasDe(i.lineas)).totales.total, suma = r2(pagos.reduce((a, x) => a + x.monto, 0));
    if (suma !== total) throw err(`Los pagos suman ${suma.toFixed(2)} y el total es ${total.toFixed(2)}.`);
  }
  const nuevo = () => guardarVenta(q, { tipo: 'factura', cliente: i.cliente, fecha: i.fecha, vence: '', ncf_tipo_id: i.ncf_tipo_id || null, moneda: 'DOP', notas: s(i.notas), lineas: i.lineas, vendedor_id: i.vendedor_id, sucursal_id: i.sucursal_id }, p);
  const g = await borradorDe(uuid, nuevo);
  if ('repetida' in g) { const ya = await yaVendida(uuid); if (ya) return ya; throw err('Esta venta se está registrando: espera un momento.', 409, 'en_curso'); }
  // ag-4: la cita (creada o la elegida de hoy, con su médico) nace dentro de la emisión, aunque después falle el cobro (H5)
  const e = await emitirVenta(q, g.id, p, undefined, { pos: true, medico: Number(i.medico_id) || null, elegida: Number(i.cita_id) || 0, sinLimite: !credito });
  const recibos: string[] = [];
  try {
    for (const pg of pagos) recibos.push((await cobrarVenta(q, { id: g.id, monto: pg.monto, metodo: pg.metodo, referencia: pg.referencia }, p)).recibo);
  } catch (x) {
    // La factura ya quedó emitida: se avisa para cobrarla desde Ventas (no se anula sola).
    const m = x instanceof Error ? x.message : String(x);
    return { id: g.id, numero: e.numero, ncf: e.ncf, mensaje: e.mensaje, recibos, aviso: `La factura quedó emitida, pero el cobro no se registró: ${m}`, cita: e.cita };
  }
  return { id: g.id, numero: e.numero, ncf: e.ncf, mensaje: e.mensaje, recibos, aviso: '', cita: e.cita };
}
