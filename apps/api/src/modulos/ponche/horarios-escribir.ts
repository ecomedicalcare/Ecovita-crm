import { asignarTurnoSchema, configPoncheSchema, horasSemana, sedePoncheSchema, turnoSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { duplicado, exigir, idDe, validar, type Quien } from '../nomina/comun';
import { ahoraRD } from './comun';

/** Escrituras de Ponche › Horarios (pon-1): solo con puede_gestionar_ponche y siempre a la bitácora. */
const M = 'ponche';
const exigirPonche = (q: Quien) => exigir(q, 'puede_gestionar_ponche', 'Solo quien gestiona el ponche puede cambiar horarios, sedes y reglas.');

export async function guardarTurno(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const t = validar(turnoSchema, i);
  const r = { n: t.nombre, t: t.tipo, d: JSON.stringify(t.dias), id: t.id ?? 0, u: q.uid };
  try {
    const ok = t.id
      ? await ej(`UPDATE nomina.turnos SET nombre = :n, tipo = :t, dias = :d::jsonb, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL`, r)
      : await ej(`INSERT INTO nomina.turnos (nombre, tipo, dias, creado_por) VALUES (:n, :t, :d::jsonb, :u)`, r);
    if (!ok) throw new HttpError(404, 'Turno no encontrado.', 'no_encontrado');
  } catch (e) { duplicado(e, 'Ya hay un turno con ese nombre.', 'nombre'); }
  await registrarLog(q.uid, 'turno', M, `Turno «${t.nombre}» guardado (${horasSemana(t)} h por semana)`, p, { nuevos: t });
  return { mensaje: 'Turno guardado.' };
}

/** No se borra un turno que alguien tiene: primero se le asigna otro. */
export async function borrarTurno(q: Quien, i: { id?: unknown }, p: Peticion) {
  exigirPonche(q);
  const id = idDe(i.id);
  const usan = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.empleado_turnos WHERE turno_id = :id AND deleted_at IS NULL AND hasta IS NULL`, { id });
  if (usan?.n) throw new HttpError(409, `Este turno lo tienen ${usan.n} persona(s): asígnales otro primero.`, 'en_uso');
  const t = await uno<{ nombre: string }>(`UPDATE nomina.turnos SET deleted_at = now(), deleted_by = :u WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { id, u: q.uid });
  if (!t) throw new HttpError(404, 'Turno no encontrado.', 'no_encontrado');
  await registrarLog(q.uid, 'eliminar', M, `Turno «${t.nombre}» eliminado`, p, { referencia: id });
  return { mensaje: 'Turno eliminado.' };
}

/** Asigna el turno desde una fecha: el anterior termina el día antes; uno que empezaba ese mismo día se reemplaza. */
export async function asignarTurno(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const a = validar(asignarTurnoSchema, i);
  const nombre = await tx(async (c) => {
    const e = await uno<{ nombre: string }>(`SELECT nombres || ' ' || apellidos AS nombre FROM nomina.empleados WHERE id = :e AND estado = 'activo' AND deleted_at IS NULL`, { e: a.empleado_id }, c);
    if (!e) throw new HttpError(404, 'El empleado no está activo.', 'empleado_id');
    const t = await uno<{ nombre: string }>(`SELECT nombre FROM nomina.turnos WHERE id = :t AND deleted_at IS NULL`, { t: a.turno_id }, c);
    if (!t) throw new HttpError(404, 'El turno ya no existe.', 'turno_id');
    if (a.sucursal_id && !(await uno(`SELECT 1 FROM finanzas.sucursales WHERE id = :s AND deleted_at IS NULL AND activo`, { s: a.sucursal_id }, c)))
      throw new HttpError(400, 'La sede ya no existe.', 'sucursal_id');
    const r = { e: a.empleado_id, d: a.desde, u: q.uid };
    if (await uno(`SELECT 1 FROM nomina.empleado_turnos WHERE empleado_id = :e AND deleted_at IS NULL AND desde > :d::date`, r, c))
      throw new HttpError(409, 'Ya tiene un turno que empieza después de esa fecha: elige una fecha posterior.', 'desde');
    await ej(`UPDATE nomina.empleado_turnos SET deleted_at = now(), deleted_by = :u WHERE empleado_id = :e AND deleted_at IS NULL AND desde = :d::date`, r, c);
    await ej(`UPDATE nomina.empleado_turnos SET hasta = :d::date - 1 WHERE empleado_id = :e AND deleted_at IS NULL AND hasta IS NULL`, r, c);
    await ej(`INSERT INTO nomina.empleado_turnos (empleado_id, turno_id, sucursal_id, desde, inicio_ciclo, creado_por)
      VALUES (:e, :t, :s, :d::date, :ic::date, :u)`, { ...r, t: a.turno_id, s: a.sucursal_id, ic: a.inicio_ciclo ?? a.desde }, c);
    return `${e.nombre} → ${t.nombre}`;
  });
  await registrarLog(q.uid, 'asignar_turno', M, `Turno asignado: ${nombre} desde ${a.desde}`, p, { nuevos: a, referencia: a.empleado_id });
  return { mensaje: 'Turno asignado.' };
}

