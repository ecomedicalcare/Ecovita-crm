import { documentoFiscal, ecfDe } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { tomarNcf } from '../fiscal/ncf';
import { registrarLog } from '../perfil/registro';
import { HOY, err, exigir, siguienteNumero, type Quien } from './comun';
import { asentarVenta } from './contab';
import { enviarPronto, prepararEcf } from '../fiscal/ecf/envio';
import { realizarCita } from '../agenda/realizar';
import { citaDeVenta, type OpcCita } from './citaVenta';
import { emparejarMapeosFactura } from './mapeoLineas';
import { ordenesDeFactura } from '../clinico/ordenes';
import { exigirLimiteCredito } from '../maestros/credito';

/**
 * Emitir una factura (fin-4a): en UNA transacción toma el número interno (FAC-), el NCF de la secuencia activa (con bloqueo:
 * dos cajeros nunca reciben el mismo), fija el vencimiento por los días de crédito del cliente y, si es un paciente, lo
 * enlaza como cliente en Contactos (sin duplicarlo). Una cotización se convierte en factura nueva (queda «aceptada»).
 */
async function tipoNcfPara(t: Parameters<typeof uno>[2], d: { ncf_tipo_id: number | null; contacto_ncf: string | null; rnc: string | null }): Promise<number> {
  const doc = documentoFiscal(d.rnc ?? ''), dig = (d.rnc ?? '').replace(/\D/g, '');
  // Con RNC (válido o que esté en el padrón de la DGII) → crédito fiscal; si no, consumo
  const conRnc = (doc.ok && doc.tipo === 'rnc') || (dig.length === 9 && !!(await uno(`SELECT 1 AS x FROM finanzas.padron_rnc WHERE rnc = :dig`, { dig }, t)));
  // fin-5b: papel (serie B) hasta que se active la facturación electrónica; activa, cada tipo pasa a su e-CF (B02 → E32…)
  const ecf = (await cfgTexto('ecf_modo', 'papel')) === 'electronico';
  let codigo = d.ncf_tipo_id ? null : d.contacto_ncf || (conRnc ? await cfgTexto('ncf_tipo_contribuyente', 'B01') : await cfgTexto('ncf_tipo_consumidor', 'B02')) || 'B02';
  if (codigo && ecf) codigo = ecfDe(codigo);
  const r = await uno<{ id: number; codigo: string; electronico: boolean }>(`SELECT id::int AS id, upper(codigo) AS codigo, electronico FROM finanzas.ncf_tipos
    WHERE deleted_at IS NULL AND ${d.ncf_tipo_id ? 'id = :id' : 'upper(codigo) = upper(:c)'}`, { id: d.ncf_tipo_id, c: codigo }, t);
  if (!r) throw err(`El tipo de comprobante ${codigo ?? ''} no existe: revísalo en Configuraciones › Finanzas › Comprobantes.`);
  if (r.electronico && !ecf) throw err(`El ${r.codigo} es electrónico y la facturación electrónica no está activa: actívala en Configuraciones › Finanzas › Facturación electrónica o usa el NCF de papel.`);
  if (!r.electronico && ecf) throw err(`La facturación electrónica está activa: el ${r.codigo} (papel) ya no se emite, usa el ${ecfDe(r.codigo)}.`);
  return r.id;
}

/** pos-3/4: lo emitido sin conexión llega con su número interno reservado, en serie B con su NCF (modelo 4.2), y con la
 * hora real de la venta. Sin `pre`, todo se toma aquí como siempre. */
export interface PreEmision { numero: string; ncf?: { ncf: string; secuenciaId: number | null } | null; emitidaEn: string }

