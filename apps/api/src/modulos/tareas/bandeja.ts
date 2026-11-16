import { sel, uno } from '@/lib/pg';
import { SQL_TAREA, equipo, fila, hoyRd, vistaSql, type Quien } from './comun';

/**
 * La bandeja de tareas.php (acción «bandeja»): una lista por estado — pendientes, vencidas, hoy, próximas, sin hora y
 * hechas (90 días) — con búsqueda, un día, una persona del equipo y páginas de 40; trae los conteos de cada estado, las
 * pendientes de cada vista y, en «equipo», las pendientes por persona. «aviso»: lo de hoy y lo vencido a mi cargo.
 */
const ESTADOS = ['pendientes', 'vencidas', 'hoy', 'proximas', 'sinhora', 'completadas'] as const;
type Estado = (typeof ESTADOS)[number];
const POR_PAG = 40;
const PRIO = `array_position(ARRAY['alta','normal','baja'], t.prioridad::text), t.id`;
const PEND = 'NOT coalesce(t.completada, false)';
const HECHA = 'coalesce(t.completada, false)';
const esFecha = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

const POR_ESTADO: Record<Estado, [string, string]> = {
  pendientes: [PEND, 't.fecha, (t.hora IS NULL), t.hora'],
  vencidas: [`${PEND} AND t.fecha < :hoy`, 't.fecha, (t.hora IS NULL), t.hora'],
  hoy: [`${PEND} AND t.fecha = :hoy`, '(t.hora IS NULL), t.hora'],
  proximas: [`${PEND} AND t.fecha > :hoy`, 't.fecha, (t.hora IS NULL), t.hora'],
  sinhora: [`${PEND} AND t.hora IS NULL AND t.fecha >= :hoy`, 't.fecha'],
  completadas: [`${HECHA} AND (t.completada_en >= :h90 OR t.fecha >= :h90)`, 't.completada_en DESC NULLS LAST, t.fecha DESC'],
};

