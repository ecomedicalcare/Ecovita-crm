import { nombrePeriodo, pagarRecibosSchema, refCorrida, type PagarRecibos, type TipoPeriodo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgNum } from '../acceso/config';
import { nuevoAsiento, periodoDe, siguienteNumero } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, r2 } from '../tesoreria/comun';
import { mover } from '../tesoreria/gastoContab';
import { exigir, hoyRD, validar, type Quien } from './comun';
import { origenDe } from './prestamos-dinero';

/**
 * Pago de la nómina (nom-4, docs/propuesta-nom4.md, Carlos 14-dic-2026). Se paga por empleado (D6), por transferencia,
 * cheque o efectivo (D4). Cada pago sale de un banco o una caja con su asiento: Debe «Sueldos por pagar» · Haber la caja
 * o el banco, más el impuesto a las transferencias y cheques (parámetro `impuesto_transferencias`) como gasto bancario.
 * Quien aprobó la quincena no la paga y nadie paga su propio recibo (D8). La quincena queda «pagada» con el último.
 */
type Per = { id: number; quincena: string; estado: string; aprobo: number | null; aprobada: string; tipo: TipoPeriodo; anio: number | null; etiqueta: string | null };
type Rec = { id: number; neto: number; pagado: string | null; dueno: number | null; nombre: string };

/** Tasa vigente en la fecha del pago (en %); 0 si no hay. */
export async function tasaTransferencias(fecha: string, c?: Cliente) {
  const f = await uno<{ v: number }>(
    `SELECT valor::float AS v FROM nomina.parametros WHERE clave = 'impuesto_transferencias'
    AND deleted_at IS NULL AND vigente_desde <= :f ORDER BY vigente_desde DESC LIMIT 1`,
    { f: fecha },
    c,
  );
  return f?.v ?? 0;
}

/** Lo que sale y su impuesto: el efectivo no paga impuesto a las transferencias. */
export function montosPago(netos: readonly number[], forma: PagarRecibos['forma'], tasa: number) {
  const total = r2(netos.reduce((s, n) => s + n, 0));
  const impuesto = forma === 'efectivo' ? 0 : r2((total * tasa) / 100);
  return { total, impuesto };
}

/** Asiento del pago. Sin cuenta, diario o período abierto no sale el dinero: nada a medias. */
async function asentarPago(
  c: Cliente,
  a: {
    ref: string;
    fecha: string;
    total: number;
    impuesto: number;
    ctaOrigen: number | null;
    desc: string;
    uid: number;
  },
) {
  const [pp, gb, did] = await Promise.all([
    cfgNum('nom_cuenta_por_pagar_id', 0, 0, 1e12),
    cfgNum('nom_cuenta_gastos_bancarios_id', 0, 0, 1e12),
    cfgNum('diario_movimientos_id', 0, 0, 1e12),
  ]);
  const diario = did
    ? await uno<{ id: number; codigo: string }>(
        `SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`,
        { did },
        c,
      )
    : null;
  const faltan = [
    !pp && '«Sueldos por pagar»',
    a.impuesto > 0 && !gb && '«Gastos bancarios»',
    !diario && 'el diario de caja y bancos',
  ].filter(Boolean);
  if (faltan.length)
    throw new HttpError(400, `Falta en Contabilidad › Catálogo base: ${faltan.join(', ')}.`, 'contabilidad');
  if (!a.ctaOrigen)
    throw new HttpError(400, 'La caja o el banco no tiene cuenta contable: asígnala en Tesorería.', 'origen');
  const per = await periodoDe(a.fecha, c);
  if (per.cerrado)
    throw new HttpError(400, `El período ${per.nombre} está cerrado: usa una fecha de un período abierto.`, 'fecha');
  const desc = a.desc.slice(0, 250),
    sale = r2(a.total + a.impuesto);
  const lineas = [{ cuenta: pp, debe: a.total, haber: 0, desc }];
  if (a.impuesto > 0)
    lineas.push({ cuenta: gb, debe: a.impuesto, haber: 0, desc: 'Impuesto a las transferencias y cheques' });
  lineas.push({ cuenta: a.ctaOrigen, debe: 0, haber: sale, desc });
  return nuevoAsiento(
    c,
    {
      numero: await siguienteNumero(diario!.codigo, c),
      diario: diario!.id,
      fecha: a.fecha,
      periodo: per.id,
      ref: a.ref,
      desc,
      monto: sale,
      uid: a.uid,
    },
    lineas,
  );
}

/** Motivo por el que quien mira no puede pagar esta quincena (D8), o null. */
export const motivoNoPagar = (per: Pick<Per, 'aprobo'>, uid: number) =>
  per.aprobo === uid ? 'Aprobaste esta quincena: la paga otra persona (quien aprueba no paga).' : null;