export async function emitirVenta(q: Quien, id: number, p: Peticion, pre?: PreEmision, opc: OpcCita = {}) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const r = await tx(async (t) => {
    const d = await uno<{ estado: string; tipo: string; total: number; ncf_tipo_id: number | null; contacto_id: number | null; paciente_id: number | null; rnc: string | null;
      nombre: string; contacto_ncf: string | null; dias: number; tasa: number }>(`SELECT d.estado, d.tipo, d.total::float AS total, d.ncf_tipo_id::int AS ncf_tipo_id, d.contacto_id::int AS contacto_id,
        d.paciente_id::int AS paciente_id, d.cliente_rnc AS rnc, d.cliente_nombre AS nombre, c.tipo_ncf AS contacto_ncf, coalesce(c.dias_credito, 0) AS dias, coalesce(nullif(d.tasa_cambio, 0), 1)::float AS tasa
      FROM ventas.documentos d LEFT JOIN finanzas.contactos c ON c.id = d.contacto_id WHERE d.id = :id AND d.deleted_at IS NULL FOR UPDATE OF d`, { id }, t);
    if (!d) throw err('Ese documento ya no existe.', 404, 'no_encontrado');
    if (d.tipo !== 'factura' || d.estado !== 'borrador') throw err('Solo se emite una factura en borrador.');
    if (!(d.total > 0)) throw err('La factura está en cero: agrega líneas con precio.');
    const tipoId = pre?.ncf ? (await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.ncf_tipos WHERE upper(codigo) = :c AND deleted_at IS NULL`, { c: pre.ncf.ncf.slice(0, 3).toUpperCase() }, t))?.id ?? 0
      : await tipoNcfPara(t, d);
    const ncf = pre?.ncf ? { ncf: pre.ncf.ncf, secuenciaId: pre.ncf.secuenciaId ?? 0 } : await tomarNcf(t, tipoId);
    if (!ncf) throw err('No hay comprobantes disponibles de ese tipo (secuencia agotada, vencida o pausada). Revisa Configuraciones › Finanzas › Comprobantes.', 409, 'sin_ncf');
    const numero = pre?.numero ?? (await siguienteNumero(t, 'factura'));
    // El paciente pasa a ser cliente en Contactos (una sola vez) para su estado de cuenta
    let contacto = d.contacto_id;
    if (!contacto && d.paciente_id) {
      const ya = await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.contactos WHERE paciente_id = :p AND deleted_at IS NULL`, { p: d.paciente_id }, t);
      contacto = ya?.id ?? (await uno<{ id: number }>(`INSERT INTO finanzas.contactos (tipo, persona, nombre, rnc, paciente_id, creado_por)
        SELECT 'cliente', 'fisica', btrim(p.nombre || ' ' || p.apellido), p.cedula, p.id, :u FROM clinico.pacientes p WHERE p.id = :p
        ON CONFLICT DO NOTHING RETURNING id::int AS id`, { p: d.paciente_id, u: q.uid }, t))?.id ?? null;
    }
    // fin-13f (H8): el crédito aprobado no pasa su límite (con el contacto ya resuelto; el POS de contado y la ARS no cuentan)
    if (!pre && !opc.sinLimite) await exigirLimiteCredito(t, contacto, d.total, d.tasa);
    await ej(`UPDATE ventas.documentos SET estado = 'emitida', numero = :numero, ncf = :ncf, ncf_tipo_id = :tipo, secuencia_id = :sec, contacto_id = :contacto,
        vence = coalesce(vence, fecha + :dias::int), emitida_en = coalesce(:em::timestamptz, now()), emitida_por = :u WHERE id = :id`,
    { numero, ncf: ncf.ncf, tipo: tipoId, sec: ncf.secuenciaId || null, contacto, dias: d.dias, u: q.uid, id, em: pre?.emitidaEn ?? null }, t);
    // map-6: cada mapeo se pega a su Doppler (región y sistema); sin él no se emite
    await emparejarMapeosFactura(t, id);
    // ag-4 · camino A: la factura de un estudio deja su cita en la Agenda (en la misma transacción: si falla, no se emite)
    const cita = await citaDeVenta(t, id, q.uid, { ...opc, en: pre?.emitidaEn ?? null });
    // fin-13b (H1, I1): la orden clínica de cada línea y unidad nace aquí, con su estudio PACS o su evaluación
    const ord = await ordenesDeFactura(t, id, q.uid);
    // fin-5c1: el e-CF se arma y se firma aquí (si falla, no se emite y el e-NCF no se gasta); se envía después
    const ecf = ncf.ncf.startsWith('E') ? await prepararEcf(t, id, q.uid).catch((e: Error) => { throw err(`No se pudo firmar el e-CF: ${e.message}`, 409, 'ecf'); }) : null;
    return { numero, ncf: ncf.ncf, nombre: d.nombre, total: d.total, as: await asentarVenta(t, id, q.uid), ecf, cita, ord };
  });
  if (r.ecf) enviarPronto(id);
  const as = r.as.numero ? ` Asiento ${r.as.numero}.` : r.as.aviso ? ` ${r.as.aviso}` : '';
  await registrarLog(q.uid, 'emitir_factura', 'ventas', `Emitió la factura ${r.numero} (NCF ${r.ncf}) a ${r.nombre} por ${r.total.toFixed(2)}${as}`, p, { referencia: id });
  if (r.ord.ordenes) await registrarLog(q.uid, 'ordenes_desde_factura', 'ventas', `La factura ${r.numero} abrió ${r.ord.ordenes} orden(es) clínica(s)${r.ord.registros.length ? `: ${r.ord.registros.map((x) => x.codigo).join(', ')}` : ''}`.slice(0, 500), p, { referencia: id });
  // Después del commit: insumos, PACS y evaluación de la cita (idempotente; nunca rompe la factura). D-A5: queda en la bitácora.
  if (r.cita) {
    await registrarLog(q.uid, 'cita_desde_venta', 'agenda', `${r.cita.nueva ? 'Creó' : 'Completó'} la cita #${r.cita.cita} con la factura ${r.numero}`, p, { referencia: r.cita.cita });
    await realizarCita(r.cita.cita, r.cita.paciente, q.uid, p);
  }
  return { mensaje: `Factura ${r.numero} emitida con el NCF ${r.ncf}.${r.ecf ? ` e-CF firmado (código ${r.ecf.codigo}); se está enviando a la DGII.` : ''}${as}`, numero: r.numero, ncf: r.ncf, cita: r.cita?.cita ?? null };
}

