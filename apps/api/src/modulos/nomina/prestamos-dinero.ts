import { abonoSchema, desembolsoSchema, quincenaDe, sumarQuincenas } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgNum } from '../acceso/config';
import { nuevoAsiento, periodoDe, siguienteNumero } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { T, dinero, r2 } from '../tesoreria/comun';
import { mover } from '../tesoreria/gastoContab';
import { exigir, hoyRD, validar, type Quien } from './comun';

/**
 * El dinero de los préstamos (nom-2, §3.3, D6): el desembolso sale de una caja chica o un banco por Tesorería y deja su
 * asiento (Debe «Cuentas por cobrar a empleados» · Haber caja/banco); un abono fuera de nómina entra al revés. Si falta la
 * cuenta o el diario, el dinero se mueve igual, sin asiento, y se avisa (no se inventan cuentas, como en Compras).
 * Permiso: puede_pagar_nomina.
 */
type Prest = { id: number; empleado_id: number; empleado: string; tipo: string; monto: number; saldo: number; estado: string; deudor: number | null; aprobo: number | null };

/**
 * Control interno (13-dic-2026): quien autoriza no custodia el dinero y nadie mueve lo suyo. Quien aprobó un préstamo
 * no lo desembolsa, y el empleado dueño del préstamo no lo aprueba, ni desembolsa, ni abona, ni anula.
 */
export function noEsSuyo(pr: Prest, uid: number) {
  if (pr.deudor === uid) throw new HttpError(403, 'Ese préstamo es a tu nombre: lo maneja otra persona.', 'propia');
}
const M = 'nomina';

export async function leerPrestamo(c: Cliente, id: number): Promise<Prest> {
  const p = await uno<Prest>(`SELECT p.id::int, p.empleado_id::int, e.nombres || ' ' || e.apellidos AS empleado, p.tipo, p.monto::float, p.saldo::float, p.estado,
    e.usuario_id::int AS deudor, p.aprobado_por::int AS aprobo
    FROM nomina.prestamos p JOIN nomina.empleados e ON e.id = p.empleado_id WHERE p.id = :id AND p.deleted_at IS NULL FOR UPDATE OF p`, { id }, c);
  if (!p) throw new HttpError(404, 'Ese préstamo ya no existe: actualiza la lista.', 'no_encontrado');
  return p;
}

/** La caja o el banco elegido, bloqueado; en caja se exige saldo cuando sale dinero. */
export async function origenDe(c: Cliente, origen: string, sale: number) {
  const [t, n] = origen.split(':'), tipo = t as 'caja' | 'banco', oi = Number(n);
  const o = await uno<{ nombre: string; saldo: number; cta: number | null }>(`SELECT ${T[tipo].nombre} AS nombre, coalesce(b.saldo_actual, 0)::float AS saldo,
      b.cuenta_contable_id::int AS cta FROM ${T[tipo].tabla} b WHERE b.id = :oi AND b.deleted_at IS NULL AND coalesce(b.estatus, 'activo') = 'activo' FOR UPDATE`, { oi }, c);
  if (!o) throw new HttpError(400, `La ${tipo === 'caja' ? 'caja chica' : 'cuenta de banco'} elegida ya no existe o está inactiva.`, 'origen');
  if (tipo === 'caja' && sale > 0 && o.saldo + 0.004 < sale) throw new HttpError(400, `La caja «${o.nombre}» tiene ${dinero(o.saldo)}: no alcanza para ${dinero(sale)}.`, 'origen');
  return { tipo, id: oi, ...o };
}

