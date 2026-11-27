import { MOTIVOS_608, esNcf, formatoNcf, maxNcf, numeroDeNcf } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigirCfg, s, type Quien } from '../configuracion/comun';
import { ULTIMO } from './ncf';
import { ANECF_INSERT } from './ecf/anecf';

/**
 * Escrituras de Comprobantes (fin-2): nueva secuencia autorizada (= guardar_ncf_secuencia del CRM, con validaciones que
 * el CRM no tenía: la serie debe ser la del tipo, los rangos de una misma serie no se pueden cruzar, el tope de dígitos),
 * pausar / activar (toggle_ncf_secuencia), eliminar si nunca se usó, activar tipos y anular comprobantes (608).
 */
const fecha = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) ? s(v) : null);

export async function guardarSecuencia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'comprobantes');
  const id = Number(i.id) || 0, tipoId = Number(i.ncf_tipo_id) || 0, desde = Math.trunc(Number(i.desde)), hasta = Math.trunc(Number(i.hasta));
  const tipo = await uno<{ codigo: string }>(`SELECT upper(codigo) AS codigo FROM finanzas.ncf_tipos WHERE id = :t AND deleted_at IS NULL`, { t: tipoId });
  if (!tipo) throw err('Elige el tipo de comprobante.');
  const serie = tipo.codigo, vence = fecha(i.vence_el), alerta = Math.max(1, Math.min(100000, Math.trunc(Number(i.alerta_agot)) || 20));
  if (!(desde >= 1) || !(hasta >= desde)) throw err('El rango no es válido: «hasta» debe ser mayor o igual que «desde».');
  if (hasta > maxNcf(serie)) throw err(`La serie ${serie} admite hasta ${maxNcf(serie).toLocaleString('es-DO')}.`);
  if (serie.startsWith('E') && !vence) throw err('Los e-NCF tienen fecha de vencimiento: indícala como viene en la autorización de la DGII.');
  const cruce = await uno<{ desde: number; hasta: number }>(`SELECT desde::float AS desde, hasta::float AS hasta FROM finanzas.ncf_secuencias
    WHERE upper(serie) = :serie AND deleted_at IS NULL AND id <> :id AND desde <= :hasta AND hasta >= :desde LIMIT 1`, { serie, id, desde, hasta });
  if (cruce) throw err(`Ese rango se cruza con otra secuencia ${serie} (${formatoNcf(serie, cruce.desde)} – ${formatoNcf(serie, cruce.hasta)}).`);
  const v = { tipoId, serie, desde, hasta, vence, alerta, aut: s(i.autorizacion).trim().slice(0, 40), nota: s(i.nota).trim().slice(0, 200), uid: q.uid, id };
  if (id) {
    const usada = await uno<{ ult: number; desde: number }>(`SELECT ${ULTIMO}::float AS ult, s.desde::float AS desde FROM finanzas.ncf_secuencias s WHERE s.id = :id AND s.deleted_at IS NULL`, { id });
    if (!usada) throw err('Esa secuencia ya no existe.', 404);
    if (usada.ult >= usada.desde && (desde !== usada.desde || hasta < usada.ult)) throw err('Ya se emitieron comprobantes de esta secuencia: solo se puede ampliar su final, la fecha y la alerta.');
    await ej(`UPDATE finanzas.ncf_secuencias SET ncf_tipo_id = :tipoId, serie = :serie, desde = :desde, hasta = :hasta, vence_el = :vence::date, alerta_agot = :alerta,
      autorizacion = :aut, nota = :nota, actualizado_en = now() WHERE id = :id`, v);
  } else {
    await ej(`INSERT INTO finanzas.ncf_secuencias (ncf_tipo_id, serie, desde, hasta, actual, vence_el, activo, alerta_agot, autorizacion, nota, creado_por, creado_en)
      VALUES (:tipoId, :serie, :desde::bigint, :hasta::bigint, :desde::bigint - 1, :vence::date, true, :alerta, :aut, :nota, :uid, now())`, v);
    await ej(`UPDATE finanzas.ncf_tipos SET activo = true WHERE id = :tipoId`, v);
  }
  const txt = `${serie}: ${formatoNcf(serie, desde)} – ${formatoNcf(serie, hasta)}`;
  await registrarLog(q.uid, id ? 'ncf_editar' : 'ncf_nuevo', 'finanzas', `${id ? 'Editó' : 'Agregó'} la secuencia ${txt}`, p, { nuevos: v });
  return { mensaje: id ? `Secuencia ${txt} actualizada.` : `Secuencia agregada: ${txt}.` };
}

