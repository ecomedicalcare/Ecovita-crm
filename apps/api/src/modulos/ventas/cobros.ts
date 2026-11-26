import { METODOS_COBRO, MOTIVOS_608, redondear2 } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { sesionAbierta } from './caja';
import { err, exigir, s, siguienteNumero, type Quien } from './comun';
import { asentarCobro, desasentar } from './contab';
import { reabrirCitaPos } from './posCita';
import { quitarCobroCita } from '../agenda/contab';

/**
 * Cobros y anulación (fin-4a). Cobrar: parcial o total, nunca más del saldo, con su recibo (REC-) y método; el estado de la
 * factura sale de lo cobrado (emitida → parcial → pagada). Anular un cobro: con motivo, devuelve el saldo. Anular una factura:
 * solo sin cobros vigentes; su NCF queda en los anulados del 608 con el motivo (no se vuelve a usar).
 */
async function recalcular(t: Parameters<typeof ej>[2], id: number) {
  await ej(`UPDATE ventas.documentos d SET pagado = coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.documento_id = d.id AND c.anulado_en IS NULL), 0),
      estado = CASE WHEN d.estado IN ('anulada', 'borrador') THEN d.estado
        WHEN coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.documento_id = d.id AND c.anulado_en IS NULL), 0) >= d.total THEN 'pagada'
        WHEN coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.documento_id = d.id AND c.anulado_en IS NULL), 0) > 0 THEN 'parcial' ELSE 'emitida' END
    WHERE d.id = :id`, { id }, t);
}

