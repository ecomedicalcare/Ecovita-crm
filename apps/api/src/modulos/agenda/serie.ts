import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { duraciones, err, esFecha, exigir, log, puede, sumarDias, type Quien } from './comun';
import { candadoDia, conflicto, revisarHorario, SQL_DUR } from './disponibilidad';

/**
 * ag-1d · citas repetidas (cada N días o semanas, N veces o hasta una fecha). Cada repetición es su PROPIA cita (una cita =
 * una factura); la serie solo las une. Antes de crearlas se ven las que chocan o caen fuera de horario: esas no se crean y
 * se dicen. Después se cancela o se mueve «esta y las siguientes» (solo las pendientes o confirmadas sin cobrar).
 */
type In = Record<string, unknown>;
export type Regla = { cada: number; unidad: 'dias' | 'semanas'; veces: number | null; hasta: string | null };
const CITA = `nombre, paciente_nombre, paciente_apellido, estudio, item_id, costo_original, descuento_tipo, descuento_valor, descuento_motivo, costo_final, email, telefono,
  cedula_pasaporte, direccion, medico_id, paciente_id, notas, origen, fecha_nacimiento, sexo, nacionalidad, duracion_manual, urgente, descuento_por, ars_id, ars_afiliado,
  ars_autorizacion, ars_plan, cobertura, serie_id`;
const EST = 'item_id, estudio, costo, medico_id, duracion_minutos, orden, costo_bruto, descuento_tipo, descuento_valor, cobertura, recurso_id';
const MAX = 52;

export function reglaDe(v: unknown): Regla | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as In, cada = Math.trunc(Number(r.cada)), veces = Math.trunc(Number(r.veces)) || null, hasta = typeof r.hasta === 'string' && esFecha(r.hasta) ? r.hasta : null;
  if (!(cada >= 1 && cada <= 12)) throw err('Repetir: «cada» va de 1 a 12.', 422, 'validacion');
  if (!veces && !hasta) throw err('Repetir: di cuántas veces o hasta qué fecha.', 422, 'validacion');
  if (veces && !(veces >= 2 && veces <= MAX)) throw err(`Repetir: de 2 a ${MAX} veces.`, 422, 'validacion');
  return { cada, unidad: r.unidad === 'dias' ? 'dias' : 'semanas', veces, hasta };
}

/** Fechas de las repeticiones (sin la primera): como máximo 52 y un año. */
export function fechasDe(primera: string, r: Regla): string[] {
  const paso = r.cada * (r.unidad === 'semanas' ? 7 : 1), tope = sumarDias(primera, 366), out: string[] = [];
  for (let f = sumarDias(primera, paso); out.length < MAX - 1; f = sumarDias(f, paso)) {
    if (r.veces && out.length >= r.veces - 1) break;
    if ((r.hasta && f > r.hasta) || f > tope) break;
    out.push(f);
  }
  return out;
}

type Fila = { fecha: string; ok: boolean; motivo: string };
/** Revisa cada fecha a la misma hora: choque (médico, sala o equipo) o fuera de horario (feriado, ausencia…). */
async function revisar(fechas: string[], hora: string, dur: number, meds: (number | null)[], recs: number[], excluir: number | null): Promise<Fila[]> {
  const out: Fila[] = [];
  for (const f of fechas) {
    const ini = `${f} ${hora}:00`, ch = await conflicto(ini, dur, meds, excluir, undefined, recs), fuera = ch ? null : await revisarHorario(ini, dur, meds);
    out.push({ fecha: f, ok: !ch && !fuera, motivo: ch ? (ch.recurso ? `${ch.recurso} ocupado (${ch.nombre})` : `Ocupado (${ch.nombre})`) : fuera ?? 'Libre' });
  }
  return out;
}

