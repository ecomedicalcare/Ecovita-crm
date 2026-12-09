import type { EmpleadoFila, EstadoEmpleado, FiltrosEmpleados, KpiEmpleados, ListaEmpleados } from '@ecovita/shared';
import { ESTADOS_EMPLEADO } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';

/**
 * Empleados de una empresa (empresas-3, plan-empresas §5): cada uno con su estado de atención según su última evaluación
 * con esa empresa (sin evaluar, citado, en proceso, vigente, por vencer, vencido), aptitud y vigencia; más los indicadores
 * de atención y salud (§4). La tabla no muestra datos clínicos: solo estado y aptitud.
 */
const POR_PAGINA = 25;

/** Empleados con su última evaluación (no anulada) y su estado. :id = empresa. */
export const EMPLEADOS_CTE = `WITH em AS (
  SELECT m.id::int, m.paciente_id::int, coalesce(m.cargo, '') AS cargo, coalesce(m.area, '') AS area, m.puesto_riesgo,
         coalesce(m.tipo_examen, '') AS tipo_examen, coalesce(to_char(m.fecha_ingreso, 'YYYY-MM-DD'), '') AS fecha_ingreso, m.estado = 'activo' AS activo,
         trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre, coalesce(p.codigo, '') AS codigo,
         coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS documento, coalesce(p.sexo, '') AS sexo,
         CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(p.fecha_nacimiento))::int END AS edad,
         u.id AS eval_id, u.estado AS eval_estado, u.aptitud, coalesce(u.aptitud_restricciones, '') AS restricciones,
         u.fecha AS ultima, u.fecha_vencimiento AS vence
    FROM ocupacional.empleados m
    JOIN clinico.pacientes p ON p.id = m.paciente_id AND p.deleted_at IS NULL
    LEFT JOIN LATERAL (
      SELECT v.id::int, v.estado, v.aptitud, v.aptitud_restricciones, (v.creado_en AT TIME ZONE 'America/Santo_Domingo')::date AS fecha, v.fecha_vencimiento
        FROM clinico.evaluaciones v
       WHERE v.paciente_id = m.paciente_id AND v.empresa_id = m.empresa_id AND v.deleted_at IS NULL AND coalesce(v.estado, '') <> 'anulado'
       ORDER BY v.creado_en DESC NULLS LAST, v.id DESC LIMIT 1) u ON true
   WHERE m.empresa_id = :id AND m.deleted_at IS NULL
), e AS (
  SELECT em.*, CASE
      WHEN eval_id IS NULL THEN 'sin_evaluar'
      WHEN eval_estado = 'solicitada' THEN 'citado'
      WHEN coalesce(eval_estado, 'borrador') = 'borrador' THEN 'en_proceso'
      WHEN vence IS NOT NULL AND vence < current_date THEN 'vencido'
      WHEN vence IS NOT NULL AND vence <= current_date + 30 THEN 'por_vencer'
      ELSE 'vigente' END AS est
    FROM em)`;

function donde(f: FiltrosEmpleados) {
  const w = [f.bajas === '1' ? 'NOT activo' : 'activo'];
  const r: Record<string, unknown> = {};
  if (f.q.trim()) { w.push(`(nombre || ' ' || codigo || ' ' || documento || ' ' || cargo || ' ' || area) ILIKE :q`); r.q = `%${f.q.trim()}%`; }
  if (f.estado) { w.push('est = :est'); r.est = f.estado; }
  if (f.area) { w.push('area = :area'); r.area = f.area; }
  if (f.cargo) { w.push('cargo = :cargo'); r.cargo = f.cargo; }
  if (f.riesgo === '1') w.push('puesto_riesgo');
  return { w: w.join(' AND '), r };
}

export function filtrosDe(s: URLSearchParams): FiltrosEmpleados {
  const est = s.get('estado') ?? '';
  return {
    q: (s.get('q') ?? '').slice(0, 100), estado: ESTADOS_EMPLEADO.some(([k]) => k === est) ? (est as EstadoEmpleado) : '',
    area: (s.get('area') ?? '').slice(0, 100), cargo: (s.get('cargo') ?? '').slice(0, 100),
    riesgo: s.get('riesgo') === '1' ? '1' : '', bajas: s.get('bajas') === '1' ? '1' : '', p: Math.max(1, Number(s.get('p')) || 1),
  };
}

