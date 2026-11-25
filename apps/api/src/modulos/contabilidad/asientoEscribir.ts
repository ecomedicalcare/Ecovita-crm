import { origenAsiento } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgTexto } from '../acceso/config';
import { periodoDe, revertirAsiento, siguienteNumero } from '../agenda/contab';
import { registrarLog } from '../perfil/registro';
import { dinero, err, exigir, s, type Quien } from '../tesoreria/comun';

/**
 * Asientos manuales (fin-8a; asiento_guardar / confirmar / cancelar / eliminar del CRM, con sus correcciones): al menos
 * 2 líneas, cada una con Debe O Haber, cuadre al centavo recalculado desde las líneas, cuentas activas que permiten
 * movimiento, diario válido, período de la fecha abierto (y existente si «Exigir período» está activo); las referencias
 * del sistema no se usan a mano. Borrador → confirmado; confirmado en período abierto → cancelado; en cerrado → reversa
 * con fecha de hoy. Los automáticos no se cancelan aquí: se deshacen en su origen.
 */
type Lin = { cuenta_id: number; descripcion: string; debe: number; haber: number; centro_costo_id: number | null };

async function validarPeriodo(fecha: string, c?: Cliente) {
  const p = await periodoDe(fecha, c);
  if (p.cerrado) throw err(`El período ${p.nombre || 'de esa fecha'} está cerrado: usa otra fecha o reábrelo en Períodos.`, 409, 'periodo');
  if (p.estado === 'sin_periodo' && (await cfgTexto('contab_exigir_periodo', '0')) === '1') throw err('No hay un período contable que cubra esa fecha: créalo en Períodos.', 409, 'periodo');
  return p;
}

export async function validarCuentas(ids: number[], c?: Cliente) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length) throw err('Todas las líneas requieren una cuenta.');
  const cs = await sel<{ id: number; n: string; activa: boolean; mov: boolean }>(`SELECT id::int AS id, coalesce(codigo, '') || ' — ' || nombre AS n, coalesce(estatus, 'activo') = 'activo' AS activa,
    coalesce(permite_movimiento, true) AS mov FROM contabilidad.cuentas WHERE id = ANY(:u::bigint[]) AND deleted_at IS NULL`, { u }, c);
  for (const x of cs) {
    if (!x.activa) throw err(`La cuenta «${x.n}» está inactiva: elige otra o reactívala.`);
    if (!x.mov) throw err(`La cuenta «${x.n}» es de agrupación: usa una de sus subcuentas.`);
  }
  if (cs.length !== u.length) throw err('Una de las cuentas elegidas ya no existe.');
}

function lineas(i: Record<string, unknown>): { ls: Lin[]; total: number } {
  const crudo = Array.isArray(i.lineas) ? (i.lineas as Record<string, unknown>[]) : [];
  if (crudo.length < 2) throw err('El asiento debe tener al menos 2 líneas (débito y crédito).');
  if (crudo.length > 200) throw err('Máximo 200 líneas por asiento.');
  let cd = 0, ch = 0;
  const ls = crudo.map((l, n) => {
    const d = Math.round((Number(l.debe) || 0) * 100), h = Math.round((Number(l.haber) || 0) * 100);
    if (!Number(l.cuenta_id)) throw err(`La línea ${n + 1} no tiene cuenta.`);
    if (d < 0 || h < 0) throw err('Los montos no pueden ser negativos.');
    if (d > 0 && h > 0) throw err(`La línea ${n + 1} tiene Debe y Haber: cada línea lleva solo uno de los dos.`);
    if (!d && !h) throw err(`La línea ${n + 1} está en cero: ponle monto o quítala.`);
    cd += d; ch += h;
    return { cuenta_id: Number(l.cuenta_id), descripcion: s(l.descripcion).trim().slice(0, 250), debe: d / 100, haber: h / 100, centro_costo_id: Number(l.centro_costo_id) || null };
  });
  if (cd !== ch) throw err(`El asiento no cuadra: Debe ${dinero(cd / 100)} ≠ Haber ${dinero(ch / 100)}.`);
  return { ls, total: cd / 100 };
}

