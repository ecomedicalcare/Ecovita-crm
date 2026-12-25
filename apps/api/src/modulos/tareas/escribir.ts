import { CATEGORIAS_TAREA, tareaSchema } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { equipo, err, fila, log, obtener, superadmin, type Quien } from './comun';

/**
 * Escrituras de Tareas (mismas reglas del CRM). Repetir: al completar nace la siguiente (una sola vez aunque se reabra y
 * se vuelva a completar). Papelera lógica con «Deshacer». Todo queda en la bitácora.
 */
type In = Record<string, unknown>;
const fecha = (v: unknown) => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null; };
const hora = (v: unknown) => { const s = String(v ?? '').slice(0, 5); return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? `${s}:00` : null; };
const duracion = (v: unknown) => (v == null || v === '' ? null : Math.max(15, Math.min(720, Math.round(Number(v) / 5) * 5)) || null);
const texto = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

function siguiente(f: string, rep: string): string | null {
  const d = new Date(`${f}T00:00:00Z`);
  if (rep === 'diaria') d.setUTCDate(d.getUTCDate() + 1);
  else if (rep === 'semanal') d.setUTCDate(d.getUTCDate() + 7);
  else if (rep === 'mensual') { const dia = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); }
  else return null;
  return d.toISOString().slice(0, 10);
}

export async function guardar(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0;
  // La misma regla que la pantalla (tareaSchema de shared): título y fecha con su mensaje
  const base = tareaSchema.pick({ titulo: true, fecha: true }).safeParse({ titulo: String(i.titulo ?? ''), fecha: String(i.fecha ?? '') });
  if (!base.success) throw err(base.error.issues[0]?.message ?? 'Revisa la tarea.', 422);
  const titulo = texto(i.titulo, 200), f = fecha(i.fecha);
  if (!titulo || !f) throw err('Elige una fecha válida.', 422);
  const v = {
    titulo, f, h: hora(i.hora), dur: duracion(i.duracion), desc: texto(i.descripcion, 4000) || null,
    pri: ['baja', 'normal', 'alta'].includes(String(i.prioridad)) ? String(i.prioridad) : 'normal',
    cat: (CATEGORIAS_TAREA as readonly string[]).includes(String(i.categoria)) ? String(i.categoria) : 'general',
    rep: ['no', 'diaria', 'semanal', 'mensual'].includes(String(i.repetir)) ? String(i.repetir) : 'no',
    comp: i.compartida === true, pac: Number(i.paciente_id) || null, cita: Number(i.cita_id) || null, asig: Number(i.asignado_a) || null,
  };
  if (v.pac && !(await uno('SELECT 1 FROM clinico.pacientes WHERE id = :id AND deleted_at IS NULL', { id: v.pac }))) v.pac = null;
  if (v.asig && !(await uno('SELECT 1 FROM seguridad.usuarios WHERE id = :id AND deleted_at IS NULL', { id: v.asig }))) v.asig = null;
  const params = { ...v, u: q.uid };
  if (id) {
    const t = await obtener(id, q);
    if (Number(t.creado_por) !== q.uid && !superadmin(q)) throw err('Solo quien creó la tarea (o el superadmin) puede editarla.', 403, 'sin_permiso');
    await ej(`UPDATE agenda.tareas SET titulo = :titulo, descripcion = :desc, fecha = :f, hora = :h, duracion = coalesce(:dur, duracion), prioridad = :pri, categoria = :cat,
        repetir = :rep, compartida = :comp, paciente_id = :pac, cita_id = :cita, asignado_a = :asig, actualizado_en = now() WHERE id = :id`, { ...params, id });
    await log(q, 'editar_tarea', `Tarea #${id} «${titulo}» (${f})`, p, id);
    return { ok: true as const, tarea: fila(q, await obtener(id)), msg: 'Tarea actualizada.' };
  }
  const nuevo = Number((await uno<{ id: number }>(`INSERT INTO agenda.tareas (titulo, descripcion, fecha, hora, duracion, prioridad, categoria, repetir, compartida, completada,
      paciente_id, cita_id, asignado_a, creado_por, creado_en) VALUES (:titulo, :desc, :f, :h, coalesce(:dur, 30), :pri, :cat, :rep, :comp, false, :pac, :cita, :asig, :u, now()) RETURNING id`, params))!.id);
  await log(q, 'crear_tarea', `Tarea #${nuevo} «${titulo}» (${f})`, p, nuevo);
  return { ok: true as const, tarea: fila(q, await obtener(nuevo)), msg: 'Tarea creada.' };
}