/** Indicadores de atención y salud sobre los empleados activos (sin filtros). */
export async function kpiEmpleados(id: number): Promise<KpiEmpleados> {
  type K = Omit<KpiEmpleados, 'cobertura' | 'por_estado'>;
  const k = await uno<K>(`${EMPLEADOS_CTE}
    SELECT count(*)::int AS registrados,
      count(*) FILTER (WHERE est IN ('sin_evaluar', 'vencido'))::int AS sin_atender,
      count(*) FILTER (WHERE est IN ('vigente', 'por_vencer') AND aptitud = 'apto')::int AS aptos,
      count(*) FILTER (WHERE est IN ('vigente', 'por_vencer') AND aptitud = 'apto_restricciones')::int AS restricciones,
      count(*) FILTER (WHERE est IN ('vigente', 'por_vencer') AND aptitud = 'no_apto')::int AS no_aptos,
      count(*) FILTER (WHERE est IN ('vigente', 'por_vencer') AND aptitud = 'pendiente')::int AS pendientes,
      count(*) FILTER (WHERE est = 'vencido')::int AS vencidos,
      count(*) FILTER (WHERE vence BETWEEN current_date AND current_date + 30)::int AS por_vencer_30,
      count(*) FILTER (WHERE vence BETWEEN current_date AND current_date + 60)::int AS por_vencer_60,
      (SELECT count(DISTINCT v.paciente_id)::int FROM clinico.evaluaciones v JOIN e ON e.paciente_id = v.paciente_id AND e.activo
        WHERE v.empresa_id = :id AND v.estado = 'finalizado' AND v.deleted_at IS NULL AND v.creado_en > now() - interval '12 months') AS atendidos_12m
    FROM e WHERE activo`, { id });
  const est = await sel<{ est: EstadoEmpleado; n: number }>(`${EMPLEADOS_CTE} SELECT est, count(*)::int AS n FROM e WHERE activo GROUP BY est`, { id });
  const hc = await uno<{ n: number | null }>('SELECT cantidad_empleados AS n FROM ocupacional.empresas WHERE id = :id', { id });
  const base = Math.max(Number(hc?.n) || 0, k!.registrados);
  const por_estado = Object.fromEntries(ESTADOS_EMPLEADO.map(([c]) => [c, est.find((x) => x.est === c)?.n ?? 0])) as Record<EstadoEmpleado, number>;
  return {
    registrados: k!.registrados, atendidos_12m: k!.atendidos_12m ?? 0, sin_atender: k!.sin_atender,
    cobertura: base ? Math.round(((k!.registrados - k!.sin_atender) / base) * 100) : null,
    aptos: k!.aptos, restricciones: k!.restricciones, no_aptos: k!.no_aptos, pendientes: k!.pendientes,
    vencidos: k!.vencidos, por_vencer_30: k!.por_vencer_30, por_vencer_60: k!.por_vencer_60, por_estado,
  };
}

export async function listarEmpleados(id: number, f: FiltrosEmpleados): Promise<ListaEmpleados> {
  if (!(await uno('SELECT 1 FROM ocupacional.empresas WHERE id = :id AND deleted_at IS NULL', { id }))) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  const { w, r } = donde(f);
  const p = { id, ...r, lim: POR_PAGINA, off: (f.p - 1) * POR_PAGINA };
  const filas = await sel<EmpleadoFila & { est: EstadoEmpleado; n: number }>(`${EMPLEADOS_CTE}
    SELECT *, to_char(ultima, 'YYYY-MM-DD') AS ultima, to_char(vence, 'YYYY-MM-DD') AS vence, count(*) OVER ()::int AS n
      FROM e WHERE ${w} ORDER BY nombre LIMIT :lim OFFSET :off`, p);
  const [kpi, areas, cargos, tipos] = await Promise.all([
    kpiEmpleados(id),
    sel<{ v: string }>(`SELECT DISTINCT area AS v FROM ocupacional.empleados WHERE empresa_id = :id AND deleted_at IS NULL AND coalesce(area, '') <> '' ORDER BY 1`, { id }),
    sel<{ v: string }>(`SELECT DISTINCT cargo AS v FROM ocupacional.empleados WHERE empresa_id = :id AND deleted_at IS NULL AND coalesce(cargo, '') <> '' ORDER BY 1`, { id }),
    sel<{ clave: string; nombre: string }>('SELECT clave, nombre FROM ocupacional.tipos_examen WHERE activo ORDER BY orden, nombre'),
  ]);
  return {
    filas: filas.map(({ est, n: _n, eval_estado: _e, ...x }: EmpleadoFila & { est: EstadoEmpleado; n: number; eval_estado?: unknown }) => ({ ...x, estado: est })),
    total: filas[0]?.n ?? 0, porPagina: POR_PAGINA, kpi, areas: areas.map((a) => a.v), cargos: cargos.map((c) => c.v), tipos,
  };
}
