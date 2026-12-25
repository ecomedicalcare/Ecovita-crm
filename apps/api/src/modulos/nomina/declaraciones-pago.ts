import { CON_PAGO, NOMBRE_DECL, pagarDeclSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { nuevoAsiento, periodoDe, siguienteNumero } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, r2 } from '../tesoreria/comun';
import { mover } from '../tesoreria/gastoContab';
import { resumenMes, totalesMes } from './declaraciones-datos';
import { aproboEnMes } from './declaraciones-ir17';
import { exigir, hoyRD, validar, type Quien } from './comun';
import { origenDe } from './prestamos-dinero';
import { montosPago, tasaTransferencias } from './quincenas-pago';

/**
 * Pago de la TSS, del IR-3 y del IR-17 (nom-7d, D7; hon-4a1, P4): sale de un banco o una caja por Tesorería y deja su asiento, que salda lo
 * que nom-4 dejó «por pagar» al aprobar cada quincena: Debe TSS por pagar (aportes del empleado y del empleador) e
 * INFOTEP por pagar (la TSS lo recauda) o ISR retenido por pagar · Haber la caja o el banco; desde un banco se suma el
 * impuesto del 0,20 % como gasto bancario. Se paga una declaración ya presentada, y no la paga quien la presentó (D8).
 */
type Decl = { id: number; estado: string; monto: number; presento: number | null };

type ConPago = 'tss_am' | 'ir3' | 'ir17';

