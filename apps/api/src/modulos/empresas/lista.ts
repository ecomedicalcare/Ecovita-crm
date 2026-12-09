import type { EmpresaFila, FiltrosEmp, ListaEmp, PulsoEmp } from '@ecovita/shared';
import { num, sel } from '@/lib/pg';
import { permisosEmp, type Quien } from './acceso';
import { logoPara } from './extra';

/** Directorio de empresas: pulso, filtros, orden y 12 por página. */
const POR_PAGINA = 12;
export const VINC = `(SELECT count(*)::int FROM clinico.pacientes p WHERE p.empresa_id = e.id AND coalesce(p.activo, true) AND p.deleted_at IS NULL)`;
export const EVALS = `(SELECT count(*)::int FROM clinico.evaluaciones v WHERE v.empresa_id = e.id AND v.deleted_at IS NULL)`;
export const ULTIMA = `(SELECT to_char(max(v.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') FROM clinico.evaluaciones v WHERE v.empresa_id = e.id AND v.deleted_at IS NULL)`;
export const COLS = `e.id::int, e.nombre, coalesce(e.nombre_comercial, '') AS nombre_comercial, coalesce(e.rnc, '') AS rnc, coalesce(e.sector, '') AS sector,
  coalesce(e.activo, true) AS activo, e.cantidad_empleados, coalesce(e.contacto_nombre, '') AS contacto_nombre, coalesce(e.contacto_cargo, '') AS contacto_cargo,
  coalesce(e.email, '') AS email, nullif(e.logo, '') AS logo, ${VINC} AS vinculados, ${EVALS} AS evaluaciones, ${ULTIMA} AS ultima_eval`;

/** WHERE del filtro (el mismo que usa «Eliminar todo», para borrar exactamente lo que se ve). */
export function dondeEmp(f: Pick<FiltrosEmp, 'q' | 'sector' | 'activo' | 'correo'>) {
  const w = ['e.deleted_at IS NULL'], r: Record<string, unknown> = {};
  if (f.q) {
    w.push(`(sistema.sin_tildes(e.nombre || ' ' || coalesce(e.nombre_comercial, '')) ILIKE sistema.sin_tildes(:q)
      OR regexp_replace(coalesce(e.rnc, ''), '[^0-9]', '', 'g') LIKE :qn)`);
    r.q = `%${f.q}%`;
    r.qn = `%${f.q.replace(/\D/g, '') || '¤'}%`;
  }
  if (f.sector) (w.push('e.sector = :sector'), (r.sector = f.sector));
  if (f.activo) w.push(f.activo === '1' ? 'coalesce(e.activo, true)' : 'NOT coalesce(e.activo, true)');
  if (f.correo === 'si') w.push(`coalesce(e.email, '') <> ''`);
  if (f.correo === 'no') w.push(`coalesce(e.email, '') = ''`);
  return { w: w.join(' AND '), r };
}

const ORDEN: Record<FiltrosEmp['orden'], string> = {
  nombre: 'e.nombre', evaluaciones: 'evaluaciones DESC, e.nombre', empleados: 'vinculados DESC, e.nombre', recientes: 'e.creado_en DESC NULLS LAST, e.id DESC',
};