/** Asiento del préstamo. Sin cuenta, diario o período abierto no se mueve el dinero: nada a medias (como los gastos). */
export async function asentarPrestamo(c: Cliente, a: { ref: string; fecha: string; monto: number; ctaOrigen: number | null; desc: string; entra: boolean; uid: number }) {
  const cxc = await cfgNum('nom_cuenta_cxc_empleados_id', 0, 0, 1e12), did = await cfgNum('diario_movimientos_id', 0, 0, 1e12);
  const diario = did ? await uno<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`, { did }, c) : null;
  if (!cxc || !diario) throw new HttpError(400, 'Falta la cuenta «Cuentas por cobrar a empleados» o el diario de caja y bancos: cárgalos en Contabilidad › Catálogo base.', 'contabilidad');
  if (!a.ctaOrigen) throw new HttpError(400, 'La caja o el banco no tiene cuenta contable: asígnala en Tesorería.', 'origen');
  const per = await periodoDe(a.fecha, c);
  if (per.cerrado) throw new HttpError(400, `El período ${per.nombre} está cerrado: usa una fecha de un período abierto.`, 'fecha');
  const numero = await siguienteNumero(diario.codigo, c), desc = a.desc.slice(0, 250);
  const [debe, haber] = a.entra ? [a.ctaOrigen, cxc] : [cxc, a.ctaOrigen];
  const id = await nuevoAsiento(c, { numero, diario: diario.id, fecha: a.fecha, periodo: per.id, ref: a.ref, desc, monto: a.monto, uid: a.uid },
    [{ cuenta: debe, debe: a.monto, haber: 0, desc }, { cuenta: haber, debe: 0, haber: a.monto, desc }]);
  return id;
}

export async function desembolsar(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina puede desembolsar préstamos.');
  const d = validar(desembolsoSchema, i);
  if (d.fecha > hoyRD()) throw new HttpError(400, 'La fecha del desembolso no puede ser futura.', 'fecha');
  const r = await tx(async (c) => {
    const pr = await leerPrestamo(c, d.id);
    if (pr.estado !== 'aprobado') throw new HttpError(409, 'Solo se desembolsa un préstamo aprobado.', 'estado');
    noEsSuyo(pr, q.uid);
    if (pr.aprobo === q.uid) throw new HttpError(403, 'Lo aprobaste tú: lo desembolsa otra persona (quien autoriza no entrega el dinero).', 'propia');
    const o = await origenDe(c, d.origen, pr.monto);
    const desc = `${pr.tipo === 'avance' ? 'Avance' : 'Préstamo'} #${pr.id} a ${pr.empleado}`;
    const as = await asentarPrestamo(c, { ref: `prestamo:${pr.id}`, fecha: d.fecha, monto: pr.monto, ctaOrigen: o.cta, desc, entra: false, uid: q.uid });
    await mover(c, o.tipo, o.id, -pr.monto, d.fecha, desc, null, q.uid, as);
    await ej(`INSERT INTO nomina.prestamo_movimientos (prestamo_id, tipo, fecha, monto, origen_tipo, origen_id, asiento_id, creado_por)
      VALUES (:id, 'desembolso', :f, :m, :ot, :oi, :a, :u)`, { id: pr.id, f: d.fecha, m: pr.monto, ot: o.tipo, oi: o.id, a: as, u: q.uid }, c);
    // Si se desembolsa tarde, la tabla empieza en la quincena siguiente al desembolso: nunca se cobra hacia atrás
    const desde = quincenaDe(d.fecha), primera = await uno<{ q: string }>(`SELECT to_char(min(quincena), 'YYYY-MM-DD') AS q FROM nomina.prestamo_cuotas WHERE prestamo_id = :id`, { id: pr.id }, c);
    if (primera?.q && primera.q <= desde) await correrTabla(c, pr.id, primera.q, desde);
    await ej(`UPDATE nomina.prestamos SET estado = 'activo' WHERE id = :id`, { id: pr.id }, c);
    return { pr, o };
  });
  await registrarLog(q.uid, 'desembolsar_prestamo', M, `Desembolsó ${dinero(r.pr.monto)} a ${r.pr.empleado} desde ${r.o.nombre}`, p, { referencia: r.pr.id });
  return { mensaje: `Desembolso registrado: salió de «${r.o.nombre}» y se creó su asiento.` };
}

/** Mueve toda la tabla para que la primera cuota caiga en la quincena siguiente a `desde`. */
async function correrTabla(c: Cliente, id: number, primera: string, desde: string) {
  const idx = (x: string) => (Number(x.slice(0, 4)) * 12 + Number(x.slice(5, 7))) * 2 + (x.endsWith('16') ? 1 : 0);
  const pasos = idx(desde) - idx(primera) + 1;
  const filas = await sel<{ numero: number; q: string }>(`SELECT numero, to_char(quincena, 'YYYY-MM-DD') AS q FROM nomina.prestamo_cuotas WHERE prestamo_id = :id`, { id }, c);
  for (const f of filas) await ej(`UPDATE nomina.prestamo_cuotas SET quincena = :q WHERE prestamo_id = :id AND numero = :n`, { q: sumarQuincenas(f.q, pasos), id, n: f.numero }, c);
  await ej(`UPDATE nomina.prestamos SET primera = (SELECT min(quincena) FROM nomina.prestamo_cuotas WHERE prestamo_id = :id) WHERE id = :id`, { id }, c);
}

