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

export interface Choque { id: number; nombre: string; fecha: string; /** ag-1c: la sala o el equipo compartido, si chocan por eso. */ recurso?: string | null }
/** Médicos de una cita en SQL: el de la cita y el de cada estudio (ag-1a / A2). Vacío = cita sin médico (ocupa a todos). */
export const SQL_MEDS = `array_remove(ARRAY[c.medico_id] || ARRAY(SELECT e.medico_id FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL), NULL)`;
/** Salas y equipos de una cita (ag-1c parte 2): los de sus estudios. */
export const SQL_RECS = `ARRAY(SELECT e.recurso_id FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL AND e.recurso_id IS NOT NULL)`;
const lista = (m: number | null | (number | null)[]) => [...new Set((Array.isArray(m) ? m : [m]).filter((x): x is number => !!x))];

/**
 * ¿Choca [inicio, inicio + duración) con otra cita viva? Chocan si comparten algún médico (el de la cita o el de un estudio,
 * ag-1a / A2) o si una de las dos no tiene ninguno.
 */
export async function conflicto(inicio: string, dur: number, medico: number | null | (number | null)[], excluir: number | null, q?: Cliente, recursos: number[] = []): Promise<Choque | null> {
  const d = await duraciones(), meds = lista(medico), recs = lista(recursos);
  return (await uno<Choque>(
    `SELECT c.id, c.nombre, to_char(c.fecha, 'YYYY-MM-DD HH24:MI') AS fecha,
        (SELECT r.nombre FROM agenda.recursos r WHERE r.id = ANY(${SQL_RECS}) AND r.id = ANY(:recs::bigint[]) LIMIT 1) AS recurso FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado NOT IN ('cancelada','no_show') AND c.fecha >= :ini::timestamp::date AND c.fecha < :ini::timestamp::date + 1 AND c.id <> :ex
        AND ((cardinality(:meds::bigint[]) = 0 OR cardinality(${SQL_MEDS}) = 0 OR ${SQL_MEDS} && :meds::bigint[]) OR ${SQL_RECS} && :recs::bigint[])
        AND c.fecha < :ini::timestamp + make_interval(mins => (:dur)::int) AND c.fecha + make_interval(mins => (${SQL_DUR})::int) > :ini::timestamp
      ORDER BY c.fecha LIMIT 1`, { ini: inicio, dur, meds, recs, ex: excluir ?? 0, extra: d.extra, glob: d.duracion }, q)) ?? null;
}

/**
 * Candado del día (ag-1a / A1): crear, editar y mover citas de un mismo día van de una en una, así dos personas (o un doble
 * envío) no ven el mismo hueco libre a la vez. Se toma dentro de la transacción, antes de revisar el choque.
 */
export const candadoDia = (c: Cliente, inicio: string) => c.query('SELECT pg_advisory_xact_lock(4210, $1::int)', [Number(inicio.slice(0, 10).replace(/-/g, ''))]);

type Ventana = { error: string } | { ini: number; fin: number; pausa: readonly [number, number] | null; tramos: [number, number][] | null };
/** Ventana del día: horario de la clínica, feriado, médico (cada tramo suyo, ag-1a / A8) y tope. */
async function ventana(fecha: string, medico: number | null): Promise<Ventana> {
  const h = await uno<Record<string, unknown>>(`SELECT activo, to_char(hora_inicio,'HH24:MI') AS i, to_char(hora_fin,'HH24:MI') AS f, to_char(pausa_inicio,'HH24:MI') AS pi,
      to_char(pausa_fin,'HH24:MI') AS pf, max_citas_dia FROM sistema.horarios_atencion WHERE dia_semana = :d AND deleted_at IS NULL ORDER BY id LIMIT 1`, { d: diaIso(fecha) });
  // Sin horario configurado: 7:00–19:00 (el CRM no atendía; aquí nunca se bloquea por datos faltantes, como en sus vistas)
  if (h && !h.activo) return { error: 'La clínica no atiende ese día' };
  let ini = (h?.i as string) ?? '07:00', fin = (h?.f as string) ?? '19:00';
  const fest = await uno<{ nombre: string; cierre: string | null }>(`SELECT nombre, to_char(hora_cierre,'HH24:MI') AS cierre FROM sistema.dias_festivos
      WHERE fecha = :f AND activo AND deleted_at IS NULL LIMIT 1`, { f: fecha });
  if (fest && !fest.cierre) return { error: `Día feriado: ${fest.nombre}` };
  if (fest?.cierre && min(fest.cierre) < min(fin)) fin = fest.cierre;
  let tramos: [number, number][] | null = null;
  if (medico) {
    const mh = await sel<{ i: string; f: string }>(`SELECT to_char(hora_inicio,'HH24:MI') AS i, to_char(hora_fin,'HH24:MI') AS f FROM clinico.medico_horarios
        WHERE medico_id = :m AND dia_semana = :d AND activo ORDER BY hora_inicio`, { m: medico, d: diaIso(fecha) });
    if (!mh.length) return { error: 'El médico no atiende ese día' };
    // ag-1c: ausencia del médico (vacaciones, congreso…)
    const au = await uno<{ motivo: string }>(`SELECT motivo FROM clinico.medico_ausencias WHERE medico_id = :m AND deleted_at IS NULL AND :f::date BETWEEN desde AND hasta
        ORDER BY desde LIMIT 1`, { m: medico, f: fecha });
    if (au) return { error: `El médico no atiende ese día (${au.motivo})` };
    tramos = mh.map((x) => [min(x.i), min(x.f)]);
    if (tramos[0]![0] > min(ini)) ini = mh[0]!.i;
    if (Math.max(...tramos.map((x) => x[1])) < min(fin)) fin = hm(Math.max(...tramos.map((x) => x[1])));
  }
  if (h?.max_citas_dia) {
    const n = Number((await uno<{ n: number }>(`SELECT count(*) AS n FROM agenda.citas WHERE deleted_at IS NULL AND fecha >= :f::date AND fecha < :f::date + 1 AND estado NOT IN ('cancelada','no_show')`, { f: fecha }))?.n ?? 0);
    if (n >= Number(h.max_citas_dia)) return { error: 'Se alcanzó el máximo de citas para ese día' };
  }
  const pausa = h?.pi && h.pf && min(h.pi as string) < min(h.pf as string) ? [min(h.pi as string), min(h.pf as string)] as const : null;
  return { ini: min(ini), fin: min(fin), pausa, tramos };
}
/** ¿Cabe [t, t + dur) en el día? (dentro del horario, fuera de la pausa y dentro de un tramo del médico) */
const cabe = (v: Exclude<Ventana, { error: string }>, t: number, dur: number) =>
  t >= v.ini && t + dur <= v.fin && !(v.pausa && t < v.pausa[1] && t + dur > v.pausa[0]) && (!v.tramos || v.tramos.some(([a, b]) => t >= a && t + dur <= b));