/** `opc.sinConexion` (pos-4, solo desde el servidor): un cobro hecho sin internet entra aunque no hubiera turno abierto. */
export async function cobrarVenta(q: Quien, i: Record<string, unknown>, p: Peticion, opc: { sinConexion?: boolean; fecha?: string | null } = {}) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para cobrar.');
  const id = Number(i.id) || 0, monto = redondear2(Number(i.monto)), metodo = s(i.metodo);
  if (!METODOS_COBRO.some(([k]) => k === metodo)) throw err('Elige el método de pago.');
  if (!(monto > 0)) throw err('El monto debe ser mayor que cero.');
  const r = await tx(async (t) => {
    const d = await uno<{ estado: string; saldo: number; numero: string }>(`SELECT estado, (total - pagado)::float AS saldo, coalesce(numero, '') AS numero FROM ventas.documentos
      WHERE id = :id AND tipo = 'factura' AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!d) throw err('Esa factura ya no existe.', 404, 'no_encontrado');
    if (!['emitida', 'parcial'].includes(d.estado)) throw err(d.estado === 'pagada' ? 'Esa factura ya está pagada.' : 'Primero emite la factura.');
    if (monto > redondear2(d.saldo)) throw err(`El monto pasa del saldo pendiente (${d.saldo.toFixed(2)}).`);
    // fin-4c: el cobro entra al turno de caja abierto de quien cobra (si la caja es obligatoria, sin turno no se cobra)
    const caja = await sesionAbierta(q.uid, t);
    if (!caja && !opc.sinConexion && (await cfgBool('caja_obligatoria', false))) throw err('Abre tu turno de caja antes de cobrar (Ventas › Caja).', 409, 'sin_caja');
    const numero = await siguienteNumero(t, 'recibo');
    const cid = (await uno<{ id: number }>(`INSERT INTO ventas.cobros (documento_id, numero, monto, metodo, referencia, caja_sesion_id, creado_por, fecha) VALUES (:id, :n, :m, :met, :ref, :caja, :u, coalesce(:fe::timestamptz, now()))
      RETURNING id::int AS id`, { id, n: numero, m: monto, met: metodo, ref: s(i.referencia).trim().slice(0, 80) || null, caja, u: q.uid, fe: opc.fecha ?? null }, t))!.id;
    await recalcular(t, id);
    return { numero, factura: d.numero, saldo: redondear2(d.saldo - monto), as: await asentarCobro(t, cid, q.uid) };
  });
  const as = r.as.aviso ? ` ${r.as.aviso}` : '';
  await registrarLog(q.uid, 'cobrar_factura', 'ventas', `Cobró ${monto.toFixed(2)} (${metodo}) de la factura ${r.factura} · recibo ${r.numero}${r.as.numero ? ` · asiento ${r.as.numero}` : as}`, p, { referencia: id });
  return { mensaje: (r.saldo > 0 ? `Cobro registrado (${r.numero}). Queda un saldo de ${r.saldo.toFixed(2)}.` : `Factura pagada. Recibo ${r.numero}.`) + as, recibo: r.numero };
}

export async function anularCobro(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para anular cobros.');
  const cid = Number(i.cobro_id) || 0, motivo = s(i.motivo).trim().slice(0, 200);
  if (motivo.length < 5) throw err('Escribe el motivo de la anulación.');
  const r = await tx(async (t) => {
    const c = await uno<{ documento_id: number; numero: string; monto: number }>(`SELECT documento_id::int AS documento_id, numero, monto::float AS monto FROM ventas.cobros
      WHERE id = :cid AND anulado_en IS NULL FOR UPDATE`, { cid }, t);
    if (!c) throw err('Ese cobro ya no existe o ya estaba anulado.', 404, 'no_encontrado');
    await desasentar(t, 'cobros', cid, q.uid, `cobro ${c.numero} anulado: ${motivo}`);
    await ej(`UPDATE ventas.cobros SET anulado_en = now(), anulado_por = :u, motivo_anulacion = :m WHERE id = :cid`, { cid, u: q.uid, m: motivo }, t);
    await recalcular(t, c.documento_id);
    // flu-1 / H3: la factura vino de una cita y ya no le queda cobro vigente → el cobro de la cita (asiento y dinero) también se anula
    const ci = await uno<Record<string, unknown>>(`SELECT ct.* FROM ventas.documentos d JOIN agenda.citas ct ON ct.id = d.cita_id WHERE d.id = :d AND d.origen = 'cita'
      AND ct.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.cobros x WHERE x.documento_id = d.id AND x.anulado_en IS NULL) FOR UPDATE OF ct`, { d: c.documento_id }, t);
    if (ci) await quitarCobroCita(t, ci, `cobro de la factura anulado en Ventas (${c.numero}): ${motivo}`, q.uid);
    return c;
  });
  await registrarLog(q.uid, 'anular_cobro', 'ventas', `Anuló el cobro ${r.numero} (${r.monto.toFixed(2)}): ${motivo}`, p, { referencia: r.documento_id });
  return { mensaje: `Cobro ${r.numero} anulado: el saldo volvió a la factura.` };
}

export async function anularVenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para anular facturas.');
  const id = Number(i.id) || 0, motivo = s(i.motivo), nota = s(i.nota).trim().slice(0, 200);
  const r = await tx(async (t) => {
    const d = await uno<{ estado: string; tipo: string; numero: string; ncf: string | null; ncf_tipo_id: number | null; secuencia_id: number | null; pagado: number }>(`SELECT estado, tipo,
        coalesce(numero, 'borrador') AS numero, ncf, ncf_tipo_id::int AS ncf_tipo_id, secuencia_id::int AS secuencia_id, pagado::float AS pagado FROM ventas.documentos
      WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!d) throw err('Ese documento ya no existe.', 404, 'no_encontrado');
    if (d.estado === 'borrador') { await ej(`UPDATE ventas.documentos SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }, t); return { ...d, borrado: true }; }
    if (d.estado === 'anulada') throw err('Ese documento ya estaba anulado.');
    if (d.pagado > 0) throw err('Tiene cobros vigentes: anula primero los cobros (o haz una nota de crédito).');
    if (d.ncf && !MOTIVOS_608.some(([k]) => k === motivo)) throw err('Elige el motivo de la anulación (formato 608).');
    await desasentar(t, 'documentos', id, q.uid, `factura ${d.numero} anulada${nota ? `: ${nota}` : ''}`);
    await ej(`UPDATE ventas.documentos SET estado = 'anulada', anulada_en = now(), anulada_por = :u, motivo_anulacion = :m WHERE id = :id`,
      { id, u: q.uid, m: [MOTIVOS_608.find(([k]) => k === motivo)?.[1], nota].filter(Boolean).join(' · ') || 'Anulada' }, t);
    if (d.ncf && d.ncf_tipo_id) await ej(`INSERT INTO finanzas.ncf_anulados (ncf_tipo_id, secuencia_id, desde_ncf, hasta_ncf, cantidad, motivo, fecha, factura_id, nota, creado_por)
      VALUES (:tipo, :sec, :ncf, :ncf, 1, :m, (now() AT TIME ZONE 'America/Santo_Domingo')::date, :id, :nota, :u)`,
    { tipo: d.ncf_tipo_id, sec: d.secuencia_id, ncf: d.ncf, m: motivo, id, nota: `Factura ${d.numero}${nota ? ` · ${nota}` : ''}`, u: q.uid }, t);
    return { ...d, borrado: false };
  });
  if (!r.borrado) await reabrirCitaPos(q, id, p); // flu-1 / D4: la cita de una venta del POS vuelve a pendiente sin cobrar
  await registrarLog(q.uid, r.borrado ? 'borrar_borrador' : 'anular_factura', 'ventas', r.borrado ? 'Descartó un borrador de factura' : `Anuló ${r.tipo === 'cotizacion' ? 'la cotización' : 'la factura'} ${r.numero}${r.ncf ? ` (NCF ${r.ncf}, va al 608)` : ''}`, p, { referencia: id });
  return { mensaje: r.borrado ? 'Borrador descartado.' : `${r.numero} anulada.${r.ncf ? ' Su NCF quedó en los anulados del formato 608.' : ''}` };
}
