import { avisarNotaCredito, despacharLuego } from '../avisos/eventos';
import { anularUnidades, anularOrdenes, textoOrdenes } from '../clinico/anular';
import { calcularTotales, METODOS_COBRO, redondear2 } from '@ecovita/shared';
import { cfgBool, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { ej, sel, tx, uno } from '@/lib/pg';
import { tomarNcf } from '../fiscal/ncf';
import { enviarPronto, prepararEcf } from '../fiscal/ecf/envio';
import { registrarLog } from '../perfil/registro';
import { sesionAbierta } from './caja';
import { recalcular } from './cobros';
import { err, exigir, s, siguienteNumero, type Quien } from './comun';
import { asentarNota } from './contabNota';
import { devolverInsumosNota } from './notaInventario';
import { reabrirCitaDeNota } from './notaCita';
import { autorInv, devolverCita } from '../inventario/consumo';

import { efectivoACaja } from './cajaFisica';
/**
 * Nota de crédito (flu-2 / H3, decisiones de Carlos 27-nov): parcial o total, por líneas (cantidades o un monto) de la factura (la suma de
 * las notas nunca pasa de lo facturado). En UNA transacción: toma su NCF (B04, o E34 si la facturación electrónica está activa
 * o la factura es e-CF), rebaja el saldo de la factura y lo que sobra se le devuelve al cliente (cobro negativo en el turno
 * abierto), asienta el contrario de la factura y, si es E34, arma y firma el e-CF con la referencia al NCF modificado. Después,
 * los insumos de las líneas marcadas «Devolver al inventario» vuelven. La nota no se anula: un error se corrige con otra factura.
 */
type Lin = { id: number; item_id: number | null; descripcion: string; cantidad: number; precio: number; descuento_pct: number; impuesto_id: number | null; impuesto_tasa: number;
  total: number; ya: number; ya_monto: number };
type Doc = { tipo: string; estado: string; numero: string; ncf: string | null; total: number; pagado: number; acreditado: number; contacto_id: number | null; paciente_id: number | null;
  cliente_nombre: string; cliente_rnc: string | null; cliente_correo: string | null; cliente_telefono: string | null; moneda: string; tasa_cambio: number; cita_id: number | null; origen: string };

export async function emitirNotaCredito(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para hacer notas de crédito (pide «Anular facturas»).');
  const fid = Number(i.factura_id) || 0, motivo = s(i.motivo).trim().slice(0, 200), metodo = s(i.metodo);
  // Cada línea: por unidades (`cantidad`) o por monto (`monto`: un descuento o ajuste sin devolver unidades)
  const pedido = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 100).map((x: Record<string, unknown>) => ({ id: Number(x.linea_id) || 0, cantidad: redondear2(Number(x.cantidad) || 0),
    monto: redondear2(Number(x.monto) || 0), devolver: x.devolver_inventario === true }));
  if (motivo.length < 5) throw err('Escribe el motivo de la nota de crédito (por ejemplo: «devolución del estudio no realizado»).');
  if (!pedido.some((x) => x.cantidad > 0 || x.monto > 0)) throw err('Elige al menos una línea y la cantidad o el monto que se acredita.');
  const r = await tx(async (t) => {
    const f = await uno<Doc>(`SELECT tipo, estado, coalesce(numero, '') AS numero, ncf, total::float AS total, pagado::float AS pagado, acreditado::float AS acreditado,
        contacto_id::int AS contacto_id, paciente_id::int AS paciente_id, cliente_nombre, cliente_rnc, cliente_correo, cliente_telefono, moneda,
        coalesce(nullif(tasa_cambio, 0), 1)::float AS tasa_cambio, cita_id::int AS cita_id, origen FROM ventas.documentos WHERE id = :fid AND deleted_at IS NULL FOR UPDATE`, { fid }, t);
    if (!f || f.tipo !== 'factura') throw err('Esa factura ya no existe.', 404, 'no_encontrado');
    if (!['emitida', 'parcial', 'pagada', 'vencida'].includes(f.estado) || !f.ncf) throw err('Solo se hace una nota de crédito a una factura emitida y vigente.');
    if (f.ncf.startsWith('E')) {
      const e = await uno<{ estado: string }>(`SELECT estado FROM finanzas.ecf_envios WHERE documento_id = :fid`, { fid }, t);
      if (!e || !['aceptado', 'aceptado_condicional'].includes(e.estado)) throw err('La DGII todavía no ha aceptado el e-CF de esta factura: espera su respuesta antes de hacerle una nota de crédito.', 409, 'ecf_pendiente');
    }
    const ls = await sel<Lin>(`SELECT l.id::int AS id, l.item_id::int AS item_id, l.descripcion, l.cantidad::float AS cantidad, l.precio::float AS precio, l.descuento_pct::float AS descuento_pct,
        l.impuesto_id::int AS impuesto_id, l.impuesto_tasa::float AS impuesto_tasa, l.total::float AS total,
        coalesce((SELECT sum(x.cantidad) FILTER (WHERE NOT x.por_monto) FROM ventas.lineas x JOIN ventas.documentos n ON n.id = x.documento_id
          WHERE x.linea_origen_id = l.id AND n.estado <> 'anulada' AND n.deleted_at IS NULL), 0)::float AS ya,
        coalesce((SELECT sum(x.total) FROM ventas.lineas x JOIN ventas.documentos n ON n.id = x.documento_id
          WHERE x.linea_origen_id = l.id AND n.estado <> 'anulada' AND n.deleted_at IS NULL), 0)::float AS ya_monto
      FROM ventas.lineas l WHERE l.documento_id = :fid ORDER BY l.orden, l.id`, { fid }, t);
    const piden = pedido.filter((x) => x.cantidad > 0 || x.monto > 0);
    if (new Set(piden.map((x) => x.id)).size !== piden.length) throw err('Una línea aparece dos veces: pide cada línea una sola vez.'); // auditoría #3
    const elegidas = piden.map((x) => {
      const l = ls.find((y) => y.id === x.id);
      if (!l) throw err('Una de las líneas no es de esta factura.');
      const queda = redondear2(l.cantidad - l.ya), quedaMonto = redondear2(l.total - l.ya_monto), porMonto = !(x.cantidad > 0);
      if (!porMonto && x.cantidad > queda) throw err(`«${l.descripcion}»: solo quedan ${queda} por acreditar.`);
      // Por monto: una unidad sin descuento; la base es el monto sin ITBIS y el ITBIS, la diferencia (auditoría #5: suma exacto lo pedido)
      const base = redondear2(x.monto / (1 + l.impuesto_tasa / 100));
      const linea = porMonto ? { ...l, cantidad: 1, descuento_pct: 0, precio: base } : { ...l, cantidad: x.cantidad };
      return { l, linea, porMonto, monto: x.monto, base, quedaMonto, devolver: x.devolver && !porMonto };
    });
    const lineas = calcularTotales(elegidas.map((x) => x.linea)).lineas.map((l, k) => {
      const x = elegidas[k]!;
      return x.porMonto ? { ...l, subtotal: x.base, descuento: 0, impuesto: redondear2(x.monto - x.base), total: x.monto } : l;
    });
    for (const [k2, x] of elegidas.entries())
      if (lineas[k2]!.total > x.quedaMonto + 0.005) throw err(`«${x.l.descripcion}»: solo quedan ${x.quedaMonto.toFixed(2)} por acreditar.`);
    const suma = () => redondear2(lineas.reduce((a2, l) => a2 + l.total, 0));
    const restante = redondear2(f.total - f.acreditado);
    if (suma() > restante + 0.005) throw err(`La nota pasa de lo que queda por acreditar en la factura (${restante.toFixed(2)}).`);
    const todo = ls.every((l) => redondear2(l.total - l.ya_monto - (lineas[elegidas.findIndex((x) => x.l.id === l.id)]?.total ?? 0)) <= 0.01);
    // Auditoría #4: la última nota cierra exacto lo facturado; el centavo del redondeo va en una línea (ITBIS si lo tiene, si no
    // su descuento), así líneas, total, XML y asiento dicen lo mismo
    const dif = todo ? redondear2(restante - suma()) : 0;
    if (dif !== 0) {
      const k = Math.max(0, lineas.findIndex((l) => l.impuesto_tasa > 0)), l = lineas[k]!;
      if (l.impuesto_tasa > 0) lineas[k] = { ...l, impuesto: redondear2(l.impuesto + dif), total: redondear2(l.total + dif) };
      else if (l.descuento - dif >= 0) lineas[k] = { ...l, descuento: redondear2(l.descuento - dif), total: redondear2(l.total + dif) };
    }
    const totales = { subtotal: redondear2(lineas.reduce((a2, l) => a2 + l.subtotal, 0)), descuento: redondear2(lineas.reduce((a2, l) => a2 + l.descuento, 0)),
      impuestos: redondear2(lineas.reduce((a2, l) => a2 + l.impuesto, 0)), total: suma() };
    const monto = totales.total;
    // Lo que rebaja del saldo y lo que se devuelve al cliente. Auditoría #2: la factura de una cita se cobró en la Agenda (su
    // dinero está en el asiento de la cita, no en Clientes por cobrar): todo lo acreditado se devuelve, y sin cobro no hay nota
    let pendiente = Math.max(0, redondear2(f.total - f.acreditado - f.pagado));
    if (f.origen === 'cita') {
      const cobrada = await uno(`SELECT 1 AS x FROM agenda.citas WHERE id = :c AND pagado_at IS NOT NULL`, { c: f.cita_id }, t);
      if (!cobrada) throw err('La cita de esta factura no tiene cobro: anula la factura en vez de hacerle una nota de crédito.', 409, 'cita_sin_cobro');
      pendiente = 0;
    }
    const devuelve = redondear2(monto - Math.min(monto, pendiente));
    if (devuelve > 0 && metodo === 'seguro') throw err('Una devolución no se hace por el seguro: elige efectivo, tarjeta, transferencia, cheque u otro.');
    if (devuelve > 0 && !METODOS_COBRO.some(([k2]) => k2 === metodo)) throw err('Elige cómo se le devuelve el dinero al cliente.');
    const caja = devuelve > 0 ? await sesionAbierta(q.uid, t) : null;
    if (devuelve > 0 && !caja && (metodo === 'efectivo' || (await cfgBool('caja_obligatoria', true))))
      throw err('Abre tu turno de caja (Ventas › Caja) para registrar la devolución.', 409, 'sin_caja');
    // NCF: E34 si la factura es e-CF o la facturación electrónica está activa; si no, B04
    const e34 = f.ncf.startsWith('E') || (await cfgTexto('ecf_modo', 'papel')) === 'electronico', codigo = e34 ? 'E34' : 'B04';
    const tipoId = (await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.ncf_tipos WHERE upper(codigo) = :codigo AND deleted_at IS NULL`, { codigo }, t))?.id ?? 0;
    const ncf = tipoId ? await tomarNcf(t, tipoId) : null;
    if (!ncf) throw err(`No hay comprobantes ${codigo} disponibles (secuencia agotada, vencida o sin registrar). Revisa Configuraciones › Finanzas › Comprobantes.`, 409, 'sin_ncf');
    const numero = await siguienteNumero(t, 'nota_credito');
    const nid = (await uno<{ id: number }>(`INSERT INTO ventas.documentos (tipo, estado, numero, ncf, ncf_tipo_id, secuencia_id, contacto_id, paciente_id, cliente_nombre, cliente_rnc,
        cliente_correo, cliente_telefono, fecha, moneda, tasa_cambio, subtotal, descuento, impuestos, total, notas, origen, documento_origen_id, codigo_modificacion, emitida_en, emitida_por, creado_por)
      VALUES ('nota_credito', 'emitida', :numero, :ncf, :tipo, :sec, :contacto, :paciente, :nombre, :rnc, :correo, :tel, (now() AT TIME ZONE 'America/Santo_Domingo')::date, :moneda, :tasa,
        :subtotal, :descuento, :impuestos, :total, :motivo, 'manual', :fid, :cod, now(), :u, :u) RETURNING id::int AS id`,
    { numero, ncf: ncf.ncf, tipo: tipoId, sec: ncf.secuenciaId || null, contacto: f.contacto_id, paciente: f.paciente_id, nombre: f.cliente_nombre, rnc: f.cliente_rnc, correo: f.cliente_correo,
      tel: f.cliente_telefono, moneda: f.moneda, tasa: f.tasa_cambio, ...totales, total: monto, motivo, fid, cod: todo && f.acreditado === 0 ? 1 : 3, u: q.uid }, t))!.id;
    // fac-1: la nota de crédito queda en la sucursal y con el vendedor de su factura (los reportes por vendedor restan bien)
    await ej(`UPDATE ventas.documentos n SET vendedor_id = f.vendedor_id, vendedor_nombre = f.vendedor_nombre, vendedor_tipo = f.vendedor_tipo, sucursal_id = f.sucursal_id,
      sucursal_nombre = f.sucursal_nombre FROM ventas.documentos f WHERE f.id = :fid AND n.id = :nid`, { fid, nid }, t);
    for (const [o, l] of lineas.entries())
      await ej(`INSERT INTO ventas.lineas (documento_id, orden, item_id, descripcion, cantidad, precio, descuento_pct, impuesto_id, impuesto_tasa, subtotal, descuento, impuesto, total,
          linea_origen_id, devolver_inventario, por_monto) VALUES (:d, :o, :item, :desc, :cant, :precio, :dp, :imp, :tasa, :sub, :des, :iva, :tot, :lo, :dev, :pm)`,
      { d: nid, o, item: l.item_id, desc: l.descripcion, cant: l.cantidad, precio: l.precio, dp: l.descuento_pct, imp: l.impuesto_id, tasa: l.impuesto_tasa, sub: l.subtotal, des: l.descuento,
        iva: l.impuesto, tot: l.total, lo: elegidas[o]!.l.id, dev: elegidas[o]!.devolver, pm: elegidas[o]!.porMonto }, t);
    await ej(`UPDATE ventas.documentos SET acreditado = acreditado + :m WHERE id = :fid`, { m: monto, fid }, t);
    let recibo = '';
    if (devuelve > 0) {
      recibo = await siguienteNumero(t, 'recibo');
      const dv = (await uno<{ id: number }>(`INSERT INTO ventas.cobros (documento_id, numero, monto, metodo, referencia, caja_sesion_id, creado_por, nota_credito_id) VALUES (:fid, :n, :m, :met, :ref, :caja, :u, :nid)
        RETURNING id::int AS id`, { fid, n: recibo, m: -devuelve, met: metodo, ref: numero, caja, u: q.uid, nid }, t))!.id;
      await efectivoACaja(t, dv, q.uid); // ag-2c: la devolución en efectivo sale de la caja física del turno
    }
    await recalcular(t, fid);
    // fin-13c (H11): la línea acreditada completa anula sus órdenes; lo ya firmado queda y se avisa al médico
    // La nota que cierra la factura anula todas sus órdenes (el centavo del redondeo no deja una línea «casi» acreditada);
    // si no, las líneas acreditadas completas y, en las notas por cantidad, una orden por unidad acreditada (D5)
    const motivoN = `nota de crédito ${numero}`;
    const ord = todo ? await anularOrdenes(t, { factura: fid }, motivoN, q.uid) : await anularOrdenes(t, { lineas: elegidas.map((x) => x.l.id) }, motivoN, q.uid);
    if (!todo) { const u = await anularUnidades(t, elegidas.filter((x) => !x.porMonto).map((x) => x.l.id), motivoN, q.uid); ord.anuladas.push(...u.anuladas); ord.firmadas.push(...u.firmadas); }
    // Carlos (27-nov): nota TOTAL de una factura de cita = el estudio no se hizo: la cita vuelve a pendiente y su PACS se cancela
    const citaNota = todo && f.cita_id ? await reabrirCitaDeNota(t, f.cita_id, q.uid, numero, { factura: fid, nota: nid }) : null;
    await avisarNotaCredito(t, nid, motivo);
    const ecf = e34 ? await prepararEcf(t, nid, q.uid).catch((e: Error) => { throw err(`No se pudo firmar el e-CF de la nota: ${e.message}`, 409, 'ecf'); }) : null;
    return { nid, numero, ncf: ncf.ncf, factura: f.numero, monto, devuelve, recibo, ecf, as: await asentarNota(t, nid, q.uid), cita: f.cita_id, devolver: elegidas.some((x) => x.devolver), citaNota, ord };
  });
  if (r.ecf) enviarPronto(r.nid);
  despacharLuego();
  // Con la cita reabierta vuelven todos sus insumos (lo que quede); si no, solo los de las líneas marcadas
  const inv = r.citaNota && r.cita ? await devolverCita(r.cita, await autorInv(q.uid), p) : r.devolver ? await devolverInsumosNota(q.uid, r.nid, r.cita, p) : [];
  const cita = r.citaNota ? ` La cita volvió a pendiente${r.citaNota.cancelados.length ? ` y se canceló su estudio en PACS (${r.citaNota.cancelados.join(', ')})` : ''}.`
    + `${r.citaNota.hechos.length ? ` Ojo: ${r.citaNota.hechos.join(', ')} ya estaba realizado en PACS y no se canceló.` : ''}` : '';
  const as = r.as.numero ? ` Asiento ${r.as.numero}.` : r.as.aviso ? ` ${r.as.aviso}` : '';
  await registrarLog(q.uid, 'nota_credito', 'ventas', `Emitió la nota de crédito ${r.numero} (NCF ${r.ncf}) a la factura ${r.factura} por ${r.monto.toFixed(2)}${r.devuelve > 0
    ? ` · devolvió ${r.devuelve.toFixed(2)} (${metodo}, ${r.recibo})` : ''}${as}: ${motivo}`, p, { referencia: r.nid });
  return { id: r.nid, numero: r.numero, ncf: r.ncf, mensaje: `Nota de crédito ${r.numero} emitida con el NCF ${r.ncf}.${r.devuelve > 0 ? ` Devuelve ${r.devuelve.toFixed(2)} al cliente (${r.recibo}).` : ' Rebajó el saldo de la factura.'}`
    + `${r.ecf ? ' e-CF firmado; se está enviando a la DGII.' : ''}${cita}${textoOrdenes(r.ord)}${inv.length ? ` Insumos de vuelta en el inventario: ${inv.join(', ')}.` : ''}${as}` };
}