export async function pagarRecibos(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina puede registrar pagos.');
  const d = validar(pagarRecibosSchema, i);
  if (d.fecha > hoyRD()) throw new HttpError(400, 'La fecha del pago no puede ser futura.', 'fecha');
  const r = await tx(async (c) => {
    const per = await uno<Per>(
      `SELECT id::int, to_char(quincena, 'YYYY-MM-DD') AS quincena, estado, aprobado_por::int AS aprobo, tipo, anio, etiqueta,
        to_char(aprobado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS aprobada FROM nomina.periodos WHERE id = :id FOR UPDATE`,
      { id: d.periodo },
      c,
    );
    if (!per) throw new HttpError(404, 'Esa quincena ya no existe: actualiza la lista.', 'no_encontrado');
    if (per.estado !== 'aprobada')
      throw new HttpError(409, 'Solo se paga una quincena aprobada que tenga recibos pendientes.', 'estado');
    const no = motivoNoPagar(per, q.uid);
    if (no) throw new HttpError(403, no, 'propia');
    if (per.aprobada && d.fecha < per.aprobada)
      throw new HttpError(400, 'La fecha del pago no puede ser anterior a la aprobación.', 'fecha');
    const ids = [...new Set(d.ids)];
    const recs = await sel<Rec>(
      `SELECT r.id::int, r.neto::float, r.pagado_en::text AS pagado, e.usuario_id::int AS dueno, e.nombres || ' ' || e.apellidos AS nombre
      FROM nomina.recibos r JOIN nomina.empleados e ON e.id = r.empleado_id WHERE r.periodo_id = :per AND r.id = ANY(:ids::bigint[]) FOR UPDATE OF r`,
      { per: per.id, ids },
      c,
    );
    if (recs.length !== ids.length) throw new HttpError(400, 'Algún recibo elegido no es de esta quincena.', 'ids');
    const pagado = recs.find((x) => x.pagado);
    if (pagado) throw new HttpError(409, `El recibo de ${pagado.nombre} ya está pagado.`, 'pagado');
    if (recs.some((x) => x.dueno === q.uid))
      throw new HttpError(403, 'Tu propio recibo lo paga otra persona.', 'propia');
    const { total, impuesto } = montosPago(
      recs.map((x) => x.neto),
      d.forma,
      await tasaTransferencias(d.fecha, c),
    );
    const o = await origenDe(c, d.origen, r2(total + impuesto));
    const desc = `Pago de nómina, ${nombrePeriodo(per.tipo, per.quincena, per.anio, per.etiqueta)} (${recs.length === 1 ? recs[0]?.nombre : `${recs.length} empleados`})`;
    let asiento: number | null = null;
    if (total > 0) {
      asiento = await asentarPago(c, {
        ref: refCorrida(per),
        fecha: d.fecha,
        total,
        impuesto,
        ctaOrigen: o.cta,
        desc,
        uid: q.uid,
      });
      await mover(c, o.tipo, o.id, -total, d.fecha, desc, null, q.uid, asiento);
      if (impuesto > 0)
        await mover(
          c,
          o.tipo,
          o.id,
          -impuesto,
          d.fecha,
          'Impuesto a las transferencias y cheques (nómina)',
          null,
          q.uid,
          asiento,
        );
    }
    await ej(
      `UPDATE nomina.recibos SET forma_pago = :f, referencia = nullif(:ref, ''), pago_origen_tipo = :ot, pago_origen_id = :oi,
      pago_asiento_id = :a, pagado_en = :fe, pagado_por = :u WHERE id = ANY(:ids::bigint[])`,
      { f: d.forma, ref: d.referencia, ot: o.tipo, oi: o.id, a: asiento, fe: d.fecha, u: q.uid, ids },
      c,
    );
    const quedan = await uno<{ n: number }>(
      `SELECT count(*)::int AS n FROM nomina.recibos WHERE periodo_id = :id AND pagado_en IS NULL`,
      { id: per.id },
      c,
    );
    if (!quedan?.n) await ej(`UPDATE nomina.periodos SET estado = 'pagada' WHERE id = :id`, { id: per.id }, c);
    return { per, o, total, impuesto, n: recs.length, completa: !quedan?.n };
  });
  await registrarLog(
    q.uid,
    'pagar_nomina',
    'nomina',
    `Pagó ${dinero(r.total)} de la ${nombrePeriodo(r.per.tipo, r.per.quincena, r.per.anio, r.per.etiqueta)} a ${r.n} empleado(s) desde ${r.o.nombre}` +
      (r.impuesto ? ` (impuesto ${dinero(r.impuesto)})` : ''),
    p,
    { referencia: r.per.id },
  );
  return {
    mensaje: r.completa
      ? 'Pago registrado. La quincena quedó pagada.'
      : `Pago registrado: ${r.n} recibo(s) desde «${r.o.nombre}».`,
  };
}
