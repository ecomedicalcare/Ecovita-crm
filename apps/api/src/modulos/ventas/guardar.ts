import { calcularTotales, documentoFiscal, type LineaVenta } from '@ecovita/shared';
import { tasaDe } from '../tesoreria/tasas';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgNum } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { err, exigir, s, siguienteNumero, type Quien } from './comun';
import { vendedorYSucursal } from './vendedor';

/**
 * Guardar un borrador o una cotización (fin-4a). Las líneas y los totales se recalculan aquí con el mismo cálculo de la
 * pantalla (packages/shared/src/ventas.ts): lo que se guarda es lo que se ve. Una factura emitida ya no se edita (se anula
 * o se corrige con una nota de crédito en fin-5).
 */
const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
export function lineasDe(v: unknown): LineaVenta[] {
  const ls = (Array.isArray(v) ? v : []).slice(0, 100).map((x: Record<string, unknown>) => ({
    item_id: Number(x.item_id) || null, descripcion: s(x.descripcion).trim().slice(0, 300), cantidad: Math.round(num(x.cantidad) * 100) / 100,
    precio: Math.round(num(x.precio) * 100) / 100, descuento_pct: Math.min(100, Math.max(0, num(x.descuento_pct))), impuesto_id: Number(x.impuesto_id) || null,
    impuesto_tasa: Math.min(100, Math.max(0, num(x.impuesto_tasa))), medico_id: Number(x.medico_id) || null,
  }));
  if (!ls.length) throw err('Agrega al menos una línea a la factura.');
  for (const [i, l] of ls.entries()) {
    if (!l.descripcion) throw err(`La línea ${i + 1} no tiene descripción.`);
    if (!(l.cantidad > 0)) throw err(`La cantidad de la línea ${i + 1} debe ser mayor que cero.`);
    if (!(l.precio >= 0)) throw err(`El precio de la línea ${i + 1} no es válido.`);
  }
  return ls;
}

