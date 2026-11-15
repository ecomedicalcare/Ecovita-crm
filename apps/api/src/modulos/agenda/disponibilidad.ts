import { sel, uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { duraciones, esFecha, hoyRd, ahoraRd, sumarDias } from './comun';

/**
 * Disponibilidad (agCalcularDisponibilidad · hayConflictoHorario · huecos · primer_hueco del CRM): horario del día,
 * feriados (los de medio día recortan el cierre), pausa, horario del médico, tope de citas del día y choques.
 * Corrección: el CRM chocaba con CUALQUIER cita del día (aunque fuera de otro médico); aquí choca con las del mismo
 * médico, o con todas si una de las dos no tiene médico. Canceladas y «no se presentó» no ocupan lugar.
 */
const min = (h: string) => { const [a = 0, b = 0] = h.slice(0, 5).split(':').map(Number); return a * 60 + b; };
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const diaIso = (f: string) => ((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Duración (min) de cada cita en SQL: la fijada, la de sus estudios (mayor + extra por adicional), la de su ítem o la global. */
export const SQL_DUR = `coalesce(nullif(c.duracion_manual, 0),
  (SELECT max(e.duracion_minutos) + :extra * (count(*) - 1) FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL AND e.duracion_minutos > 0),
  (SELECT nullif(i.duracion_minutos, 0) FROM finanzas.items i WHERE i.id = c.item_id), :glob)`;

export interface Choque { id: number; nombre: string; fecha: string }
/** ¿Choca [inicio, inicio + duración) con otra cita viva? */
export async function conflicto(inicio: string, dur: number, medico: number | null, excluir: number | null, q?: Cliente): Promise<Choque | null> {
  const d = await duraciones();
  return (await uno<Choque>(
    `SELECT c.id, c.nombre, to_char(c.fecha, 'YYYY-MM-DD HH24:MI') AS fecha FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado NOT IN ('cancelada','no_show') AND c.fecha::date = :ini::timestamp::date AND c.id <> :ex
        AND (:med::bigint IS NULL OR c.medico_id IS NULL OR c.medico_id = :med)
        AND c.fecha < :ini::timestamp + make_interval(mins => (:dur)::int) AND c.fecha + make_interval(mins => (${SQL_DUR})::int) > :ini::timestamp
      ORDER BY c.fecha LIMIT 1`, { ini: inicio, dur, med: medico, ex: excluir ?? 0, extra: d.extra, glob: d.duracion }, q)) ?? null;
}

/** Ventana del día: horario de la clínica, feriado, médico y tope. */
async function ventana(fecha: string, medico: number | null) {
  const h = await uno<Record<string, unknown>>(`SELECT activo, to_char(hora_inicio,'HH24:MI') AS i, to_char(hora_fin,'HH24:MI') AS f, to_char(pausa_inicio,'HH24:MI') AS pi,
      to_char(pausa_fin,'HH24:MI') AS pf, max_citas_dia FROM sistema.horarios_atencion WHERE dia_semana = :d AND deleted_at IS NULL ORDER BY id LIMIT 1`, { d: diaIso(fecha) });
  // Sin horario configurado: 7:00–19:00 (el CRM no atendía; aquí nunca se bloquea por datos faltantes, como en sus vistas)
  if (h && !h.activo) return { error: 'La clínica no atiende ese día' };
  let ini = (h?.i as string) ?? '07:00', fin = (h?.f as string) ?? '19:00';
  const fest = await uno<{ nombre: string; cierre: string | null }>(`SELECT nombre, to_char(hora_cierre,'HH24:MI') AS cierre FROM sistema.dias_festivos
      WHERE fecha = :f AND activo AND deleted_at IS NULL LIMIT 1`, { f: fecha });
  if (fest && !fest.cierre) return { error: `Día feriado: ${fest.nombre}` };
  if (fest?.cierre && min(fest.cierre) < min(fin)) fin = fest.cierre;
  if (medico) {
    const mh = await uno<{ i: string; f: string }>(`SELECT to_char(min(hora_inicio),'HH24:MI') AS i, to_char(max(hora_fin),'HH24:MI') AS f FROM clinico.medico_horarios
        WHERE medico_id = :m AND dia_semana = :d AND activo`, { m: medico, d: diaIso(fecha) });
    if (!mh?.i) return { error: 'El médico no atiende ese día' };
    if (min(mh.i) > min(ini)) ini = mh.i;
    if (min(mh.f) < min(fin)) fin = mh.f;
  }
  if (h?.max_citas_dia) {
    const n = Number((await uno<{ n: number }>(`SELECT count(*) AS n FROM agenda.citas WHERE deleted_at IS NULL AND fecha::date = :f AND estado NOT IN ('cancelada','no_show')`, { f: fecha }))?.n ?? 0);
    if (n >= Number(h.max_citas_dia)) return { error: 'Se alcanzó el máximo de citas para ese día' };
  }
  const pausa = h?.pi && h.pf && min(h.pi as string) < min(h.pf as string) ? [min(h.pi as string), min(h.pf as string)] as const : null;
  return { ini: min(ini), fin: min(fin), pausa };
}

/** Horarios del día para una cita de `dur` minutos (cada `slot`), con si están libres. Hoy no ofrece horas ya pasadas. */
export async function disponibilidad(fecha: string, dur: number, medico: number | null, excluir: number | null) {
  if (!esFecha(fecha)) return { slots: [], mensaje: 'Fecha inválida' };
  const v = await ventana(fecha, medico);
  if ('error' in v) return { slots: [], mensaje: v.error };
  const slot = await cfgNum('slot_interval_minutos', 30, 5, 240);
  const ahora = fecha === hoyRd() ? min(ahoraRd().slice(11, 16)) : -1;
  const d = await duraciones();
  // Citas del día que ocupan lugar (una sola consulta en vez de una por horario)
  const ocupadas = await sel<{ i: number; f: number; med: number | null }>(
    `SELECT extract(hour FROM c.fecha)::int * 60 + extract(minute FROM c.fecha)::int AS i, ${SQL_DUR} AS f, c.medico_id AS med FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado NOT IN ('cancelada','no_show') AND c.fecha::date = :f AND c.id <> :ex`,
    { f: fecha, ex: excluir ?? 0, extra: d.extra, glob: d.duracion });
  const slots: { hora: string; disponible: boolean }[] = [];
  for (let t = v.ini; t + dur <= v.fin; t += slot) {
    if (t < ahora) continue;
    if (v.pausa && t < v.pausa[1] && t + dur > v.pausa[0]) continue;
    const choca = ocupadas.some((o) => (!medico || o.med == null || Number(o.med) === medico) && t < Number(o.i) + Number(o.f) && t + dur > Number(o.i));
    slots.push({ hora: hm(t), disponible: !choca });
  }
  return { slots, mensaje: slots.length ? '' : 'No quedan horarios ese día' };
}

/** Tramos libres seguidos del día (panel «Huecos libres»). */
export async function huecos(fecha: string, medico: number | null) {
  const slot = await cfgNum('slot_interval_minutos', 30, 5, 240);
  const d = await disponibilidad(fecha, slot, medico, null);
  const tramos: { desde: string; hasta: string; minutos: number }[] = [];
  for (const s of d.slots.filter((x) => x.disponible)) {
    const u = tramos[tramos.length - 1];
    if (u && u.hasta === s.hora) { u.hasta = hm(min(s.hora) + slot); u.minutos += slot; } else tramos.push({ desde: s.hora, hasta: hm(min(s.hora) + slot), minutos: slot });
  }
  return { fecha, huecos: tramos, mensaje: d.mensaje };
}

/** Primer horario libre desde una fecha (hasta 45 días) y dos opciones más (otra del mismo día y la de otro día). */
export async function primerHueco(desde: string, dur: number, medico: number | null, excluir: number | null) {
  const hoy = hoyRd();
  let f = esFecha(desde) && desde >= hoy ? desde : hoy;
  const opciones: { fecha: string; hora: string }[] = [];
  for (let i = 0; i < 45 && opciones.length < 3; i++, f = sumarDias(f, 1)) {
    const libres = (await disponibilidad(f, dur, medico, excluir)).slots.filter((s) => s.disponible);
    for (const s of libres.slice(0, opciones.length ? 1 : 2)) opciones.push({ fecha: f, hora: s.hora });
  }
  return opciones.length
    ? { encontrado: true, primero: opciones[0]!, opciones: opciones.slice(1) }
    : { encontrado: false, mensaje: `No hay horarios libres de ${dur} min en los próximos 45 días` };
}
