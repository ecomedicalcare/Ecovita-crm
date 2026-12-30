import { avisarCobro, avisarCobroAnulado, avisarVentaAnulada, despacharLuego } from '../avisos/eventos';
import { anularOrdenes, textoOrdenes, type OrdenesAnuladas } from '../clinico/anular';
import { METODOS_COBRO, MOTIVOS_608, redondear2 } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { sesionAbierta } from './caja';
import { err, exigir, s, siguienteNumero, type Quien } from './comun';
import { asentarCobro, desasentar } from './contab';
import { devolverCitaPos, reabrirCitaPos, sincronizarCitaPos } from './posCita';
import { quitarCobroCita } from '../agenda/contab';
import { ANECF_INSERT, sacarDeCola } from '../fiscal/ecf/anecf';

import { efectivoACaja } from './cajaFisica';
/**
 * Cobros y anulación (fin-4a). Cobrar: parcial o total, nunca más del saldo, con su recibo (REC-) y método; el estado de la
 * factura sale de lo cobrado (emitida → parcial → pagada). Anular un cobro: con motivo, devuelve el saldo. Anular una factura:
 * con sus cobros vigentes en la misma transacción (flu-2 / H8, se confirma con `con_cobros`); su NCF queda en los anulados del 608 con el motivo (no se vuelve a usar).
 */
export async function recalcular(t: Parameters<typeof ej>[2], id: number) {
  await ej(`UPDATE ventas.documentos d SET pagado = coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.documento_id = d.id AND c.anulado_en IS NULL), 0),
      estado = CASE WHEN d.estado IN ('anulada', 'borrador') THEN d.estado
        WHEN coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.documento_id = d.id AND c.anulado_en IS NULL), 0) >= d.total - d.acreditado THEN 'pagada'
        WHEN coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.documento_id = d.id AND c.anulado_en IS NULL), 0) > 0 THEN 'parcial' ELSE 'emitida' END
    WHERE d.id = :id`, { id }, t);
}

/** El turno del cajero abierto a la hora de la venta (abierto en ese momento, se haya cerrado o no después). */
async function turnoQueCubre(t: Parameters<typeof ej>[2], uid: number, fecha: string) {
  return (await uno<{ id: number; numero: string; cerrado: boolean }>(`SELECT id::int AS id, numero, estado = 'cerrada' AS cerrado FROM ventas.caja_sesiones
    WHERE usuario_id = :u AND abierta_en <= :f::timestamptz AND (cerrada_en IS NULL OR cerrada_en >= :f::timestamptz) ORDER BY abierta_en DESC LIMIT 1`, { u: uid, f: fecha }, t)) ?? null;
}