/**
 * ag-1a / A4: al guardar o mover, el servidor revisa que la hora quepa en el horario de la clínica y de cada médico de la cita,
 * que no sea feriado y que no se pase del tope del día. Devuelve el motivo o null. (Saltarlo es un sobrecupo, con su permiso.)
 */
export async function revisarHorario(inicio: string, dur: number, medicos: number | null | (number | null)[]): Promise<string | null> {
  const fecha = inicio.slice(0, 10), t = min(inicio.slice(11, 16)), meds = lista(medicos);
  for (const m of meds.length ? meds : [null]) {
    const v = await ventana(fecha, m);
    if ('error' in v) return v.error;
    if (!cabe(v, t, dur)) return m && v.tramos ? 'Esa hora está fuera del horario del médico' : 'Esa hora está fuera del horario de atención';
  }
  return null;
}

/** Horarios del día para una cita de `dur` minutos (cada `slot`), con si están libres. Hoy no ofrece horas ya pasadas. */
export async function disponibilidad(fecha: string, dur: number, medico: number | null, excluir: number | null, recursos: number[] = []) {
  if (!esFecha(fecha)) return { slots: [], mensaje: 'Fecha inválida' };
  const v = await ventana(fecha, medico);
  if ('error' in v) return { slots: [], mensaje: v.error };
  const slot = await cfgNum('slot_interval_minutos', 30, 5, 240);
  const ahora = fecha === hoyRd() ? min(ahoraRd().slice(11, 16)) : -1;
  const d = await duraciones();
  // Citas del día que ocupan lugar (una sola consulta en vez de una por horario)
  const ocupadas = await sel<{ i: number; f: number; meds: number[]; recs: number[] }>(
    `SELECT extract(hour FROM c.fecha)::int * 60 + extract(minute FROM c.fecha)::int AS i, ${SQL_DUR} AS f, ${SQL_MEDS}::int[] AS meds, ${SQL_RECS}::int[] AS recs FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado NOT IN ('cancelada','no_show') AND c.fecha >= :f::date AND c.fecha < :f::date + 1 AND c.id <> :ex`,
    { f: fecha, ex: excluir ?? 0, extra: d.extra, glob: d.duracion });
  const slots: { hora: string; disponible: boolean }[] = [];
  for (let t = v.ini; t + dur <= v.fin; t += slot) {
    if (t < ahora || !cabe(v, t, dur)) continue;
    const choca = ocupadas.some((o) => ((!medico || !o.meds.length || o.meds.map(Number).includes(medico)) || o.recs.some((r) => recursos.includes(Number(r))))
      && t < Number(o.i) + Number(o.f) && t + dur > Number(o.i)); // ag-1c: también si comparten sala o equipo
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
export async function primerHueco(desde: string, dur: number, medico: number | null, excluir: number | null, recursos: number[] = []) {
  const hoy = hoyRd();
  let f = esFecha(desde) && desde >= hoy ? desde : hoy;
  const opciones: { fecha: string; hora: string }[] = [];
  for (let i = 0; i < 45 && opciones.length < 3; i++, f = sumarDias(f, 1)) {
    const libres = (await disponibilidad(f, dur, medico, excluir, recursos)).slots.filter((s) => s.disponible);
    for (const s of libres.slice(0, opciones.length ? 1 : 2)) opciones.push({ fecha: f, hora: s.hora });
  }
  return opciones.length
    ? { encontrado: true, primero: opciones[0]!, opciones: opciones.slice(1) }
    : { encontrado: false, mensaje: `No hay horarios libres de ${dur} min en los próximos 45 días` };
}