export async function accionSecuencia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'comprobantes');
  const id = Number(i.id) || 0, a = s(i.accion);
  const x = await uno<{ serie: string; activo: boolean; ult: number; desde: number }>(`SELECT upper(s.serie) AS serie, coalesce(s.activo, false) AS activo, ${ULTIMO}::float AS ult, s.desde::float AS desde
    FROM finanzas.ncf_secuencias s WHERE s.id = :id AND s.deleted_at IS NULL`, { id });
  if (!x) throw err('Esa secuencia ya no existe.', 404);
  let msg: string;
  if (a === 'alternar') { await ej(`UPDATE finanzas.ncf_secuencias SET activo = NOT coalesce(activo, false) WHERE id = :id`, { id }); msg = x.activo ? 'Secuencia pausada: no se tomarán números de ella.' : 'Secuencia activada.'; }
  else if (a === 'eliminar') {
    if (x.ult >= x.desde) throw err('Ya se emitieron comprobantes de esta secuencia: no se puede eliminar (páusala).');
    await ej(`UPDATE finanzas.ncf_secuencias SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }); msg = 'Secuencia eliminada.';
  } else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `ncf_${a}`, 'finanzas', `${msg} (${x.serie}, id ${id})`, p);
  return { mensaje: msg };
}

export async function alternarTipo(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'comprobantes');
  const id = Number(i.id) || 0, on = !!i.activo;
  const t = await uno<{ codigo: string }>(`UPDATE finanzas.ncf_tipos SET activo = :on WHERE id = :id AND deleted_at IS NULL RETURNING upper(codigo) AS codigo`, { on, id });
  if (!t) throw err('Ese tipo ya no existe.', 404);
  await registrarLog(q.uid, 'ncf_tipo', 'finanzas', `${on ? 'Activó' : 'Desactivó'} el tipo ${t.codigo}`, p);
  return { mensaje: `${t.codigo} ${on ? 'activado: ya se puede usar al facturar' : 'desactivado'}.` };
}

/** Anular un comprobante o un rango (608). Un rango de e-NCF no usados es lo que se envía como ANECF en fin-6. */
export async function anularNcf(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'comprobantes');
  const d = s(i.desde).trim().toUpperCase(), h = (s(i.hasta).trim() || d).toUpperCase(), motivo = s(i.motivo), dia = fecha(i.fecha);
  if (!esNcf(d) || !esNcf(h)) throw err('Escribe el comprobante completo, p. ej. B0100000045 o E310000000045.');
  if (d.slice(0, 3) !== h.slice(0, 3)) throw err('El rango debe ser de la misma serie.');
  const n1 = numeroDeNcf(d), n2 = numeroDeNcf(h);
  if (n2 < n1) throw err('El final del rango es menor que el inicio.');
  if (!MOTIVOS_608.some(([k]) => k === motivo)) throw err('Elige el motivo de la anulación.');
  if (!dia) throw err('Indica la fecha de la anulación.');
  // Auditoría #9: en una transacción con la secuencia bloqueada (como al facturar): no se cruza con quien toma un número del rango
  await tx(async (t) => {
    const sec = await uno<{ id: number; tipo: number }>(`SELECT id::int AS id, ncf_tipo_id::int AS tipo FROM finanzas.ncf_secuencias WHERE upper(serie) = :se AND deleted_at IS NULL
      AND desde <= :n1 AND hasta >= :n2 LIMIT 1 FOR UPDATE`, { se: d.slice(0, 3), n1, n2 }, t);
    if (!sec) throw err('Ese rango no está dentro de ninguna secuencia autorizada registrada.');
    const ya = await uno<{ x: string }>(`SELECT desde_ncf AS x FROM finanzas.ncf_anulados WHERE deleted_at IS NULL AND left(desde_ncf, 3) = :se
      AND substr(desde_ncf, 4)::bigint <= :n2 AND substr(hasta_ncf, 4)::bigint >= :n1 LIMIT 1`, { se: d.slice(0, 3), n1, n2 }, t);
    if (ya) throw err(`Parte de ese rango ya estaba anulada (desde ${ya.x}).`);
    // flu-2 / H10: un NCF que está en una factura vigente no se anula a mano (saldría en el 607 y en el 608): se anula la factura
    const uso = await uno<{ ncf: string; numero: string }>(`SELECT ncf, coalesce(numero, '') AS numero FROM ventas.documentos WHERE deleted_at IS NULL AND estado <> 'anulada'
      AND ncf IS NOT NULL AND left(upper(ncf), 3) = :se AND substr(ncf, 4)::bigint BETWEEN :n1 AND :n2 LIMIT 1`, { se: d.slice(0, 3), n1, n2 }, t);
    if (uso) throw err(`El ${uso.ncf} está en la factura ${uso.numero}, que sigue vigente: anula esa factura desde Ventas (va sola al 608).`, 409, 'ncf_en_uso');
    // flu-2 / H2: un e-NCF que ya se envió a la DGII no se anula con un ANECF (se corrige con una nota de crédito E34)
    const env = await uno<{ encf: string }>(`SELECT encf FROM finanzas.ecf_envios WHERE estado NOT IN ('anulado', 'rechazado') AND left(upper(encf), 3) = :se
      AND substr(encf, 4)::bigint BETWEEN :n1 AND :n2 LIMIT 1`, { se: d.slice(0, 3), n1, n2 }, t);
    if (env) throw err(`El ${env.encf} ya tiene su e-CF en la DGII (o en la cola): no se anula con un ANECF.`, 409, 'ecf_enviado');
    await ej(`INSERT INTO finanzas.ncf_anulados (ncf_tipo_id, secuencia_id, desde_ncf, hasta_ncf, cantidad, motivo, fecha, nota, creado_por, ${ANECF_INSERT.cols})
      VALUES (:tipo, :sec, :d, :h, :c, :m, :f::date, :nota, :u, ${ANECF_INSERT.vals})`, { ncf_anecf: d, tipo: sec.tipo, sec: sec.id, d, h, c: n2 - n1 + 1, m: motivo, f: dia, nota: s(i.nota).trim().slice(0, 200), u: q.uid }, t);
  });
  const txt = d === h ? d : `${d} – ${h} (${n2 - n1 + 1})`;
  await registrarLog(q.uid, 'ncf_anular', 'finanzas', `Anuló ${txt} · motivo ${motivo}`, p);
  return { mensaje: `Anulado ${txt}. ${d.startsWith('E') ? 'Se envía a la DGII en un ANECF y sale' : 'Saldrá'} en el formato 608 del mes.` };
}
