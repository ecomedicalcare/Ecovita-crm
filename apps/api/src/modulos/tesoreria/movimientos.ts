import { MOV_BANCO, MOV_CAJA, signoMov, type MovTes, type MovsTes } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, num, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { asientoMovimiento, diarioMov, validarFecha } from './asiento';
import { T, TURNO_CAJA, VIVO, dinero, err, exigir, r2, s, tipoDe, type Quien } from './comun';
import { leerCuenta } from './cuentas';
import { nuevoAsiento, siguienteNumero } from '../agenda/contab';

/**
 * Movimientos de Tesorería (movimiento_get_lista / movimiento_guardar / movimiento_contabilizar del CRM) y transferencias
 * entre cuentas (nuevo): la caja chica nunca queda en negativo, los períodos cerrados no se tocan y, con contrapartida,
 * cada movimiento lleva su asiento. Saldo corrido en cada fila.
 */
const POR = 30, HOY = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const SIGNO = `CASE WHEN m.tipo IN ('gasto', 'retiro', 'cargo') THEN -1 ELSE 1 END`;

export async function movimientos(q: Quien, sp: URLSearchParams): Promise<MovsTes> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso para ver Tesorería.');
  const t = tipoDe(sp.get('tipo')), id = Number(sp.get('id')) || 0, page = Math.max(1, Number(sp.get('p')) || 1);
  const cuenta = await leerCuenta(t, id);
  if (!cuenta) throw err('Esa cuenta no existe.', 404, 'no_encontrado');
  const total = await num(`SELECT count(*) FROM ${T[t].mov} m WHERE m.${T[t].padre} = :id AND m.deleted_at IS NULL`, { id });
  const items = await sel<MovTes>(`SELECT * FROM (SELECT m.id::int AS id, m.fecha::text AS fecha, m.tipo, m.monto::float AS monto, ${SIGNO} AS signo, coalesce(m.descripcion, '') AS descripcion,
      ${t === 'banco' ? `coalesce(m.referencia, '')` : `''`} AS referencia, ${t === 'caja' ? `coalesce((SELECT c.nombre FROM contabilidad.conceptos c WHERE c.id = m.concepto_id), '')` : `''`} AS concepto,
      m.asiento_id::int AS asiento_id, coalesce((SELECT a.numero FROM contabilidad.asientos a WHERE a.id = m.asiento_id), '') AS asiento,
      (m.origen = 'auto' OR coalesce(m.descripcion, '') ~ '^(Ingreso por cita #|Reversión cita #|Pago de gasto #|Reversión gasto #)') AS auto,
      ${t === 'banco' ? 'coalesce(m.conciliado, false)' : 'false'} AS conciliado,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = m.creado_por), '') AS por,
      (:saldo - coalesce(sum(${SIGNO} * m.monto) OVER (ORDER BY m.fecha DESC, m.id DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0))::float AS saldo
    FROM ${T[t].mov} m WHERE m.${T[t].padre} = :id AND m.deleted_at IS NULL) x ORDER BY x.fecha DESC, x.id DESC LIMIT ${POR} OFFSET :o`, { id, saldo: cuenta.saldo, o: (page - 1) * POR });
  return { cuenta, items, total, page, pages: Math.max(1, Math.ceil(total / POR)) };
}

