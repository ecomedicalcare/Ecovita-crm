import type { ListaTareas } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { SQL_TAREA, equipo, fila, hoyRd, obtener, vistaSql, type Quien } from './comun';

/** Lecturas de Tareas: rango (con las vencidas), una tarea, resumen para la insignia, usuarios y pacientes. */
const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const ORDEN = `ORDER BY t.fecha, t.completada, (t.hora IS NULL), t.hora, array_position(ARRAY['alta','normal','baja'], t.prioridad::text), t.id`;

export async function listar(q: Quien, g: URLSearchParams): Promise<ListaTareas> {
  const hoy = hoyRd();
  let desde = esFecha(g.get('desde')) ? g.get('desde')! : `${hoy.slice(0, 8)}01`;
  let hasta = esFecha(g.get('hasta')) ? g.get('hasta')! : `${hoy.slice(0, 4)}-12-31`;
  if (hasta < desde) [desde, hasta] = [hasta, desde];
  if ((Date.parse(hasta) - Date.parse(desde)) / 864e5 > 400) hasta = new Date(Date.parse(desde) + 400 * 864e5).toISOString().slice(0, 10);
  const [vista, w] = vistaSql(q, g.get('vista') ?? 'cargo');
  const tareas = await sel<Record<string, unknown>>(`${SQL_TAREA} WHERE t.deleted_at IS NULL AND ${w} AND t.fecha BETWEEN :d AND :h ${ORDEN}`, { uid: q.uid, d: desde, h: hasta });
  const vencidas = await sel<Record<string, unknown>>(`${SQL_TAREA} WHERE t.deleted_at IS NULL AND ${w} AND NOT coalesce(t.completada, false) AND t.fecha < :hoy
      ORDER BY t.fecha DESC, array_position(ARRAY['alta','normal','baja'], t.prioridad::text) LIMIT 30`, { uid: q.uid, hoy });
  return { tareas: tareas.map((r) => fila(q, r)), vencidas: vencidas.map((r) => fila(q, r)), desde, hasta, vista: vista as ListaTareas['vista'], equipo: equipo(q), hoy };
}

export const una = async (q: Quien, id: number) => ({ tarea: fila(q, await obtener(id, q)) });

/** Pendientes de hoy, vencidas y de la semana (a mi cargo): la insignia del menú y el aviso de la Agenda. */
export async function resumen(q: Quien) {
  const hoy = hoyRd();
  const [, w] = vistaSql(q, 'cargo');
  const r = await uno<Record<string, unknown>>(`SELECT count(*) FILTER (WHERE t.fecha = :hoy AND NOT coalesce(t.completada, false))::int AS hoy,
      count(*) FILTER (WHERE t.fecha < :hoy AND NOT coalesce(t.completada, false))::int AS vencidas,
      count(*) FILTER (WHERE t.fecha BETWEEN :hoy AND :hoy::date + 6 AND NOT coalesce(t.completada, false))::int AS semana,
      count(*) FILTER (WHERE t.fecha = :hoy AND coalesce(t.completada, false))::int AS hechas_hoy
    FROM agenda.tareas t WHERE t.deleted_at IS NULL AND ${w}`, { uid: q.uid, hoy });
  return { hoy: Number(r?.hoy ?? 0), vencidas: Number(r?.vencidas ?? 0), semana: Number(r?.semana ?? 0), hechas_hoy: Number(r?.hechas_hoy ?? 0) };
}

export async function usuarios(q: Quien) {
  const r = await sel<{ id: number; nombre: string }>(`SELECT id, coalesce(nullif(nombre, ''), usuario, 'Usuario #' || id) AS nombre FROM seguridad.usuarios
      WHERE deleted_at IS NULL AND coalesce(activo, true) ORDER BY 2`);
  return { usuarios: r.map((u) => ({ id: Number(u.id), nombre: u.nombre, yo: Number(u.id) === q.uid })) };
}

export async function pacientes(texto: string) {
  const t = texto.trim();
  if (t.length < 2) return { pacientes: [] };
  const dig = t.replace(/\D/g, '');
  const r = await sel<Record<string, unknown>>(`SELECT id, codigo, nombre, apellido, telefono FROM clinico.pacientes
      WHERE deleted_at IS NULL AND (concat_ws(' ', nombre, apellido) ILIKE :l OR codigo ILIKE :l OR (:d <> '' AND regexp_replace(coalesce(cedula, ''), '\\D', '', 'g') LIKE :dl))
      ORDER BY nombre, apellido LIMIT 8`, { l: `%${t}%`, d: dig, dl: `%${dig}%` });
  return { pacientes: r.map((p) => ({ id: Number(p.id), nombre: `${String(p.nombre ?? '')} ${String(p.apellido ?? '')}`.trim(), codigo: (p.codigo as string) ?? null, telefono: (p.telefono as string) ?? null })) };
}