export async function guardarAsiento(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = Number(i.id) || 0, confirmar = i.confirmar === true;
  exigir(q, 'puede_crear_contabilidad', 'No tienes permiso para registrar asientos.');
  if (confirmar) exigir(q, 'puede_editar_contabilidad', 'Confirmar asientos pide «Editar movimientos»: guárdalo como borrador.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s(i.fecha)) ? s(i.fecha) : '', diario = Number(i.diario_id) || 0, ref = s(i.referencia).trim().slice(0, 120);
  const desc = s(i.descripcion).trim().slice(0, 500), concepto = Number(i.concepto_id) || null, centro = Number(i.centro_costo_id) || null;
  if (!diario) throw err('Elige el diario.');
  if (!fecha) throw err('La fecha no es válida.');
  if (desc.length < 3) throw err('Escribe la descripción del asiento.');
  const o = origenAsiento(ref);
  if (o) throw err(`Esa referencia la usa el sistema (${o[1]}). Usa otra.`);
  const { ls, total } = lineas(i);
  await validarCuentas(ls.map((l) => l.cuenta_id));
  const per = await validarPeriodo(fecha);
  const r = await tx(async (c) => {
    const d = await uno<{ codigo: string }>(`SELECT coalesce(nullif(codigo, ''), 'AS') AS codigo FROM contabilidad.diarios WHERE id = :diario AND deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`, { diario }, c);
    if (!d) throw err('El diario elegido no existe o está inactivo.');
    const v = { diario, fecha, concepto, centro, per: per.id, ref: ref || null, desc, total, estado: confirmar ? 'confirmado' : 'borrador', u: q.uid };
    let aid = id, numero = '';
    if (id) {
      const a = await uno<{ estado: string; numero: string }>(`SELECT estado, numero FROM contabilidad.asientos WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
      if (!a) throw err('Ese asiento ya no existe.', 404, 'no_encontrado');
      if (a.estado !== 'borrador') throw err('Solo se editan asientos en borrador.');
      numero = a.numero;
      await ej(`UPDATE contabilidad.asientos SET diario_id = :diario, fecha = :fecha, concepto_id = :concepto, centro_costo_id = :centro, periodo_contable_id = :per, referencia = :ref,
        descripcion = :desc, total_debe = :total, total_haber = :total, estado = :estado WHERE id = :id`, { ...v, id }, c);
      await ej(`DELETE FROM contabilidad.asientos_detalle WHERE asiento_id = :id`, { id }, c);
    } else {
      numero = await siguienteNumero(d.codigo, c);
      aid = (await uno<{ id: number }>(`INSERT INTO contabilidad.asientos (numero, diario_id, fecha, concepto_id, centro_costo_id, periodo_contable_id, referencia, descripcion, total_debe, total_haber, estado, creado_por, creado_en)
        VALUES (:numero, :diario, :fecha, :concepto, :centro, :per, :ref, :desc, :total, :total, :estado, :u, now()) RETURNING id::int AS id`, { ...v, numero }, c))!.id;
    }
    for (const [n, l] of ls.entries()) await ej(`INSERT INTO contabilidad.asientos_detalle (asiento_id, cuenta_id, centro_costo_id, descripcion, debe, haber, orden) VALUES (:aid, :cuenta, :cc, :d, :debe, :haber, :n)`,
      { aid, cuenta: l.cuenta_id, cc: l.centro_costo_id ?? centro, d: l.descripcion || desc.slice(0, 250), debe: l.debe, haber: l.haber, n }, c);
    return { aid, numero };
  });
  await registrarLog(q.uid, id ? 'editar_asiento' : 'crear_asiento', 'contabilidad', `${id ? 'Editó' : 'Registró'} el asiento ${r.numero} por ${dinero(total)}${confirmar ? ' (confirmado)' : ' (borrador)'}`, p, { referencia: r.aid });
  return { id: r.aid, numero: r.numero, mensaje: confirmar ? `Asiento ${r.numero} confirmado.` : `Borrador ${r.numero} guardado: confírmalo cuando esté revisado.` };
}

export async function accionAsiento(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para cambiar asientos.');
  const id = Number(i.id) || 0, a = s(i.accion), motivo = s(i.motivo).trim().slice(0, 200);
  const r = await tx(async (c) => {
    const x = await uno<{ numero: string; estado: string; referencia: string; fecha: string }>(`SELECT coalesce(numero, '') AS numero, estado, coalesce(referencia, '') AS referencia, fecha::text AS fecha
      FROM contabilidad.asientos WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!x) throw err('Ese asiento ya no existe.', 404, 'no_encontrado');
    if (a === 'confirmar') {
      if (x.estado !== 'borrador') throw err('Solo se confirman asientos en borrador.');
      const per = await validarPeriodo(x.fecha, c);
      const t = await uno<{ n: number; d: number; h: number }>(`SELECT count(*)::int AS n, coalesce(sum(round(debe * 100)), 0)::bigint AS d, coalesce(sum(round(haber * 100)), 0)::bigint AS h
        FROM contabilidad.asientos_detalle WHERE asiento_id = :id AND deleted_at IS NULL`, { id }, c);
      if (!t || t.n < 2 || Number(t.d) !== Number(t.h) || !Number(t.d)) throw err('Las líneas no cuadran o faltan: edítalo antes de confirmar.');
      await validarCuentas((await sel<{ c: number }>(`SELECT cuenta_id::int AS c FROM contabilidad.asientos_detalle WHERE asiento_id = :id AND deleted_at IS NULL`, { id }, c)).map((l) => l.c), c);
      await ej(`UPDATE contabilidad.asientos SET estado = 'confirmado', total_debe = :t, total_haber = :t, periodo_contable_id = :per WHERE id = :id`, { t: Number(t.d) / 100, per: per.id, id }, c);
      return `Asiento ${x.numero} confirmado.`;
    }
    if (a === 'eliminar') {
      if (x.estado !== 'borrador') throw err('Solo se eliminan borradores: un confirmado se cancela o se revierte.');
      await ej(`UPDATE contabilidad.asientos SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid }, c);
      return `Borrador ${x.numero} eliminado.`;
    }
    if (a === 'cancelar') {
      const o = origenAsiento(x.referencia);
      if (o) throw err(`Este asiento lo creó el sistema (${o[1]}). ${o[2]}: así el dinero y los documentos vuelven a cuadrar.`);
      if (motivo.length < 4) throw err('Escribe el motivo (mínimo 4 letras).');
      if (x.estado === 'borrador') { await ej(`UPDATE contabilidad.asientos SET estado = 'cancelado', descripcion = coalesce(descripcion, '') || :n WHERE id = :id`, { n: ` [CANCELADO: ${motivo}]`, id }, c); return `Borrador ${x.numero} cancelado.`; }
      const rv = await revertirAsiento(c, id, motivo, q.uid);
      if (!rv) throw err('El asiento no se puede cancelar.');
      return rv.como === 'revertido' ? `El período estaba cerrado: se creó la reversa ${rv.numero} con fecha de hoy.` : `Asiento ${x.numero} cancelado.`;
    }
    throw err('Acción no reconocida.');
  });
  await registrarLog(q.uid, `asiento_${a}`, 'contabilidad', `${r}${motivo ? ` Motivo: ${motivo}` : ''}`, p, { referencia: id });
  return { mensaje: r };
}