export async function guardarVenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const id = Number(i.id) || 0, tipo = s(i.tipo) === 'cotizacion' ? 'cotizacion' : 'factura';
  if (id) {
    const ya = await uno<{ estado: string }>(`SELECT estado FROM ventas.documentos WHERE id = :id AND deleted_at IS NULL`, { id });
    if (!ya) throw err('Ese documento ya no existe.', 404, 'no_encontrado');
    if (ya.estado !== 'borrador' && !(tipo === 'cotizacion' && ya.estado === 'emitida')) throw err('Una factura emitida no se edita: anúlala o haz una nota de crédito.');
  }
  const { lineas, totales } = calcularTotales(lineasDe(i.lineas));
  const cli = (i.cliente ?? {}) as Record<string, unknown>, ctipo = s(cli.tipo);
  const doc = documentoFiscal(s(cli.rnc));
  const v = {
    tipo, contacto: ctipo === 'contacto' ? Number(cli.id) || null : null, paciente: ctipo === 'paciente' ? Number(cli.id) || null : null,
    nombre: s(cli.nombre).trim().slice(0, 200) || 'Consumidor final', rnc: doc.ok ? doc.formato || null : s(cli.rnc).trim().slice(0, 20) || null,
    correo: s(cli.correo).trim().slice(0, 150) || null, tel: s(cli.telefono).trim().slice(0, 40) || null,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : null, vence: /^\d{4}-\d{2}-\d{2}$/.test(s(i.vence)) ? s(i.vence) : null,
    ncf: Number(i.ncf_tipo_id) || null, notas: s(i.notas).trim().slice(0, 1000), moneda: ['DOP', 'USD', 'EUR'].includes(s(i.moneda)) ? s(i.moneda) : 'DOP',
    ...totales, uid: q.uid, id, cita: Number(i.cita_id) || null,
    // ag-4 / D-A4: factura a una empresa y la cita a nombre del paciente atendido
    atendido: ctipo === 'contacto' ? Number(i.paciente_atendido_id) || null : null,
  };
  const tc = await tasaDe(v.moneda, v.fecha ?? new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10));
  if (!tc) throw err(`No hay tasa del ${v.moneda} registrada para esa fecha: regístrala en Tesorería › Tasas de cambio.`);
  const nuevo = await tx(async (t) => {
    let did = id;
    if (id) await ej(`UPDATE ventas.documentos SET contacto_id = :contacto, paciente_id = :paciente, cliente_nombre = :nombre, cliente_rnc = :rnc, cliente_correo = :correo,
        cliente_telefono = :tel, fecha = coalesce(:fecha::date, fecha), vence = :vence::date, ncf_tipo_id = :ncf, notas = :notas, moneda = :moneda, paciente_atendido_id = :atendido,
        subtotal = :subtotal, descuento = :descuento, impuestos = :impuestos, total = :total WHERE id = :id`, v, t);
    else {
      const numero = tipo === 'cotizacion' ? await siguienteNumero(t, 'cotizacion') : null;
      did = (await uno<{ id: number }>(`INSERT INTO ventas.documentos (tipo, estado, numero, contacto_id, paciente_id, cliente_nombre, cliente_rnc, cliente_correo, cliente_telefono, fecha, vence,
          ncf_tipo_id, notas, moneda, subtotal, descuento, impuestos, total, cita_id, origen, paciente_atendido_id, creado_por)
        VALUES (:tipo, :estado, :numero, :contacto, :paciente, :nombre, :rnc, :correo, :tel, coalesce(:fecha::date, (now() AT TIME ZONE 'America/Santo_Domingo')::date),
          coalesce(:vence::date, CASE WHEN :tipo = 'cotizacion' THEN coalesce(:fecha::date, (now() AT TIME ZONE 'America/Santo_Domingo')::date) + :validez::int END),
          :ncf, :notas, :moneda, :subtotal, :descuento, :impuestos, :total, :cita, CASE WHEN :cita::bigint IS NULL THEN 'manual' ELSE 'cita' END, :atendido, :uid) RETURNING id::int AS id`,
      { ...v, estado: tipo === 'cotizacion' ? 'emitida' : 'borrador', numero, validez: await cfgNum('cot_validez_dias', 15, 1, 120) }, t))!.id;
    }
    await ej(`UPDATE ventas.documentos SET tasa_cambio = :tc WHERE id = :d`, { tc: tc.venta, d: did }, t);
    // fac-1: vendedor y sucursal (al editar un borrador se conservan si no se eligieron otros)
    const ya = id ? await uno<{ v: number | null }>(`SELECT vendedor_id::int AS v FROM ventas.documentos WHERE id = :d`, { d: did }, t) : null;
    if (!id || !ya?.v || Number(i.vendedor_id) || Number(i.sucursal_id))
      await ej(`UPDATE ventas.documentos SET vendedor_id = :vendedor_id, vendedor_nombre = :vendedor_nombre, vendedor_tipo = :vendedor_tipo, sucursal_id = :sucursal_id,
        sucursal_nombre = :sucursal_nombre WHERE id = :d`, { ...(await vendedorYSucursal(t, q, i)), d: did }, t);
    await ej(`DELETE FROM ventas.lineas WHERE documento_id = :d`, { d: did }, t);
    for (const [k, l] of lineas.entries()) {
      await ej(`INSERT INTO ventas.lineas (documento_id, orden, item_id, descripcion, cantidad, precio, descuento_pct, impuesto_id, impuesto_tasa, subtotal, descuento, impuesto, total, medico_id)
        VALUES (:d, :o, :item, :desc, :cant, :precio, :dp, :imp, :tasa, :sub, :des, :iva, :tot, :med)`, { d: did, o: k, item: l.item_id, desc: l.descripcion, cant: l.cantidad, precio: l.precio,
        dp: l.descuento_pct, imp: l.impuesto_id, tasa: l.impuesto_tasa, sub: l.subtotal, des: l.descuento, iva: l.impuesto, tot: l.total, med: l.medico_id ?? null }, t);
    }
    return did;
  });
  await registrarLog(q.uid, id ? 'editar_venta' : 'crear_venta', 'ventas', `${id ? 'Editó' : 'Creó'} ${tipo === 'cotizacion' ? 'la cotización' : 'el borrador de factura'} de ${v.nombre} por ${v.total.toFixed(2)}`, p, { referencia: nuevo });
  return { id: nuevo, mensaje: tipo === 'cotizacion' ? 'Cotización guardada.' : 'Borrador guardado.' };
}