export async function mover(c: Parameters<typeof uno>[2], t: 'banco' | 'caja', id: number, tipo: string, monto: number, fecha: string, desc: string, extra: { ref?: string; concepto?: number | null; origen?: string }, uid: number) {
  const p = await uno<{ nombre: string; saldo: number; estatus: string }>(`SELECT ${T[t].nombre} AS nombre, coalesce(b.saldo_actual, 0)::float AS saldo, coalesce(b.estatus, 'activo') AS estatus
    FROM ${T[t].tabla} b WHERE b.id = :id AND ${VIVO} FOR UPDATE`, { id }, c);
  if (!p) throw err(`${t === 'banco' ? 'La cuenta de banco' : 'La caja chica'} no existe.`);
  if (p.estatus === 'inactivo') throw err(`«${p.nombre}» está inactiva: reactívala para moverle dinero.`);
  const delta = signoMov(t, tipo) * monto;
  if (t === 'caja' && delta < 0 && p.saldo + delta < -0.004) throw err(`La caja «${p.nombre}» tiene ${dinero(p.saldo)}: no alcanza para ${dinero(monto)}.`);
  const mov = t === 'caja'
    ? await uno<{ id: number }>(`INSERT INTO contabilidad.caja_chica_movimientos (caja_chica_id, tipo, concepto_id, monto, fecha, descripcion, creado_por, creado_en, origen, caja_sesion_id) VALUES (:id, :tipo, :con, :monto, :fecha, :desc, :u, now(), :origen, ${TURNO_CAJA}) RETURNING id::int AS id`,
      { id, tipo, con: extra.concepto ?? null, monto, fecha, desc, u: uid, origen: extra.origen ?? 'manual' }, c)
    : await uno<{ id: number }>(`INSERT INTO contabilidad.banco_movimientos (banco_id, tipo, fecha, monto, descripcion, referencia, conciliado, creado_por, creado_en, origen) VALUES (:id, :tipo, :fecha, :monto, :desc, :ref, false, :u, now(), :origen) RETURNING id::int AS id`,
      { id, tipo, fecha, monto, desc, ref: extra.ref || null, u: uid, origen: extra.origen ?? 'manual' }, c);
  await ej(`UPDATE ${T[t].tabla} SET saldo_actual = coalesce(saldo_actual, 0) + :d WHERE id = :id`, { d: delta, id }, c);
  return { movId: mov!.id, nombre: p.nombre };
}

export async function registrarMov(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para registrar movimientos.');
  const t = tipoDe(i.tipo), id = Number(i.id) || 0, tipo = s(i.mov), monto = r2(Number(i.monto) || 0), contra = Number(i.contrapartida_id) || 0;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : HOY(), desc = s(i.descripcion).trim().slice(0, 250);
  if (!(t === 'caja' ? MOV_CAJA : MOV_BANCO).some(([k]) => k === tipo)) throw err('Tipo de movimiento inválido.');
  if (!(monto > 0)) throw err('El monto debe ser mayor que cero.');
  await validarFecha(fecha);
  const r = await tx(async (c) => {
    const m = await mover(c, t, id, tipo, monto, fecha, desc, { ref: s(i.referencia).trim().slice(0, 120), concepto: Number(i.concepto_id) || null }, q.uid);
    return { ...m, asiento: contra ? await asientoMovimiento(c, t, m.movId, contra, q.uid) : '' };
  });
  await registrarLog(q.uid, 'tes_movimiento', 'tesoreria', `${tipo} de ${dinero(monto)} en «${r.nombre}»${r.asiento ? ` · asiento ${r.asiento}` : ''}`, p, { referencia: id });
  return { mensaje: `Movimiento registrado.${r.asiento ? ` Asiento ${r.asiento} creado.` : ' Sin asiento: usa «Contabilizar» cuando sepas la contrapartida.'}` };
}

export async function contabilizarMov(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para contabilizar.');
  const t = tipoDe(i.tipo), movId = Number(i.mov_id) || 0, contra = Number(i.contrapartida_id) || 0;
  if (!movId || !contra) throw err('Elige la cuenta contrapartida.');
  const n = await tx((c) => asientoMovimiento(c, t, movId, contra, q.uid));
  await registrarLog(q.uid, 'tes_contabilizar', 'tesoreria', `Contabilizó el movimiento de ${t} #${movId} con el asiento ${n}`, p, { referencia: movId });
  return { mensaje: `Asiento ${n} creado.` };
}