async function pulso(): Promise<PulsoEmp> {
  const [t] = await sel<{ total: number; activas: number; sin_correo: number; vinc: number; e90: number; f90: number }>(`SELECT
      (SELECT count(*)::int FROM ocupacional.empresas WHERE deleted_at IS NULL) AS total,
      (SELECT count(*)::int FROM ocupacional.empresas WHERE deleted_at IS NULL AND coalesce(activo, true)) AS activas,
      (SELECT count(*)::int FROM ocupacional.empresas WHERE deleted_at IS NULL AND coalesce(activo, true) AND coalesce(email, '') = '') AS sin_correo,
      (SELECT count(*)::int FROM clinico.pacientes WHERE empresa_id IS NOT NULL AND coalesce(activo, true) AND deleted_at IS NULL) AS vinc,
      (SELECT count(*)::int FROM clinico.evaluaciones WHERE deleted_at IS NULL AND empresa_id IS NOT NULL AND creado_en >= current_date - 90) AS e90,
      (SELECT count(*)::int FROM clinico.evaluaciones WHERE deleted_at IS NULL AND empresa_id IS NOT NULL AND estado = 'finalizado' AND creado_en >= current_date - 90) AS f90`);
  const sem = await sel<{ s: number; n: number }>(`SELECT floor((current_date - (creado_en AT TIME ZONE 'America/Santo_Domingo')::date) / 7)::int AS s, count(*)::int AS n
    FROM clinico.evaluaciones WHERE deleted_at IS NULL AND empresa_id IS NOT NULL AND creado_en >= current_date - 83 GROUP BY 1`);
  const semanas = Array.from({ length: 12 }, (_, i) => sem.find((x) => x.s === 11 - i)?.n ?? 0);
  const top = await sel<{ id: number; nombre: string; n: number }>(`SELECT e.id::int, e.nombre, count(v.id)::int AS n FROM clinico.evaluaciones v
    JOIN ocupacional.empresas e ON e.id = v.empresa_id AND e.deleted_at IS NULL
    WHERE v.deleted_at IS NULL AND v.creado_en >= current_date - 90 GROUP BY e.id, e.nombre ORDER BY n DESC, e.nombre LIMIT 5`);
  const semF = await sel<{ s: number; n: number }>(`SELECT floor((current_date - (creado_en AT TIME ZONE 'America/Santo_Domingo')::date) / 7)::int AS s, count(*)::int AS n
    FROM clinico.evaluaciones WHERE deleted_at IS NULL AND empresa_id IS NOT NULL AND estado = 'finalizado' AND creado_en >= current_date - 83 GROUP BY 1`);
  const semanasFin = Array.from({ length: 12 }, (_, i) => semF.find((x) => x.s === 11 - i)?.n ?? 0);
  const vincPor = await sel<{ id: number; n: number }>(`SELECT empresa_id::int AS id, count(*)::int AS n FROM clinico.pacientes
    WHERE empresa_id = ANY(:ids::bigint[]) AND coalesce(activo, true) AND deleted_at IS NULL GROUP BY 1`, { ids: top.map((x) => x.id) });
  const porSector = await sel<{ sector: string; n: number }>(`SELECT coalesce(nullif(sector, ''), 'Sin sector') AS sector, count(*)::int AS n
    FROM ocupacional.empresas WHERE deleted_at IS NULL AND coalesce(activo, true) GROUP BY 1 ORDER BY 2 DESC, 1`);
  const [x] = await sel<{ borr: number; sin90: number }>(`SELECT
      (SELECT count(*)::int FROM clinico.evaluaciones WHERE deleted_at IS NULL AND empresa_id IS NOT NULL AND estado = 'borrador') AS borr,
      (SELECT count(*)::int FROM ocupacional.empresas e WHERE e.deleted_at IS NULL AND coalesce(e.activo, true) AND NOT EXISTS (SELECT 1 FROM clinico.evaluaciones v
         WHERE v.empresa_id = e.id AND v.deleted_at IS NULL AND v.creado_en >= current_date - 90)) AS sin90`);
  return { total: t!.total, activas: t!.activas, sin_correo: t!.sin_correo, vinculados: t!.vinc, eval_90: t!.e90, fin_90: t!.f90, semanas, semanasFin,
    top: top.map((e) => ({ ...e, vinc: vincPor.find((v) => v.id === e.id)?.n ?? 0 })), porSector, borradores: x!.borr, sinEval90: x!.sin90 };
}

export async function listarEmp(q: Quien, f: FiltrosEmp): Promise<ListaEmp> {
  const { w, r } = dondeEmp(f);
  const total = await num(`SELECT count(*)::int FROM ocupacional.empresas e WHERE ${w}`, r);
  const filas = await sel<EmpresaFila>(`SELECT ${COLS} FROM ocupacional.empresas e WHERE ${w} ORDER BY ${ORDEN[f.orden]} LIMIT ${POR_PAGINA} OFFSET :off`,
    { ...r, off: (f.p - 1) * POR_PAGINA });
  const sectores = (await sel<{ s: string }>(`SELECT DISTINCT sector AS s FROM ocupacional.empresas WHERE coalesce(sector, '') <> '' AND deleted_at IS NULL ORDER BY 1`)).map((x) => x.s);
  return { filas: await Promise.all(filas.map(async (x) => ({ ...normal(x), logo: await logoPara(x.logo) }))), total, porPagina: POR_PAGINA, pulso: await pulso(), sectores, perm: permisosEmp(q) };
}

export const normal = (e: EmpresaFila): EmpresaFila => ({ ...e, cantidad_empleados: e.cantidad_empleados == null ? null : Number(e.cantidad_empleados) });
