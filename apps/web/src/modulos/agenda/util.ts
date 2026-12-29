import { ESTADOS_VISIBLES, estadoVisible, type CitaAgenda, type EstadoVisible, type HorarioDia } from '@ecovita/shared';

/** Fechas de la Agenda (cadenas 'AAAA-MM-DD' en hora de Santo Domingo; sin depender de la zona del equipo). */
export const d2s = (d: Date) => d.toISOString().slice(0, 10);
export const s2d = (s: string) => new Date(`${s.slice(0, 10)}T00:00:00Z`);
export const sumar = (s: string, n: number) => { const d = s2d(s); d.setUTCDate(d.getUTCDate() + n); return d2s(d); };
export const sumarMes = (s: string, n: number) => { const d = s2d(s); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); return d2s(d); };
/** Día de la semana ISO (1 lunes … 7 domingo), como horarios_atencion y medico_horarios. */
export const diaIso = (s: string) => ((s2d(s).getUTCDay() + 6) % 7) + 1;
export const lunes = (s: string) => sumar(s, -(diaIso(s) - 1));
export const finMes = (s: string) => d2s(new Date(Date.UTC(s2d(s).getUTCFullYear(), s2d(s).getUTCMonth() + 1, 0)));
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => s2d(s).toLocaleDateString('es-DO', { timeZone: 'UTC', ...o });
const may = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const mesLargo = (s: string) => may(fmt(s, { month: 'long', year: 'numeric' }));
export const diaLargo = (s: string) => may(fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
export const diaCorto = (s: string) => may(fmt(s, { weekday: 'short', day: 'numeric', month: 'short' }));
export const NOMBRES_DIA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function etiquetaPeriodo(vista: string, f: string, desde?: string, hasta?: string) {
  if (vista === 'month') return mesLargo(f);
  if (vista === 'year') return f.slice(0, 4);
  if (vista === 'week') { const l = lunes(f), d = sumar(l, 6); return `${fmt(l, { day: 'numeric', month: 'short' })} – ${fmt(d, { day: 'numeric', month: 'short', year: 'numeric' })}`; }
  if (vista === 'list') return desde && hasta ? `${fmt(desde, { day: 'numeric', month: 'short' })} – ${fmt(hasta, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Lista';
  return diaLargo(f);
}
/** Siguiente / anterior período de la vista. */
export function mover(vista: string, f: string, dir: 1 | -1) {
  if (vista === 'month' || vista === 'list') return sumarMes(f, dir);
  if (vista === 'year') return `${Number(f.slice(0, 4)) + dir}${f.slice(4)}`;
  if (vista === 'week') return sumar(f, 7 * dir);
  return sumar(f, dir);
}

/** «9:30 a. m.» */
export function h12(hhmm: string | null | undefined) {
  if (!hhmm) return '';
  const [h = 0, m = 0] = hhmm.slice(0, 5).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
export const minutos = (hhmm: string) => { const [h = 0, m = 0] = hhmm.split(':').map(Number); return h * 60 + m; };
export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export const vis = (c: CitaAgenda) => estadoVisible(c);
/** Color del estado como token (COL-AG-004): `var(--estado-x)`, que sigue al tema; para Chart.js usar los hex de shared. */
export const colorEstado = (k: EstadoVisible) => `var(--estado-${k})`;
export const colorDe = (c: CitaAgenda) => colorEstado(vis(c));
export const nombreEstado = (c: CitaAgenda) => ESTADOS_VISIBLES[vis(c)][0];
export const estudiosTxt = (c: CitaAgenda) => (c.estudios.length ? c.estudios.map((e) => e.estudio).join(', ') : c.estudio ?? 'Cita');
/**
 * Pestaña Médicos (Carlos, 3-dic-2026, propuesta 1): una cita con estudios de varios médicos sale en la columna de cada uno
 * con solo sus estudios y «+N» por los de los demás. Sigue siendo una sola cita con un solo cobro. Sin médico, todo.
 */
export function estudiosDe(c: CitaAgenda, medico?: number | null) {
  const todos = { txt: estudiosTxt(c), costo: c.costo_final, otros: 0 };
  if (medico == null || c.estudios.length < 2) return todos;
  const suyos = c.estudios.filter((e) => (e.medico_id ?? c.medico_id) === medico);
  if (!suyos.length || suyos.length === c.estudios.length) return todos;
  const otros = c.estudios.length - suyos.length;
  return { txt: `${suyos.map((e) => e.estudio).join(', ')} · +${otros}`, costo: suyos.reduce((s, e) => s + Number(e.costo || 0), 0), otros };
}
export const dinero = (n: number | null | undefined) => (n == null ? '' : `RD$ ${Number(n).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

/** Horario del día: el de Configuraciones › Horarios (o 7:00–19:00 si no hay) y si el día es laborable. */
export function horarioDe(f: string, horarios: HorarioDia[]) {
  const h = horarios.find((x) => x.dia_semana === diaIso(f));
  return { laborable: h ? h.activo : true, inicio: h?.hora_inicio ?? '07:00', fin: h?.hora_fin ?? '19:00', pausa: h?.pausa_inicio && h.pausa_fin ? [h.pausa_inicio, h.pausa_fin] as const : null };
}

/** Columnas para citas que se solapan (Semana / Día): cada grupo que se cruza se reparte en columnas. */
export function solapes(citas: CitaAgenda[], minDur = 15): Map<number, { col: number; cols: number }> {
  const out = new Map<number, { col: number; cols: number }>();
  const ls = citas.filter((c) => c.hora).map((c) => ({ c, i: minutos(c.hora!), f: minutos(c.hora!) + Math.max(minDur, c.duracion) })).sort((a, b) => a.i - b.i || b.f - a.f);
  let grupo: typeof ls = [];
  let fin = -1;
  const cerrar = () => {
    const finCol: number[] = [];
    const col = new Map<number, number>();
    for (const x of grupo) {
      let k = finCol.findIndex((f) => f <= x.i);
      if (k < 0) k = finCol.push(0) - 1;
      finCol[k] = x.f;
      col.set(x.c.id, k);
    }
    for (const x of grupo) out.set(x.c.id, { col: col.get(x.c.id)!, cols: finCol.length });
  };
  for (const x of ls) {
    if (grupo.length && x.i >= fin) { cerrar(); grupo = []; fin = -1; }
    grupo.push(x);
    fin = Math.max(fin, x.f);
  }
  if (grupo.length) cerrar();
  return out;
}
export const porDia = (citas: CitaAgenda[]) => {
  const m = new Map<string, CitaAgenda[]>();
  for (const c of citas) { const k = c.fecha.slice(0, 10), l = m.get(k); if (l) l.push(c); else m.set(k, [c]); } // ag-6: sin copiar la lista en cada cita
  return m;
};

/** Origen de la cita como el CRM (origenBadge): «Web» si se agendó desde la página, «Admin» si la creó el personal. */
export const esWeb = (c: { origen: string | null }) => c.origen === 'web';
export const origenTxt = (c: { origen: string | null }) => (esWeb(c) ? 'Web' : 'Personal');
export const origenIco = (c: { origen: string | null }) => (esWeb(c) ? 'globe' : 'wrench');

/** «Lunes, 16 de noviembre de 2026» (la fecha del encabezado de agenda.php). */
export function fechaLargaHoy(f: string) {
  const d = new Date(`${f}T12:00:00Z`);
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const dia = DIAS[d.getUTCDay()]!;
  return `${dia[0]!.toUpperCase()}${dia.slice(1)}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}