/** `opc.sinConexion` (pos-4, solo desde el servidor): un cobro hecho sin internet entra aunque no hubiera turno abierto. */
export async function cobrarVenta(q: Quien, i: Record<string, unknown>, p: Peticion, opc: { sinConexion?: boolean; fecha?: string | null } = {}) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para cobrar.');
  const id = Number(i.id) || 0, monto = redondear2(Number(i.monto)), metodo = s(i.metodo);
  if (!METODOS_COBRO.some(([k]) => k === metodo)) throw err('Elige el método de pago.');
  // fin-9a / A3: lo que cubre la ARS no entra a la caja: se registra en la cita (Seguro) y se le reclama a la ARS
  if (metodo === 'seguro') throw err('Lo que cubre la ARS no se cobra en caja: regístralo en la cita (Seguro) y se le reclama a la ARS.', 409, 'metodo_seguro');
  if (!(monto > 0)) throw err('El monto debe ser mayor que cero.');
  const r = await tx(async (t) => {
    const d = await uno<{ estado: string; saldo: number; numero: string }>(`SELECT estado, (total - acreditado - pagado)::float AS saldo, coalesce(numero, '') AS numero FROM ventas.documentos
      WHERE id = :id AND tipo = 'factura' AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!d) throw err('Esa factura ya no existe.', 404, 'no_encontrado');
    if (!['emitida', 'parcial'].includes(d.estado)) throw err(d.estado === 'pagada' ? 'Esa factura ya está pagada.' : 'Primero emite la factura.');
    if (monto > redondear2(d.saldo)) throw err(`El monto pasa del saldo pendiente (${d.saldo.toFixed(2)}).`);
    // fin-4c: el cobro entra al turno de caja abierto de quien cobra (si la caja es obligatoria, sin turno no se cobra)
    // flu-1 / H9a: lo vendido sin conexión entra al turno del cajero que cubría la hora de la venta, no al abierto al subir
    const cubre = opc.sinConexion && opc.fecha ? await turnoQueCubre(t, q.uid, opc.fecha) : null;
    const caja = cubre ? cubre.id : opc.sinConexion && opc.fecha ? null : await sesionAbierta(q.uid, t);
    if (!caja && !opc.sinConexion && (await cfgBool('caja_obligatoria', true))) throw err('Abre tu turno de caja antes de cobrar (Ventas › Caja).', 409, 'sin_caja');
    const numero = await siguienteNumero(t, 'recibo');
    const cid = (await uno<{ id: number }>(`INSERT INTO ventas.cobros (documento_id, numero, monto, metodo, referencia, caja_sesion_id, creado_por, fecha) VALUES (:id, :n, :m, :met, :ref, :caja, :u, coalesce(:fe::timestamptz, now()))
      RETURNING id::int AS id`, { id, n: numero, m: monto, met: metodo, ref: s(i.referencia).trim().slice(0, 80) || null, caja, u: q.uid, fe: opc.fecha ?? null }, t))!.id;
    await recalcular(t, id);
    await sincronizarCitaPos(t, id, q.uid);
    const as = await asentarCobro(t, cid, q.uid);
    await efectivoACaja(t, cid, q.uid); // ag-2c: el efectivo entra a la caja física del turno
    await avisarCobro(t, cid); // av-3: aviso al celular de quien lo pidió
    return { numero, factura: d.numero, saldo: redondear2(d.saldo - monto), as, turnoCerrado: cubre?.cerrado ? cubre.numero : '' };
  });
  despacharLuego();
  const as = (r.as.aviso ? ` ${r.as.aviso}` : '') + (r.turnoCerrado ? ` El cobro es del turno ${r.turnoCerrado}, que ya se cerró: revisa su diferencia.` : '');
  await registrarLog(q.uid, 'cobrar_factura', 'ventas', `Cobró ${monto.toFixed(2)} (${metodo}) de la factura ${r.factura} · recibo ${r.numero}${r.as.numero ? ` · asiento ${r.as.numero}` : as}`, p, { referencia: id });
  return { mensaje: (r.saldo > 0 ? `Cobro registrado (${r.numero}). Queda un saldo de ${r.saldo.toFixed(2)}.` : `Factura pagada. Recibo ${r.numero}.`) + as, recibo: r.numero, turno_cerrado: r.turnoCerrado };
}

type Tx = NonNullable<Parameters<typeof ej>[2]>;
type CobroAnulado = { documento_id: number; numero: string; monto: number; turno: string | null; cerrado: boolean };

/** Anula un cobro dentro de la transacción `t` (lo usan «Anular cobro» y «Anular venta», flu-2 / H8). */
async function anularCobroEn(t: Tx, q: Quien, cid: number, motivo: string): Promise<CobroAnulado> {
  // Primero la factura y después el cobro (el mismo orden que «Anular venta» y la nota de crédito: sin bloqueos cruzados)
  const docId = (await uno<{ d: number }>(`SELECT documento_id::int AS d FROM ventas.cobros WHERE id = :cid`, { cid }, t))?.d ?? 0;
  const doc = await uno<{ acreditado: number }>(`SELECT acreditado::float AS acreditado FROM ventas.documentos WHERE id = :d FOR UPDATE`, { d: docId }, t);
  const c0 = await uno<{ documento_id: number; numero: string; monto: number; sesion: number | null }>(`SELECT documento_id::int AS documento_id, numero, monto::float AS monto,
      caja_sesion_id::int AS sesion FROM ventas.cobros WHERE id = :cid AND anulado_en IS NULL FOR UPDATE`, { cid }, t);
  if (!c0) throw err('Ese cobro ya no existe o ya estaba anulado.', 404, 'no_encontrado');
  if (c0.monto < 0) throw err(`El ${c0.numero} es la devolución de una nota de crédito: no se anula aparte.`, 409, 'devolucion');
  // Auditoría H3 #1: con notas de crédito, sus cobros ya no se anulan (la devolución de la nota ya sacó ese dinero)
  if ((doc?.acreditado ?? 0) > 0) throw err(`La factura del ${c0.numero} tiene notas de crédito: su cobro ya no se anula (la nota es la corrección).`, 409, 'con_notas');
  // flu-2 / H6: se bloquea su turno, para que no se cierre a la vez (o el cierre contaría un cobro que se está anulando)
  const st = c0.sesion ? await uno<{ numero: string; cerrado: boolean }>(`SELECT numero, estado = 'cerrada' AS cerrado FROM ventas.caja_sesiones WHERE id = :s FOR UPDATE`, { s: c0.sesion }, t) : null;
  const c = { documento_id: c0.documento_id, numero: c0.numero, monto: c0.monto, turno: st?.numero ?? null, cerrado: !!st?.cerrado };
  // flu-1 / H8: si su turno ya se cerró, no se toca ese turno: la devolución queda en el turno abierto de quien anula
  const devolucion = c.cerrado ? await sesionAbierta(q.uid, t) : null;
  if (c.cerrado && !devolucion) throw err(`El cobro ${c.numero} es del turno ${c.turno}, que ya se cerró. Abre tu turno de caja (Ventas › Caja) para registrar la devolución en él.`, 409, 'sin_caja');
  await desasentar(t, 'cobros', cid, q.uid, `cobro ${c.numero} anulado: ${motivo}`);
  await ej(`UPDATE ventas.cobros SET anulado_en = now(), anulado_por = :u, motivo_anulacion = :m, anulado_caja_sesion_id = :dv WHERE id = :cid`, { cid, u: q.uid, m: motivo, dv: devolucion }, t);
  await avisarCobroAnulado(t, cid);
  await efectivoACaja(t, cid, q.uid, true); // ag-2c: sale de la caja física del turno donde se devuelve
  await recalcular(t, c.documento_id);
  await sincronizarCitaPos(t, c.documento_id, q.uid);
  await quitarCobroDeCita(t, q, c.documento_id, `cobro de la factura anulado en Ventas (${c.numero}): ${motivo}`);
  return c;
}
/** flu-1 / H3 y flu-2 / H12: la factura vino de una cita y ya no le queda cobro vigente → el cobro de la cita (asiento y dinero) también se anula. */
async function quitarCobroDeCita(t: Tx, q: Quien, docId: number, motivo: string) {
  const ci = await uno<Record<string, unknown>>(`SELECT ct.* FROM ventas.documentos d JOIN agenda.citas ct ON ct.id = d.cita_id WHERE d.id = :d AND d.origen = 'cita'
    AND ct.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.cobros x WHERE x.documento_id = d.id AND x.anulado_en IS NULL) FOR UPDATE OF ct`, { d: docId }, t);
  if (ci) await quitarCobroCita(t, ci, motivo, q.uid);
  return !!ci;
}
const textoCobro = (r: CobroAnulado) => `${r.numero} (${r.monto.toFixed(2)})${r.cerrado ? ` del turno cerrado ${r.turno}, devuelto en el turno abierto` : ''}`;

export async function anularCobro(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para anular cobros.');
  const cid = Number(i.cobro_id) || 0, motivo = s(i.motivo).trim().slice(0, 200);
  if (motivo.length < 5) throw err('Escribe el motivo de la anulación.');
  const r = await tx((t) => anularCobroEn(t, q, cid, motivo));
  despacharLuego();
  await registrarLog(q.uid, 'anular_cobro', 'ventas', `Anuló el cobro ${textoCobro(r)}: ${motivo}`, p, { referencia: r.documento_id });
  return { mensaje: `Cobro ${r.numero} anulado: el saldo volvió a la factura.${r.cerrado ? ` Su turno (${r.turno}) ya estaba cerrado: la devolución quedó en tu turno abierto.` : ''}` };
}

export async function anularVenta(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_anular_facturas', 'No tienes permiso para anular facturas.');
  const id = Number(i.id) || 0, motivo = s(i.motivo), nota = s(i.nota).trim().slice(0, 200);
  const r = await tx(async (t) => {
    const d = await uno<{ estado: string; tipo: string; numero: string; ncf: string | null; ncf_tipo_id: number | null; secuencia_id: number | null; pagado: number; acreditado: number }>(`SELECT estado, tipo,
        coalesce(numero, 'borrador') AS numero, ncf, ncf_tipo_id::int AS ncf_tipo_id, secuencia_id::int AS secuencia_id, pagado::float AS pagado, acreditado::float AS acreditado FROM ventas.documentos
      WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!d) throw err('Ese documento ya no existe.', 404, 'no_encontrado');
    if (d.estado === 'borrador') { await ej(`UPDATE ventas.documentos SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }, t); return { ...d, borrado: true, cita: null as number | null, cobros: [] as CobroAnulado[], citaCobro: false, ecf: 'sin_ecf' as string, ord: null as OrdenesAnuladas | null }; }
    if (d.estado === 'anulada') throw err('Ese documento ya estaba anulado.');
    if (d.estado === 'aceptada') throw err('Esa cotización ya se convirtió en factura: anula la factura, no la cotización.', 409, 'aceptada'); // flu-2 / H13
    if (d.ncf && !MOTIVOS_608.some(([k]) => k === motivo)) throw err('Elige el motivo de la anulación (formato 608).');
    if (d.acreditado > 0) throw err('Esta factura tiene notas de crédito: ya no se anula (la nota de crédito es la corrección).', 409, 'con_notas');
    // flu-2 / H2: un e-CF ya enviado no se anula (nota de crédito E34); si no salió, sale de la cola y su e-NCF va al ANECF
    const ecf = d.ncf?.startsWith('E') ? await sacarDeCola(t, id) : 'sin_ecf';
    // flu-2 / H8: «Anular venta» anula también sus cobros vigentes, todo en esta misma transacción (nada queda a medias)
    const vivos = d.pagado > 0 ? await sel<{ id: number }>(`SELECT id::int AS id FROM ventas.cobros WHERE documento_id = :id AND anulado_en IS NULL ORDER BY id`, { id }, t) : [];
    if (vivos.length && i.con_cobros !== true) throw err('Tiene cobros vigentes: confirma que también se anulen (o haz una nota de crédito).', 409, 'con_cobros');
    const razon = [MOTIVOS_608.find(([k]) => k === motivo)?.[1], nota].filter(Boolean).join(' · ') || 'venta anulada';
    const cobros: CobroAnulado[] = [];
    for (const v of vivos) cobros.push(await anularCobroEn(t, q, v.id, `venta ${d.numero} anulada: ${razon}`));
    await desasentar(t, 'documentos', id, q.uid, `factura ${d.numero} anulada${nota ? `: ${nota}` : ''}`);
    await ej(`UPDATE ventas.documentos SET estado = 'anulada', anulada_en = now(), anulada_por = :u, motivo_anulacion = :m WHERE id = :id`,
      { id, u: q.uid, m: [MOTIVOS_608.find(([k]) => k === motivo)?.[1], nota].filter(Boolean).join(' · ') || 'Anulada' }, t);
    // fin-9c: anular la factura de un lote a la ARS devuelve sus reclamos a «por reclamar» y el lote queda anulado
    await ej(`UPDATE finanzas.ars_reclamos SET estado = 'por_reclamar', lote_id = NULL WHERE lote_id IN (SELECT l.id FROM finanzas.ars_lotes l WHERE l.documento_id = :id) AND estado = 'reclamado'`, { id }, t);
    await ej(`UPDATE finanzas.ars_lotes SET estado = 'anulado' WHERE documento_id = :id`, { id }, t);
    if (d.ncf && d.ncf_tipo_id) await ej(`INSERT INTO finanzas.ncf_anulados (ncf_tipo_id, secuencia_id, desde_ncf, hasta_ncf, cantidad, motivo, fecha, factura_id, nota, creado_por, ${ANECF_INSERT.cols})
      VALUES (:tipo, :sec, :ncf, :ncf, 1, :m, (now() AT TIME ZONE 'America/Santo_Domingo')::date, :id, :nota, :u, ${ANECF_INSERT.vals})`,
    { ncf_anecf: d.ncf, tipo: d.ncf_tipo_id, sec: d.secuencia_id, ncf: d.ncf, m: motivo, id, nota: `Factura ${d.numero}${nota ? ` · ${nota}` : ''}`, u: q.uid }, t);
    // flu-2 / H7: D4 en la misma transacción; H12: la cita ya no queda «Por revisar» (no se vuelve a facturar sola)
    // flu-2 / H12 (Carlos): la factura de una cita cobrada en la Agenda sin cobro en Ventas (factura «por revisar»): su cobro también se anula
    const citaCobro = await quitarCobroDeCita(t, q, id, `factura ${d.numero} anulada en Ventas: ${razon}`);
    // fin-13c (H4): las órdenes clínicas de la factura, sea cual sea su origen, se anulan aquí mismo
    const ord = await anularOrdenes(t, { factura: id }, `factura ${d.numero} anulada: ${razon}`, q.uid);
    const cita = await reabrirCitaPos(t, id, q.uid);
    await ej(`UPDATE agenda.citas SET factura_pendiente = NULL WHERE id = (SELECT cita_id FROM ventas.documentos WHERE id = :id) AND factura_pendiente IS NOT NULL`, { id }, t);
    if (d.tipo === 'factura') await avisarVentaAnulada(t, id);
    return { ...d, borrado: false, cita, cobros, citaCobro, ecf, ord };
  });
  if (!r.borrado) despacharLuego();
  await registrarLog(q.uid, r.borrado ? 'borrar_borrador' : 'anular_factura', 'ventas', r.borrado ? 'Descartó un borrador de factura' : `Anuló ${r.tipo === 'cotizacion' ? 'la cotización' : 'la factura'} ${r.numero}${r.ncf ? ` (NCF ${r.ncf}, va al 608)` : ''}`, p, { referencia: id });
  for (const c of r.cobros) await registrarLog(q.uid, 'anular_cobro', 'ventas', `Anuló el cobro ${textoCobro(c)} al anular la venta ${r.numero}`, p, { referencia: id });
  if (!r.borrado && r.cita) await devolverCitaPos(q, r.cita, p); // los insumos de la cita del POS vuelven al inventario
  const cob = r.cobros.length ? ` ${r.cobros.length === 1 ? 'Su cobro quedó anulado' : `Sus ${r.cobros.length} cobros quedaron anulados`} y el dinero salió de caja o banco${r.cobros.some((c) => c.cerrado) ? ' (lo de un turno cerrado, en tu turno abierto)' : ''}.` : r.citaCobro ? ' El cobro de su cita también quedó anulado.' : '';
  return { mensaje: r.borrado ? 'Borrador descartado.' : `${r.numero} anulada.${r.ncf ? r.ecf === 'sin_ecf' ? ' Su NCF quedó en los anulados del formato 608.' : ' Su e-CF no se envía: el e-NCF va a la DGII en un ANECF.' : ''}${cob}${textoOrdenes(r.ord)}` };
}
