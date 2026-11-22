import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { err, exigir, fecha, log, n, s, texto, type Quien } from './comun';
import { lineasOC } from './ordenes';
import { registrarEn, siguienteNumero, type Autor } from './registrar';

/**
 * Escrituras de las órdenes de compra (inventario-3 · M2): crear y editar el borrador, enviarla, cancelarla y recibirla.
 * Recibir crea una entrada de inventario (ENT-, motivo «compra») ligada a la orden, al almacén y al proveedor, con lote,
 * vencimiento y costo por línea; lo recibido se acumula y la orden pasa a «Recibida en parte» o «Recibida».
 */
type I = Record<string, unknown>;
const ESTADO = (c: import('@/lib/pg').Cliente, id: number) => uno<{ numero: string; estado: string; proveedor_id: number; almacen_id: number | null; pnom: string }>(
  'SELECT o.numero, o.estado, o.proveedor_id::int, o.almacen_id::int, p.nombre AS pnom FROM compras.ordenes o JOIN finanzas.contactos p ON p.id = o.proveedor_id WHERE o.id = :id AND o.deleted_at IS NULL FOR UPDATE OF o', { id }, c);

export async function guardarOrden(q: Quien, i: I, p: Peticion, autor: Autor) {
  exigir(q, 'puede_editar_inventario');
  const id = Number(i.id) || 0, prov = Number(i.proveedor_id) || 0, alm = Number(i.almacen_id) || null;
  if (!prov) throw err('Elige el proveedor.');
  const lineas = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 200).map((x) => x as I)
    .map((l) => ({ articulo_id: Number(l.articulo_id) || 0, cantidad: Math.round(n(l.cantidad) * 100) / 100, costo: Math.max(0, n(l.costo_unitario)) }))
    .filter((l) => l.articulo_id > 0);
  if (!lineas.length) throw err('Agrega al menos un artículo a la orden.');
  if (lineas.some((l) => !(l.cantidad > 0))) throw err('Cada línea necesita una cantidad mayor que cero.');
  if (new Set(lineas.map((l) => l.articulo_id)).size !== lineas.length) throw err('Hay un artículo repetido: júntalo en una sola línea.');
  const r = await tx(async (c) => {
    if (!(await uno("SELECT 1 FROM finanzas.contactos WHERE id = :id AND deleted_at IS NULL AND tipo IN ('proveedor', 'ambos')", { id: prov }, c))) throw err('Ese proveedor ya no existe.');
    let oid = id, numero = '';
    if (id) {
      const o = await ESTADO(c, id);
      if (!o) throw err('Orden no encontrada.', 404, 'no_encontrado');
      if (o.estado !== 'borrador') throw err('Solo se edita una orden en borrador. Cancélala y haz otra si hace falta.');
      numero = o.numero;
      await ej('UPDATE compras.ordenes SET proveedor_id = :prov, almacen_id = :alm, fecha_esperada = :fe::date, notas = :notas WHERE id = :id',
        { prov, alm, fe: fecha(i.fecha_esperada), notas: texto(i.notas, 1000), id }, c);
      await ej('DELETE FROM compras.orden_lineas WHERE orden_id = :id', { id }, c);
    } else {
      numero = await siguienteNumero(c, 'OC');
      oid = (await uno<{ id: number }>(`INSERT INTO compras.ordenes (numero, proveedor_id, almacen_id, fecha_esperada, notas, creado_por, creado_por_nombre)
        VALUES (:numero, :prov, :alm, :fe::date, :notas, :uid, :unm) RETURNING id::int`, { numero, prov, alm, fe: fecha(i.fecha_esperada), notas: texto(i.notas, 1000), uid: autor.uid, unm: autor.nombre }, c))!.id;
    }
    for (const [k, l] of lineas.entries()) {
      if (!(await uno('SELECT 1 FROM inventario.articulos WHERE id = :id AND deleted_at IS NULL', { id: l.articulo_id }, c))) throw err(`Línea ${k + 1}: el artículo ya no existe.`);
      await ej('INSERT INTO compras.orden_lineas (orden_id, articulo_id, cantidad, costo_unitario, orden) VALUES (:o, :a, :c, round(:cu, 4), :k)', { o: oid, a: l.articulo_id, c: l.cantidad, cu: l.costo, k }, c);
    }
    await ej('UPDATE compras.ordenes SET total = (SELECT round(coalesce(sum(cantidad * costo_unitario), 0), 2) FROM compras.orden_lineas WHERE orden_id = :id) WHERE id = :id', { id: oid }, c);
    // Los artículos sin proveedor quedan con el de la orden (la próxima reposición ya lo trae)
    await ej('UPDATE inventario.articulos a SET proveedor_id = :prov, proveedor = (SELECT nombre FROM finanzas.contactos WHERE id = :prov) WHERE a.proveedor_id IS NULL AND a.id IN (SELECT articulo_id FROM compras.orden_lineas WHERE orden_id = :o)', { prov, o: oid }, c);
    return { id: oid, numero };
  });
  await log(q, id ? 'editar_orden_compra' : 'crear_orden_compra', `Orden de compra ${r.numero} ${id ? 'actualizada' : 'creada'} (${lineas.length} línea(s))`, p, r.id);
  return { ok: true, ...r, msg: id ? `Orden ${r.numero} actualizada.` : `Orden ${r.numero} creada en borrador.` };
}