/** Vista previa del modal: las fechas y cuáles se pueden agendar. */
export async function previaSerie(q: Quien, i: In) {
  exigir(puede(q, 'puede_crear_citas'), 'No tienes permiso para crear citas.');
  const r = reglaDe(i.repetir), fecha = String(i.fecha ?? ''), hora = String(i.hora ?? '');
  if (!r || !esFecha(fecha) || !/^\d{2}:\d{2}$/.test(hora)) throw err('Elige la fecha, la hora y cómo se repite.', 422, 'validacion');
  const dur = Math.max(5, Math.min(480, Number(i.duracion) || 30)), med = Number(i.medico_id) || null;
  const recs = String(i.recursos ?? '').split(',').map(Number).filter((x) => x > 0);
  return { fechas: await revisar(fechasDe(fecha, r), hora, dur, [med], recs, null) };
}

/** Tras crear la primera cita: la serie y una cita por fecha libre (las que chocan no se crean y se devuelven). */
export async function crearSerie(q: Quien, citaId: number, r: Regla, p: Peticion) {
  const d = await duraciones();
  const c0 = (await uno<{ f: string; h: string; dur: number; med: number | null }>(`SELECT to_char(c.fecha, 'YYYY-MM-DD') AS f, to_char(c.fecha, 'HH24:MI') AS h,
      (${SQL_DUR})::int AS dur, c.medico_id::int AS med FROM agenda.citas c WHERE c.id = :id`, { id: citaId, extra: d.extra, glob: d.duracion }))!;
  const meds = [c0.med, ...(await sel<{ m: number }>('SELECT DISTINCT medico_id::int AS m FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL AND medico_id IS NOT NULL', { id: citaId })).map((x) => x.m)];
  const recs = (await sel<{ r: number }>('SELECT recurso_id::int AS r FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL AND recurso_id IS NOT NULL', { id: citaId })).map((x) => x.r);
  const sid = (await uno<{ id: number }>(`INSERT INTO agenda.cita_series (cada, unidad, veces, hasta, creado_por) VALUES (:c, :u, :v, :h::date, :uid) RETURNING id::int AS id`,
    { c: r.cada, u: r.unidad, v: r.veces, h: r.hasta, uid: q.uid }))!.id;
  await ej('UPDATE agenda.citas SET serie_id = :s, serie_n = 1 WHERE id = :id', { s: sid, id: citaId });
  const creadas: number[] = [], omitidas: Fila[] = [];
  let n = 1;
  for (const f of fechasDe(c0.f, r)) {
    const ini = `${f} ${c0.h}:00`;
    const nuevo = await tx(async (c) => {
      await candadoDia(c, ini);
      const ch = await conflicto(ini, c0.dur, meds, null, c, recs), fuera = ch ? null : await revisarHorario(ini, c0.dur, meds);
      if (ch || fuera) { omitidas.push({ fecha: f, ok: false, motivo: ch ? (ch.recurso ? `${ch.recurso} ocupado` : `Ocupado (${ch.nombre})`) : fuera! }); return 0; }
      const id = (await uno<{ id: number }>(`INSERT INTO agenda.citas (${CITA}, fecha, estado, fecha_registro, serie_n, canal, creado_por)
          SELECT ${CITA}, :ini::timestamp, 'pendiente', now(), :n, 'serie', :u FROM agenda.citas WHERE id = :id RETURNING id::int AS id`, { ini, n: n + 1, id: citaId, u: q.uid || null }, c))!.id;
      await ej(`INSERT INTO agenda.cita_estudios (cita_id, ${EST}, creado_en) SELECT :nuevo, ${EST}, now() FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL`, { nuevo: id, id: citaId }, c);
      await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, 'crear', 'pendiente', :t, now())`,
        { c: id, u: q.uid, t: `Repetición ${n + 1} de la serie de la cita #${citaId}` }, c);
      return id;
    });
    if (nuevo) { creadas.push(nuevo); n++; }
  }
  await log(q, 'crear_serie', `Serie #${sid} de la cita #${citaId}: ${creadas.length} repeticiones${omitidas.length ? `, ${omitidas.length} omitidas` : ''}`, p, citaId);
  return { serie: sid, creadas: creadas.length, omitidas };
}