/** Abono fuera de nómina (o «Saldar» con el saldo completo): baja las últimas cuotas primero. */
export async function abonar(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina puede registrar abonos.');
  const d = validar(abonoSchema, i);
  if (d.fecha > hoyRD()) throw new HttpError(400, 'La fecha del abono no puede ser futura.', 'fecha');
  const r = await tx(async (c) => {
    const pr = await leerPrestamo(c, d.id);
    if (pr.estado !== 'activo') throw new HttpError(409, 'Solo se abona a un préstamo activo.', 'estado');
    noEsSuyo(pr, q.uid);
    if (d.monto > pr.saldo + 0.004) throw new HttpError(400, `El abono (${dinero(d.monto)}) es mayor que el saldo (${dinero(pr.saldo)}).`, 'monto');
    const o = await origenDe(c, d.origen, 0);
    const desc = `Abono al ${pr.tipo === 'avance' ? 'avance' : 'préstamo'} #${pr.id} de ${pr.empleado}`;
    const as = await asentarPrestamo(c, { ref: `prestamo:${pr.id}`, fecha: d.fecha, monto: d.monto, ctaOrigen: o.cta, desc, entra: true, uid: q.uid });
    await mover(c, o.tipo, o.id, d.monto, d.fecha, desc, null, q.uid, as);
    await ej(`INSERT INTO nomina.prestamo_movimientos (prestamo_id, tipo, fecha, monto, origen_tipo, origen_id, asiento_id, nota, creado_por)
      VALUES (:id, 'abono', :f, :m, :ot, :oi, :a, :n, :u)`, { id: pr.id, f: d.fecha, m: d.monto, ot: o.tipo, oi: o.id, a: as, n: d.nota, u: q.uid }, c);
    let resta = d.monto;
    const pend = await sel<{ numero: number; falta: number }>(`SELECT numero, (monto - cobrado)::float AS falta FROM nomina.prestamo_cuotas
      WHERE prestamo_id = :id AND estado <> 'cobrada' ORDER BY quincena DESC`, { id: pr.id }, c);
    for (const k of pend) {
      if (resta <= 0.004) break;
      const baja = resta + 0.004 >= k.falta ? k.falta : r2(resta);
      resta = r2(resta - baja);
      // Cuota cubierta del todo: se quita (o, si ya tenía algo cobrado, queda cobrada con eso); si no, baja su monto
      const k2 = { id: pr.id, n: k.numero, b: baja };
      if (baja + 0.004 >= k.falta) {
        await ej(`DELETE FROM nomina.prestamo_cuotas WHERE prestamo_id = :id AND numero = :n AND cobrado = 0`, k2, c);
        await ej(`UPDATE nomina.prestamo_cuotas SET monto = cobrado, estado = 'cobrada' WHERE prestamo_id = :id AND numero = :n`, k2, c);
      } else await ej(`UPDATE nomina.prestamo_cuotas SET monto = monto - :b WHERE prestamo_id = :id AND numero = :n`, k2, c);
    }
    const saldo = r2(pr.saldo - d.monto);
    await ej(`UPDATE nomina.prestamos SET saldo = :s::numeric, estado = CASE WHEN :s::numeric <= 0 THEN 'saldado' ELSE estado END WHERE id = :id`, { s: saldo, id: pr.id }, c);
    return { pr, o, saldo };
  });
  await registrarLog(q.uid, 'abonar_prestamo', M, `Abono de ${dinero(d.monto)} al préstamo #${r.pr.id} de ${r.pr.empleado} en ${r.o.nombre}`, p, { referencia: r.pr.id });
  const fin = r.saldo <= 0 ? ' El préstamo quedó saldado.' : ` Queda ${dinero(r.saldo)}.`;
  return { mensaje: `Abono registrado en «${r.o.nombre}».${fin}` };
}