export async function completar(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0;
  const r = await tx(async (c) => {
    const t = await uno<Record<string, unknown>>(`SELECT *, to_char(fecha, 'YYYY-MM-DD') AS f FROM agenda.tareas WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!t) throw err('La tarea ya no existe.', 404, 'no_encontrado');
    const mia = Number(t.creado_por) === q.uid;
    if (!(mia || superadmin(q) || equipo(q) || Number(t.asignado_a) === q.uid || t.compartida)) throw err('Esta tarea no es tuya.', 403, 'sin_permiso');
    const hecha = typeof i.completada === 'boolean' ? i.completada : !t.completada;
    await ej(`UPDATE agenda.tareas SET completada = :h, completada_en = CASE WHEN (:h)::boolean THEN now() END, completada_por = CASE WHEN (:h)::boolean THEN (:u)::bigint END, actualizado_en = now() WHERE id = :id`, { h: hecha, u: q.uid, id }, c);
    let sig: number | null = null;
    const prox = hecha ? siguiente(String(t.f), String(t.repetir ?? 'no')) : null;
    if (prox && !(await uno(`SELECT 1 FROM agenda.tareas WHERE deleted_at IS NULL AND titulo = :t AND fecha = :f AND creado_por = :c AND repetir = :r`, { t: t.titulo, f: prox, c: t.creado_por, r: t.repetir }, c))) {
      sig = Number((await uno<{ id: number }>(`INSERT INTO agenda.tareas (titulo, descripcion, fecha, hora, duracion, prioridad, categoria, repetir, compartida, completada, paciente_id, asignado_a, creado_por, creado_en)
          SELECT titulo, descripcion, :f, hora, duracion, prioridad, categoria, repetir, compartida, false, paciente_id, asignado_a, creado_por, now() FROM agenda.tareas WHERE id = :id RETURNING id`, { f: prox, id }, c))!.id);
    }
    return { hecha, sig, titulo: String(t.titulo) };
  });
  await log(q, r.hecha ? 'completar_tarea' : 'reabrir_tarea', `Tarea #${id} «${r.titulo}»`, p, id);
  return { ok: true as const, tarea: fila(q, await obtener(id)), siguiente: r.sig ? fila(q, await obtener(r.sig)) : null,
    msg: r.hecha ? `Tarea completada${r.sig ? ' · se creó la siguiente' : ''}.` : 'Tarea reabierta.' };
}

/** Arrastrar en el calendario: fecha, hora (o sin hora) y, al estirar, la duración. */
export async function mover(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0, f = fecha(i.fecha);
  if (!f) throw err('Fecha no válida.', 422);
  const t = await obtener(id, q);
  if (Number(t.creado_por) !== q.uid && !superadmin(q) && !equipo(q) && Number(t.asignado_a) !== q.uid) throw err('No puedes mover esta tarea.', 403, 'sin_permiso');
  const conHora = Object.prototype.hasOwnProperty.call(i, 'hora');
  const dur = duracion(i.duracion);
  await ej(`UPDATE agenda.tareas SET fecha = :f${conHora ? ', hora = :h' : ''}, duracion = coalesce(:dur, duracion), actualizado_en = now() WHERE id = :id`, { f, h: hora(i.hora), dur, id });
  await log(q, 'mover_tarea', `Tarea #${id} → ${f}${conHora ? ` ${hora(i.hora)?.slice(0, 5) ?? 'sin hora'}` : ''}${dur ? ` (${dur} min)` : ''}`, p, id);
  return { ok: true as const, tarea: fila(q, await obtener(id)), msg: dur && !conHora ? 'Duración actualizada.' : 'Tarea movida.' };
}

export async function renombrar(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0, titulo = texto(i.titulo, 200);
  if (!titulo) throw err('Escribe un título para la tarea.', 422);
  const t = await obtener(id, q);
  if (Number(t.creado_por) !== q.uid && !superadmin(q)) throw err('Solo quien creó la tarea (o el superadmin) puede cambiarle el nombre.', 403, 'sin_permiso');
  await ej('UPDATE agenda.tareas SET titulo = :t, actualizado_en = now() WHERE id = :id', { t: titulo, id });
  await log(q, 'editar_tarea', `Tarea #${id} renombrada «${titulo}»`, p, id);
  return { ok: true as const, tarea: fila(q, await obtener(id)), msg: 'Nombre actualizado.' };
}

export async function eliminar(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0;
  const t = await obtener(id, q);
  if (Number(t.creado_por) !== q.uid && !superadmin(q)) throw err('Solo quien creó la tarea (o el superadmin) puede eliminarla.', 403, 'sin_permiso');
  await ej('UPDATE agenda.tareas SET deleted_at = now(), deleted_by = :u WHERE id = :id', { u: q.uid, id });
  await log(q, 'eliminar_tarea', `Tarea #${id} «${String(t.titulo)}»`, p, id);
  return { ok: true as const, id, msg: 'Tarea enviada a la papelera.' };
}

export async function restaurar(q: Quien, i: In, p: Peticion) {
  const id = Number(i.id) || 0;
  const t = await uno<{ creado_por: number }>('SELECT creado_por FROM agenda.tareas WHERE id = :id', { id });
  if (!t) throw err('La tarea ya no existe.', 404, 'no_encontrado');
  if (Number(t.creado_por) !== q.uid && !superadmin(q)) throw err('No puedes restaurar esta tarea.', 403, 'sin_permiso');
  await ej('UPDATE agenda.tareas SET deleted_at = NULL, deleted_by = NULL WHERE id = :id', { id });
  await log(q, 'restaurar_tarea', `Tarea #${id} restaurada`, p, id);
  return { ok: true as const, tarea: fila(q, await obtener(id)), msg: 'Tarea restaurada.' };
}