/** Cancelar o mover «esta y las siguientes» de la serie (solo las pendientes o confirmadas sin cobrar ni factura). */
export async function accionSerie(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0, accion = i.accion === 'mover' ? 'mover' : 'cancelar';
  exigir(puede(q, accion === 'mover' ? 'puede_editar_citas' : 'puede_cambiar_estado'), 'No tienes permiso para esta acción.');
  const c0 = await uno<{ s: number | null; f: string; h: string }>(`SELECT serie_id::int AS s, to_char(fecha, 'YYYY-MM-DD') AS f, to_char(fecha, 'HH24:MI') AS h
    FROM agenda.citas WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!c0?.s) throw err('Esta cita no es parte de una serie.', 404, 'no_encontrado');
  const lista = await sel<{ id: number; f: string }>(`SELECT id::int AS id, to_char(fecha, 'YYYY-MM-DD HH24:MI') AS f FROM agenda.citas WHERE serie_id = :s AND deleted_at IS NULL
      AND fecha >= (SELECT fecha FROM agenda.citas WHERE id = :id) AND estado IN ('pendiente', 'confirmada') AND pagado_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM ventas.documentos v WHERE v.cita_id = agenda.citas.id AND v.estado <> 'anulada' AND v.deleted_at IS NULL) ORDER BY fecha`, { s: c0.s, id });
  if (accion === 'cancelar') {
    for (const x of lista) await tx(async (c) => {
      await ej(`UPDATE agenda.citas SET estado = 'cancelada', fecha_actualizacion = now() WHERE id = :id AND estado IN ('pendiente', 'confirmada')`, { id: x.id }, c);
      await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, estado_nuevo, comentario, fecha_cambio) VALUES (:c, :u, 'cambiar_estado', 'cancelada', 'Serie: esta y las siguientes', now())`, { c: x.id, u: q.uid }, c);
    });
    await log(q, 'cancelar_serie', `Serie #${c0.s}: ${lista.length} citas canceladas desde la #${id}`, p, id);
    return { ok: true as const, msg: `${lista.length} cita${lista.length === 1 ? '' : 's'} cancelada${lista.length === 1 ? '' : 's'}.` };
  }
  // Mover: la misma diferencia (días y hora) a cada una; las que chocan no se mueven y se dicen
  const fecha = String(i.fecha ?? ''), hora = String(i.hora ?? '');
  if (!esFecha(fecha) || !/^\d{2}:\d{2}$/.test(hora)) throw err('Elige la nueva fecha y hora.', 422, 'validacion');
  const dias = Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${c0.f}T00:00:00Z`)) / 864e5), d = await duraciones();
  let movidas = 0;
  const omitidas: string[] = [];
  for (const x of lista) {
    const ini = `${sumarDias(x.f.slice(0, 10), dias)} ${hora}:00`;
    const ok = await tx(async (c) => {
      await candadoDia(c, ini);
      const k = (await uno<{ dur: number; med: number | null }>(`SELECT (${SQL_DUR})::int AS dur, c.medico_id::int AS med FROM agenda.citas c WHERE c.id = :id`, { id: x.id, extra: d.extra, glob: d.duracion }, c))!;
      const recs = (await sel<{ r: number }>('SELECT recurso_id::int AS r FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL AND recurso_id IS NOT NULL', { id: x.id }, c)).map((y) => y.r);
      if ((await conflicto(ini, k.dur, [k.med], x.id, c, recs)) || (await revisarHorario(ini, k.dur, [k.med]))) return false;
      await ej('UPDATE agenda.citas SET fecha = :f, fecha_actualizacion = now() WHERE id = :id', { f: ini, id: x.id }, c);
      await ej(`INSERT INTO agenda.historial_citas (cita_id, usuario_id, accion, comentario, fecha_cambio) VALUES (:c, :u, 'mover', :t, now())`, { c: x.id, u: q.uid, t: `Serie: ${x.f} → ${ini.slice(0, 16)}` }, c);
      return true;
    });
    if (ok) movidas++; else omitidas.push(x.f.slice(0, 10));
  }
  await log(q, 'mover_serie', `Serie #${c0.s}: ${movidas} citas movidas desde la #${id}`, p, id);
  return { ok: true as const, msg: `${movidas} cita${movidas === 1 ? '' : 's'} movida${movidas === 1 ? '' : 's'}.${omitidas.length ? ` No se movieron (ocupado o fuera de horario): ${omitidas.join(', ')}.` : ''}`, omitidas };
}