/** enviar (borrador → enviada) · cancelar (borrador/enviada/parcial → cancelada, con motivo) · reabrir (cancelada sin recibir → borrador). */
export async function estadoOrden(q: Quien, i: I, p: Peticion) {
  exigir(q, 'puede_editar_inventario');
  const id = Number(i.id) || 0, accion = s(i.accion), motivo = texto(i.motivo, 300);
  const r = await tx(async (c) => {
    const o = await ESTADO(c, id);
    if (!o) throw err('Orden no encontrada.', 404, 'no_encontrado');
    if (accion === 'enviar') {
      if (o.estado !== 'borrador') throw err('Solo se envía una orden en borrador.');
      await ej("UPDATE compras.ordenes SET estado = 'enviada', enviada_en = now() WHERE id = :id", { id }, c);
    } else if (accion === 'cancelar') {
      if (!['borrador', 'enviada', 'parcial'].includes(o.estado)) throw err('Esa orden ya está cerrada.');
      if (!motivo) throw err('Escribe el motivo de la cancelación.');
      await ej("UPDATE compras.ordenes SET estado = 'cancelada', cerrada_en = now(), motivo_cancelacion = :m WHERE id = :id", { id, m: motivo }, c);
    } else if (accion === 'reabrir') {
      if (o.estado !== 'cancelada') throw err('Solo se reabre una orden cancelada.');
      if (await uno('SELECT 1 FROM compras.orden_lineas WHERE orden_id = :id AND recibida > 0', { id }, c)) throw err('Esa orden ya tuvo recepciones: haz una orden nueva por lo que falta.');
      await ej("UPDATE compras.ordenes SET estado = 'borrador', cerrada_en = NULL, motivo_cancelacion = NULL, enviada_en = NULL WHERE id = :id", { id }, c);
    } else throw err('Acción no reconocida.');
    return o.numero;
  });
  const t = { enviar: 'enviada al proveedor', cancelar: `cancelada: ${motivo}`, reabrir: 'reabierta en borrador' }[accion as 'enviar'];
  await log(q, `${accion}_orden_compra`, `Orden de compra ${r} ${t}`, p, id);
  return { ok: true, msg: `Orden ${r} ${t.split(':')[0]}.` };
}

/** Recibir (todo o una parte): crea la entrada ENT- ligada a la orden; lo recibido no puede pasar de lo pedido. */
export async function recibirOrden(q: Quien, i: I, p: Peticion, autor: Autor) {
  exigir(q, 'puede_mover_inventario');
  const id = Number(i.id) || 0;
  const pedidas = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 200).map((x) => x as I)
    .map((l) => ({ linea_id: Number(l.linea_id) || 0, cantidad: Math.round(n(l.cantidad) * 100) / 100, costo: l.costo_unitario === '' || l.costo_unitario == null ? null : Math.max(0, n(l.costo_unitario)),
      lote: texto(l.lote, 60), vencimiento: s(l.vencimiento) })).filter((l) => l.linea_id > 0 && l.cantidad > 0);
  if (!pedidas.length) throw err('Indica cuánto llegó de al menos un artículo.');
  const r = await tx(async (c) => {
    const o = await ESTADO(c, id);
    if (!o) throw err('Orden no encontrada.', 404, 'no_encontrado');
    if (!['enviada', 'parcial'].includes(o.estado)) throw err(o.estado === 'borrador' ? 'Primero marca la orden como enviada.' : 'Esa orden ya está cerrada.');
    const ls = await lineasOC(id, c), porId = new Map(ls.map((l) => [l.id, l]));
    const lineas = pedidas.map((x) => {
      const l = porId.get(x.linea_id);
      if (!l) throw err('Una línea no pertenece a esta orden.');
      if (x.cantidad > l.pendiente + 0.004) throw err(`«${l.nombre}»: llegaron ${x.cantidad} y solo faltaban ${l.pendiente}.`);
      return { l, x };
    });
    const doc = await registrarEn(c, { tipo: 'entrada', subtipo: 'compra', prefijo: 'ENT', referencia: o.numero, proveedor: o.pnom, almacen_id: Number(i.almacen_id) || o.almacen_id || undefined,
      notas: texto(i.notas, 1000), firma_responsable: s(i.firma_responsable) || null, firma_receptor: s(i.firma_receptor) || null },
    lineas.map(({ l, x }) => ({ articulo_id: l.articulo_id, cantidad: x.cantidad, costo_unitario: x.costo ?? l.costo_unitario, lote: x.lote, vencimiento: x.vencimiento })), autor);
    await ej('UPDATE inventario.documentos SET orden_id = :o, proveedor_id = :pv WHERE numero = :n', { o: id, pv: o.proveedor_id, n: doc.numero }, c);
    for (const { l, x } of lineas) await ej('UPDATE compras.orden_lineas SET recibida = recibida + :c WHERE id = :id', { c: x.cantidad, id: l.id }, c);
    const falta = await uno('SELECT 1 FROM compras.orden_lineas WHERE orden_id = :id AND recibida < cantidad', { id }, c);
    await ej(`UPDATE compras.ordenes SET estado = :e, cerrada_en = CASE WHEN :e = 'recibida' THEN now() ELSE NULL END WHERE id = :id`, { e: falta ? 'parcial' : 'recibida', id }, c);
    return { numero: o.numero, doc, completa: !falta };
  });
  await log(q, 'recibir_orden_compra', `Orden de compra ${r.numero}: recibido en ${r.doc.numero} (${r.doc.lineas} línea(s))${r.completa ? ' · completa' : ' · en parte'}`, p, id);
  return { ok: true, numero: r.doc.numero, completa: r.completa, cambios: r.doc.cambios,
    msg: `Recibido en ${r.doc.numero}. ${r.completa ? 'La orden quedó completa.' : 'Queda pendiente el resto.'}` };
}