/** Transferencia entre dos cuentas (banco ↔ banco, banco ↔ caja): una salida, una entrada y, si las dos tienen cuenta contable, un asiento. */
export async function transferir(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para transferir.');
  const o = { t: tipoDe(i.origen_tipo), id: Number(i.origen_id) || 0 }, d = { t: tipoDe(i.destino_tipo), id: Number(i.destino_id) || 0 };
  const monto = r2(Number(i.monto) || 0), fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : HOY(), nota = s(i.descripcion).trim().slice(0, 200);
  if (o.t === d.t && o.id === d.id) throw err('Elige dos cuentas distintas.');
  if (!(monto > 0)) throw err('El monto debe ser mayor que cero.');
  const per = await validarFecha(fecha);
  const r = await tx(async (c) => {
    const nd = (await uno<{ n: string }>(`SELECT ${T[d.t].nombre} AS n FROM ${T[d.t].tabla} b WHERE b.id = :id`, { id: d.id }, c))?.n ?? '';
    const sal = await mover(c, o.t, o.id, o.t === 'caja' ? 'gasto' : 'retiro', monto, fecha, `Transferencia a «${nd}»${nota ? ` — ${nota}` : ''}`, { origen: 'transferencia' }, q.uid);
    const ent = await mover(c, d.t, d.id, d.t === 'caja' ? 'reposicion' : 'transferencia', monto, fecha, `Transferencia de «${sal.nombre}»${nota ? ` — ${nota}` : ''}`, { origen: 'transferencia' }, q.uid);
    const ctas = await sel<{ t: string; cta: number | null }>(`SELECT 'o' AS t, cuenta_contable_id::int AS cta FROM ${T[o.t].tabla} WHERE id = :o UNION ALL SELECT 'd', cuenta_contable_id::int FROM ${T[d.t].tabla} WHERE id = :d`, { o: o.id, d: d.id }, c);
    const co = ctas.find((x) => x.t === 'o')?.cta, cd = ctas.find((x) => x.t === 'd')?.cta;
    let numero = '', falta = co && cd && co !== cd ? '' : 'falta la cuenta contable de alguna de las dos cuentas';
    if (co && cd && co !== cd) {
      // Auditoría etapa 1 #3: solo la falta del diario se tolera (y se dice); un error de la base aborta todo, no se esconde
      const dia = await diarioMov(c).catch((e) => { if (e instanceof HttpError) { falta = 'falta elegir el «Diario para movimientos» en Contabilidad › Ajustes'; return null; } throw e; });
      if (dia) {
        numero = await siguienteNumero(dia.codigo, c);
        const desc = `Transferencia de «${sal.nombre}» a «${ent.nombre}»${nota ? ` — ${nota}` : ''}`.slice(0, 250);
        const aid = await nuevoAsiento(c, { numero, diario: dia.id, fecha, periodo: per.id, ref: `trf:${o.t}:${sal.movId}`, desc, monto, uid: q.uid }, [{ cuenta: cd, desc, debe: monto, haber: 0 }, { cuenta: co, desc, debe: 0, haber: monto }]);
        await ej(`UPDATE ${T[o.t].mov} SET asiento_id = :aid WHERE id = :m`, { aid, m: sal.movId }, c);
        await ej(`UPDATE ${T[d.t].mov} SET asiento_id = :aid WHERE id = :m`, { aid, m: ent.movId }, c);
      }
    }
    return { de: sal.nombre, a: ent.nombre, numero, falta };
  });
  await registrarLog(q.uid, 'tes_transferencia', 'tesoreria', `Transfirió ${dinero(monto)} de «${r.de}» a «${r.a}»${r.numero ? ` · asiento ${r.numero}` : ` · sin asiento (${r.falta})`}`, p);
  return { mensaje: `Transferencia de ${dinero(monto)} registrada${r.numero ? ` con el asiento ${r.numero}` : ` sin asiento: ${r.falta}`}.`, aviso: r.numero ? '' : r.falta };
}