/** Convertir una cotización en factura (borrador): copia cliente y líneas; la cotización queda «aceptada». */
export async function convertirCotizacion(q: Quien, id: number, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const nuevo = await tx(async (t) => {
    const c = await uno<{ estado: string }>(`SELECT estado FROM ventas.documentos WHERE id = :id AND tipo = 'cotizacion' AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!c) throw err('Esa cotización ya no existe.', 404, 'no_encontrado');
    if (c.estado === 'aceptada') throw err('Esa cotización ya se convirtió en factura.');
    const f = (await uno<{ id: number }>(`INSERT INTO ventas.documentos (tipo, estado, contacto_id, paciente_id, cliente_nombre, cliente_rnc, cliente_correo, cliente_telefono, fecha, ncf_tipo_id,
        notas, moneda, subtotal, descuento, impuestos, total, documento_origen_id, creado_por)
      SELECT 'factura', 'borrador', contacto_id, paciente_id, cliente_nombre, cliente_rnc, cliente_correo, cliente_telefono, ${HOY}, ncf_tipo_id, notas, moneda, subtotal, descuento,
        impuestos, total, id, :u FROM ventas.documentos WHERE id = :id RETURNING id::int AS id`, { id, u: q.uid }, t))!.id;
    await ej(`INSERT INTO ventas.lineas (documento_id, orden, item_id, descripcion, cantidad, precio, descuento_pct, impuesto_id, impuesto_tasa, subtotal, descuento, impuesto, total, medico_id)
      SELECT :f, orden, item_id, descripcion, cantidad, precio, descuento_pct, impuesto_id, impuesto_tasa, subtotal, descuento, impuesto, total, medico_id FROM ventas.lineas WHERE documento_id = :id`, { f, id }, t);
    await ej(`UPDATE ventas.documentos f SET paciente_atendido_id = c.paciente_atendido_id, vendedor_id = c.vendedor_id, vendedor_nombre = c.vendedor_nombre,
      vendedor_tipo = c.vendedor_tipo, sucursal_id = c.sucursal_id, sucursal_nombre = c.sucursal_nombre FROM ventas.documentos c WHERE c.id = :id AND f.id = :f`, { f, id }, t);
    await ej(`UPDATE ventas.documentos SET estado = 'aceptada' WHERE id = :id`, { id }, t);
    return f;
  });
  await registrarLog(q.uid, 'convertir_cotizacion', 'ventas', `Convirtió la cotización ${id} en factura`, p, { referencia: nuevo });
  return { id: nuevo, mensaje: 'Cotización convertida: revisa la factura y emítela.' };
}