export async function guardarSede(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const s = validar(sedePoncheSchema, i);
  const r = await uno<{ nombre: string }>(`UPDATE finanzas.sucursales SET lat = :la, lng = :lo, radio_m = :r, actualizado_en = now()
    WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { la: s.lat, lo: s.lng, r: s.radio_m, id: s.id });
  if (!r) throw new HttpError(404, 'Sede no encontrada.', 'no_encontrado');
  await registrarLog(q.uid, 'geocerca', M, `Ubicación de la sede «${r.nombre}» guardada (radio de ${s.radio_m} m)`, p, { referencia: s.id });
  return { mensaje: 'Ubicación guardada.' };
}

export async function guardarConfig(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const c = validar(configPoncheSchema, i);
  await ej(`UPDATE nomina.ponche_config SET tolerancia_min = :tolerancia_min, nocturno_desde = :nocturno_desde::time, nocturno_hasta = :nocturno_hasta::time,
    recargo_nocturno = :recargo_nocturno, horas_semana = :horas_semana, horas_tramo1 = :horas_tramo1, recargo_extra1 = :recargo_extra1,
    recargo_extra2 = :recargo_extra2, tope_trimestre = :tope_trimestre, recargo_feriado = :recargo_feriado,
    descontar_tardanzas = :descontar_tardanzas, rebote_min = :rebote_min, actualizado_por = :u, actualizado_en = now()
    WHERE id = 1`, { ...c, u: q.uid });
  await registrarLog(q.uid, 'reglas', M, 'Reglas del ponche guardadas', p, { nuevos: c });
  return { mensaje: 'Reglas guardadas.' };
}

/**
 * BTN-004: «Quitar turno». Si tiene uno que empieza después de hoy, se borra ese y vuelve a regir el de antes sin fecha de
 * fin. Si no, el vigente termina hoy (o se borra si empieza hoy o después), así las marcas de hoy conservan su turno.
 */
export async function quitarTurno(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const e = idDe((i as { empleado_id?: unknown } | null)?.empleado_id, 'empleado_id');
  const hoy = ahoraRD().fecha;
  const r = { e, h: hoy, u: q.uid };
  const mensaje = await tx(async (c) => {
    const fut = await uno<{ desde: string }>(`SELECT to_char(min(desde), 'YYYY-MM-DD') AS desde FROM nomina.empleado_turnos
      WHERE empleado_id = :e AND deleted_at IS NULL AND desde > :h::date`, r, c);
    if (fut?.desde) {
      await ej(`UPDATE nomina.empleado_turnos SET deleted_at = now(), deleted_by = :u WHERE empleado_id = :e AND deleted_at IS NULL AND desde > :h::date`, r, c);
      await ej(`UPDATE nomina.empleado_turnos SET hasta = NULL WHERE empleado_id = :e AND deleted_at IS NULL AND hasta = :f::date - 1`, { ...r, f: fut.desde }, c);
      return 'Se quitó el turno que iba a empezar; sigue con el de hoy.';
    }
    const n = await ej(`UPDATE nomina.empleado_turnos SET deleted_at = now(), deleted_by = :u WHERE empleado_id = :e AND deleted_at IS NULL AND desde >= :h::date`, r, c);
    const m = await ej(`UPDATE nomina.empleado_turnos SET hasta = :h::date WHERE empleado_id = :e AND deleted_at IS NULL AND (hasta IS NULL OR hasta > :h::date)`, r, c);
    if (!n && !m) throw new HttpError(404, 'No tiene un turno que quitar.', 'empleado_id');
    return n ? 'Turno quitado.' : 'El turno termina hoy; desde mañana queda sin turno.';
  });
  await registrarLog(q.uid, 'quitar_turno', M, `Turno quitado: empleado ${e}. ${mensaje}`, p, { referencia: e });
  return { mensaje };
}