export async function bandeja(q: Quien, g: URLSearchParams) {
  const hoy = hoyRd(), h90 = new Date(Date.parse(hoy) - 90 * 864e5).toISOString().slice(0, 10);
  const [ver, wv] = vistaSql(q, g.get('ver') ?? 'cargo');
  const estado: Estado = (ESTADOS as readonly string[]).includes(g.get('estado') ?? '') ? (g.get('estado') as Estado) : 'pendientes';
  const texto = (g.get('q') ?? '').trim().slice(0, 80), dia = esFecha(g.get('dia')) ? g.get('dia')! : null;
  const persona = ver === 'equipo' ? Number(g.get('persona')) || 0 : 0;
  const p: Record<string, unknown> = { uid: q.uid, hoy, h90, l: `%${texto}%`, dia, per: persona };
  let wf = '';
  if (texto) wf += ` AND (t.titulo ILIKE :l OR t.descripcion ILIKE :l OR concat_ws(' ', p.nombre, p.apellido) ILIKE :l)`;
  if (persona) wf += ' AND (t.asignado_a = :per OR (t.asignado_a IS NULL AND t.creado_por = :per))';
  if (dia) wf += ' AND t.fecha = :dia';
  const base = `FROM agenda.tareas t LEFT JOIN clinico.pacientes p ON p.id = t.paciente_id WHERE t.deleted_at IS NULL AND ${wv}${wf}`;

  const c = await uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE ${PEND})::int AS pendientes, count(*) FILTER (WHERE ${PEND} AND t.fecha < :hoy)::int AS vencidas,
      count(*) FILTER (WHERE ${PEND} AND t.fecha = :hoy)::int AS hoy, count(*) FILTER (WHERE ${PEND} AND t.fecha > :hoy)::int AS proximas,
      count(*) FILTER (WHERE ${HECHA} AND (t.completada_en >= :h90 OR t.fecha >= :h90))::int AS completadas,
      count(*) FILTER (WHERE ${HECHA} AND t.completada_en::date = :hoy)::int AS hechas_hoy,
      count(*) FILTER (WHERE ${PEND} AND t.hora IS NULL AND t.fecha >= :hoy)::int AS sinhora ${base}`, p);
  const conteos = Object.fromEntries(['pendientes', 'vencidas', 'hoy', 'proximas', 'completadas', 'hechas_hoy', 'sinhora'].map((k) => [k, Number(c?.[k] ?? 0)]));

  // pendientes por vista (sin búsqueda ni día, para que el número no salte al filtrar)
  const vistas: Record<string, number> = {};
  for (const v of ['cargo', 'mias', 'asignadas', 'delegadas', ...(equipo(q) ? ['equipo'] : [])]) {
    const r = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.tareas t WHERE t.deleted_at IS NULL AND ${PEND} AND ${vistaSql(q, v)[1]}`, { uid: q.uid });
    vistas[v] = Number(r?.n ?? 0);
  }

  let [we, ord] = POR_ESTADO[estado];
  if (dia) { we = estado === 'completadas' ? HECHA : 'true'; ord = 't.completada, (t.hora IS NULL), t.hora'; }
  const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${base} AND ${we}`, p))?.n ?? 0);
  const paginas = Math.max(1, Math.ceil(total / POR_PAG)), pagina = Math.min(Math.max(1, Number(g.get('pagina')) || 1), paginas);
  const filas = await sel<Record<string, unknown>>(`${SQL_TAREA} WHERE t.deleted_at IS NULL AND ${wv}${wf} AND ${we} ORDER BY ${ord}, ${PRIO} LIMIT ${POR_PAG} OFFSET ${(pagina - 1) * POR_PAG}`, p);

  const personas = ver !== 'equipo' ? [] : (await sel<Record<string, unknown>>(`SELECT u.id, coalesce(nullif(u.nombre, ''), u.usuario, 'Usuario #' || u.id) AS nombre,
      count(*) FILTER (WHERE ${PEND})::int AS pend, count(*) FILTER (WHERE ${PEND} AND t.fecha < :hoy)::int AS venc
    FROM agenda.tareas t JOIN seguridad.usuarios u ON u.id = coalesce(t.asignado_a, t.creado_por)
    WHERE t.deleted_at IS NULL GROUP BY u.id, u.nombre, u.usuario HAVING count(*) FILTER (WHERE ${PEND}) > 0 ORDER BY venc DESC, pend DESC, 2 LIMIT 40`, { hoy }))
    .map((r) => ({ id: Number(r.id), nombre: String(r.nombre), pendientes: Number(r.pend), vencidas: Number(r.venc), yo: Number(r.id) === q.uid }));

  return { tareas: filas.map((r) => fila(q, r)), conteos, vistas, personas, ver, estado, dia, equipo: equipo(q), pagina, paginas, total };
}

/** El aviso de la Agenda: cuántas hay para hoy y vencidas a mi cargo, y las cinco primeras. */
export async function aviso(q: Quien) {
  const hoy = hoyRd(), [, w] = vistaSql(q, 'cargo');
  const c = await uno<{ hoy: number; vencidas: number }>(`SELECT count(*) FILTER (WHERE t.fecha = :hoy)::int AS hoy, count(*) FILTER (WHERE t.fecha < :hoy)::int AS vencidas
    FROM agenda.tareas t WHERE t.deleted_at IS NULL AND ${PEND} AND t.fecha <= :hoy AND ${w}`, { uid: q.uid, hoy });
  const filas = await sel<Record<string, unknown>>(`${SQL_TAREA} WHERE t.deleted_at IS NULL AND ${PEND} AND t.fecha <= :hoy AND ${w}
    ORDER BY t.fecha, (t.hora IS NULL), t.hora, ${PRIO} LIMIT 5`, { uid: q.uid, hoy });
  const nh = Number(c?.hoy ?? 0), nv = Number(c?.vencidas ?? 0);
  return { hoy: nh, vencidas: nv, total: nh + nv, tareas: filas.map((r) => fila(q, r)) };
}