async function cuentas(c: Cliente, tipo: ConPago, impuesto: number) {
  // hon-4a1: el IR-17 salda la cuenta de ISR retenido de Compras, donde cayó lo retenido a cada proveedor
  const [tss, inf, isr, gb, did] = await Promise.all([
    cfgNum('nom_cuenta_tss_id', 0, 0, 1e12), cfgNum('nom_cuenta_infotep_id', 0, 0, 1e12),
    cfgNum(tipo === 'ir17' ? 'cmp_cuenta_ret_isr_id' : 'nom_cuenta_isr_id', 0, 0, 1e12),
    cfgNum('nom_cuenta_gastos_bancarios_id', 0, 0, 1e12), cfgNum('diario_movimientos_id', 0, 0, 1e12),
  ]);
  const diario = did
    ? await uno<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`, { did }, c)
    : null;
  const faltan = [
    tipo === 'tss_am' && !tss && '«TSS por pagar»', tipo === 'tss_am' && !inf && '«INFOTEP por pagar»',
    tipo === 'ir3' && !isr && '«ISR retenido por pagar»', tipo === 'ir17' && !isr && '«ISR retenido» de Compras (Configuraciones › Finanzas › Compras)', impuesto > 0 && !gb && '«Gastos bancarios»', !diario && 'el diario de caja y bancos',
  ].filter(Boolean);
  if (faltan.length) throw new HttpError(400, `Falta en Contabilidad › Catálogo base: ${faltan.join(', ')}.`, 'contabilidad');
  return { tss, inf, isr, gb, diario: diario! };
}

export async function pagarDecl(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina registra el pago de la TSS, el IR-3 y el IR-17.');
  const d = validar(pagarDeclSchema, i);
  if (!CON_PAGO.includes(d.tipo)) throw new HttpError(400, 'Esa declaración no lleva pago.', 'tipo');
  if (d.fecha > hoyRD()) throw new HttpError(400, 'La fecha del pago no puede ser futura.', 'fecha');
  const tipo = d.tipo as ConPago;
  const r = await tx(async (c) => {
    const dec = await uno<Decl>(
      `SELECT id::int, estado, monto::float, presentada_por::int AS presento FROM nomina.declaraciones
      WHERE tipo = :t AND periodo = :p AND deleted_at IS NULL FOR UPDATE`,
      { t: tipo, p: d.periodo }, c,
    );
    if (!dec || dec.estado !== 'presentada') throw new HttpError(409, 'Primero marca la declaración como presentada.', 'estado');
    if (dec.presento === q.uid) throw new HttpError(403, 'Presentaste esta declaración: la paga otra persona.', 'propia');
    if (dec.monto <= 0) throw new HttpError(409, 'Esta declaración no tiene monto que pagar.', 'monto');
    if (tipo === 'ir17' && await aproboEnMes(q.uid, d.periodo, c))
      throw new HttpError(403, 'Aprobaste una liquidación de honorarios de este mes: el IR-17 lo paga otra persona.', 'propia');
    // Las partes del asiento salen del mes (TSS e INFOTEP por separado); el total es el que quedó al presentar
    const inf = tipo === 'tss_am' ? Math.min(totalesMes(await resumenMes(d.periodo)).infotep, dec.monto) : 0;
    const banco = d.origen.startsWith('banco:');
    const { total, impuesto } = montosPago([dec.monto], banco ? 'transferencia' : 'efectivo', await tasaTransferencias(d.fecha, c));
    const o = await origenDe(c, d.origen, r2(total + impuesto));
    if (!o.cta) throw new HttpError(400, 'La caja o el banco no tiene cuenta contable: asígnala en Tesorería.', 'origen');
    const k = await cuentas(c, tipo, impuesto);
    const per = await periodoDe(d.fecha, c);
    if (per.cerrado) throw new HttpError(400, `El período ${per.nombre} está cerrado: usa una fecha de un período abierto.`, 'fecha');
    const desc = `Pago ${NOMBRE_DECL[tipo]} de ${d.periodo.slice(0, 7)}${d.referencia ? ` (${d.referencia})` : ''}`.slice(0, 250);
    const lineas: { cuenta: number; debe: number; haber: number; desc: string }[] = tipo !== 'tss_am'
      ? [{ cuenta: k.isr, debe: dec.monto, haber: 0, desc }]
      : [{ cuenta: k.tss, debe: r2(dec.monto - inf), haber: 0, desc }];
    if (inf > 0) lineas.push({ cuenta: k.inf, debe: inf, haber: 0, desc: 'INFOTEP' });
    if (impuesto > 0) lineas.push({ cuenta: k.gb, debe: impuesto, haber: 0, desc: 'Impuesto a las transferencias y cheques' });
    lineas.push({ cuenta: o.cta, debe: 0, haber: r2(total + impuesto), desc });
    const asiento = await nuevoAsiento(c, {
      numero: await siguienteNumero(k.diario.codigo, c), diario: k.diario.id, fecha: d.fecha, periodo: per.id,
      ref: `declaracion:${tipo}:${d.periodo.slice(0, 7)}`, desc, monto: r2(total + impuesto), uid: q.uid,
    }, lineas);
    await mover(c, o.tipo, o.id, -total, d.fecha, desc, null, q.uid, asiento);
    if (impuesto > 0) await mover(c, o.tipo, o.id, -impuesto, d.fecha, 'Impuesto a las transferencias y cheques (declaración)', null, q.uid, asiento);
    await ej(
      `UPDATE nomina.declaraciones SET estado = 'pagada', pago_origen_tipo = :ot, pago_origen_id = :oi, pago_asiento_id = :a,
      pagado_en = :f, pagado_por = :u WHERE id = :id`,
      { ot: o.tipo, oi: o.id, a: asiento, f: d.fecha, u: q.uid, id: dec.id }, c,
    );
    return { dec, o, total, impuesto };
  });
  await registrarLog(q.uid, 'pagar_declaracion', 'nomina',
    `Pagó ${dinero(r.total)} de ${NOMBRE_DECL[tipo]} (${d.periodo.slice(0, 7)}) desde ${r.o.nombre}${r.impuesto ? ` (impuesto ${dinero(r.impuesto)})` : ''}`,
    p, { referencia: r.dec.id });
  return { mensaje: 'Pago registrado con su asiento.' };
}
