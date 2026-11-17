import type { FichaVad, MedFicha, MedFila, PaginaVad, ResumenVad } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';

/**
 * Lecturas del Vademécum (vademecum-actions.php: listar, resumen, ficha, duplicado, buscar). El uso real sale de las
 * recetas emitidas en Recetas y Órdenes (documentos.indicacion_medicamentos.vademecum_id) en los últimos 90 días.
 */
type F = Record<string, string | null>;
const POR = 12;
const vacio = (c: string) => `coalesce(${c}, '') = ''`;
const ACT = 'coalesce(m.activo, true)';
const USO90 = `SELECT im.vademecum_id AS id, count(*)::int AS n, max(i.fecha_emision)::text AS ultima FROM documentos.indicacion_medicamentos im
  JOIN documentos.indicaciones i ON i.id = im.indicacion_id WHERE im.vademecum_id IS NOT NULL AND im.deleted_at IS NULL AND i.deleted_at IS NULL
  AND i.fecha_emision >= current_date - 90 GROUP BY im.vademecum_id`;
export const COLS = `m.id::int, m.nombre_comercial, m.principio_activo, m.concentracion, m.forma_farmaceutica, m.laboratorio, m.categoria, m.dosis_usual,
  coalesce(m.es_controlado, false) AS es_controlado, coalesce(m.requiere_receta, true) AS requiere_receta, ${ACT} AS activo, m.via_usual, m.frecuencia_usual, m.duracion_usual`;

export async function listar(f: F): Promise<PaginaVad> {
  const w = ['m.deleted_at IS NULL'];
  const p: Record<string, unknown> = {};
  const vista = f.vista ?? 'todos';
  w.push(vista === 'inactivos' ? `NOT ${ACT}` : ACT);
  if (vista === 'controlados') w.push('coalesce(m.es_controlado, false)');
  else if (vista === 'receta') w.push('coalesce(m.requiere_receta, true)');
  else if (vista === 'libre') w.push('NOT coalesce(m.requiere_receta, true) AND NOT coalesce(m.es_controlado, false)');
  else if (vista === 'incompletos') w.push(`(${vacio('m.principio_activo')} OR ${vacio('m.dosis_usual')} OR ${vacio('m.frecuencia_usual')})`);
  const q = (f.q ?? '').trim();
  if (q) { w.push('(m.nombre_comercial ILIKE :q OR m.principio_activo ILIKE :q OR m.categoria ILIKE :q OR m.laboratorio ILIKE :q)'); p.q = `%${q}%`; }
  if (f.categoria) { w.push('m.categoria = :cat'); p.cat = f.categoria; }
  if (f.forma) { w.push('m.forma_farmaceutica = :forma'); p.forma = f.forma; }
  const where = w.join(' AND ');
  const orden = ({ az: 'm.nombre_comercial ASC', za: 'm.nombre_comercial DESC', uso: 'usos DESC, m.nombre_comercial ASC', recientes: 'm.id DESC' } as Record<string, string>)[f.orden ?? 'az'] ?? 'm.nombre_comercial ASC';
  const total = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM documentos.medicamentos m WHERE ${where}`, p))?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / POR)), page = Math.min(pages, Math.max(1, Number(f.page) || 1)), off = (page - 1) * POR;
  const rows = await sel<Record<string, unknown>>(`SELECT ${COLS}, NOT ${vacio('m.indicaciones')} AS tiene_ind, NOT ${vacio('m.contraindicaciones')} AS tiene_contra,
      coalesce(u.n, 0)::int AS usos, u.ultima FROM documentos.medicamentos m LEFT JOIN (${USO90}) u ON u.id = m.id WHERE ${where} ORDER BY ${orden} LIMIT ${POR} OFFSET ${off}`, p);
  const items = rows.map((r) => {
    const m = r as unknown as MedFila, falta: string[] = [];
    if (!m.principio_activo?.trim()) falta.push('principio activo');
    if (!m.concentracion?.trim()) falta.push('concentración');
    if (!m.dosis_usual?.trim()) falta.push('dosis usual');
    if (!m.frecuencia_usual?.trim()) falta.push('posología sugerida');
    if (!m.tiene_contra) falta.push('contraindicaciones');
    return { ...m, falta };
  });
  return { items, total, page, pages, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
}

export async function resumen(): Promise<ResumenVad> {
  const a = 'coalesce(activo, true)';
  const c = (await uno<ResumenVad['catalogo']>(`SELECT count(*) FILTER (WHERE ${a})::int AS activos, count(*) FILTER (WHERE NOT ${a})::int AS inactivos,
      count(*) FILTER (WHERE ${a} AND coalesce(es_controlado, false))::int AS controlados, count(*) FILTER (WHERE ${a} AND coalesce(requiere_receta, true))::int AS receta,
      count(*) FILTER (WHERE ${a} AND NOT coalesce(requiere_receta, true) AND NOT coalesce(es_controlado, false))::int AS libre,
      count(DISTINCT categoria) FILTER (WHERE ${a} AND NOT ${vacio('categoria')})::int AS categorias,
      count(*) FILTER (WHERE ${a} AND NOT ${vacio('principio_activo')})::int AS c_pa, count(*) FILTER (WHERE ${a} AND NOT ${vacio('dosis_usual')})::int AS c_dosis,
      count(*) FILTER (WHERE ${a} AND NOT ${vacio('frecuencia_usual')})::int AS c_poso, count(*) FILTER (WHERE ${a} AND NOT ${vacio('contraindicaciones')})::int AS c_contra
    FROM documentos.medicamentos WHERE deleted_at IS NULL`))!;
  const R90 = `FROM documentos.indicacion_medicamentos im JOIN documentos.indicaciones i ON i.id = im.indicacion_id
    WHERE i.fecha_emision >= current_date - 90 AND im.deleted_at IS NULL AND i.deleted_at IS NULL`;
  const top = await sel<{ n: string; c: number }>(`SELECT coalesce(m.nombre_comercial, im.nombre_medicamento) AS n, count(*)::int AS c ${R90.replace('WHERE', 'LEFT JOIN documentos.medicamentos m ON m.id = im.vademecum_id WHERE')}
    GROUP BY 1 ORDER BY c DESC LIMIT 6`);
  const fuera = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${R90} AND im.vademecum_id IS NULL`))?.n ?? 0);
  const categorias = await sel<{ c: string; n: number }>(`SELECT categoria AS c, count(*)::int AS n FROM documentos.medicamentos WHERE ${a} AND deleted_at IS NULL AND NOT ${vacio('categoria')} GROUP BY categoria ORDER BY n DESC, categoria`);
  const formas = (await sel<{ f: string }>(`SELECT DISTINCT forma_farmaceutica AS f FROM documentos.medicamentos WHERE deleted_at IS NULL AND NOT ${vacio('forma_farmaceutica')} ORDER BY f`)).map((x) => x.f);
  const inc = Number((await uno<{ n: number }>(`SELECT count(*)::int AS n FROM documentos.medicamentos WHERE ${a} AND deleted_at IS NULL AND (${vacio('principio_activo')} OR ${vacio('dosis_usual')} OR ${vacio('frecuencia_usual')})`))?.n ?? 0);
  return { ts: new Date().toISOString(), catalogo: c, top, fuera_catalogo: fuera, categorias, formas, incompletos: inc };
}

export async function ficha(id: number): Promise<FichaVad> {
  const m = await uno<MedFicha>(`SELECT ${COLS}, m.indicaciones, m.contraindicaciones, m.reacciones_adversas FROM documentos.medicamentos m WHERE m.id = :id AND m.deleted_at IS NULL`, { id });
  if (!m) throw new HttpError(404, 'Medicamento no encontrado.', 'no_encontrado');
  const J = `FROM documentos.indicacion_medicamentos im JOIN documentos.indicaciones i ON i.id = im.indicacion_id WHERE im.vademecum_id = :id AND im.deleted_at IS NULL AND i.deleted_at IS NULL`;
  const u = await uno<{ total: number; n90: number; ultima: string | null }>(`SELECT count(*)::int AS total, count(*) FILTER (WHERE i.fecha_emision >= current_date - 90)::int AS n90, max(i.fecha_emision)::text AS ultima ${J}`, { id });
  const pacientes = await sel<{ id: number; nombre: string; fecha: string; veces: number }>(`SELECT p.id::int, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre, max(i.fecha_emision)::text AS fecha, count(*)::int AS veces
    ${J.replace('WHERE', 'JOIN clinico.pacientes p ON p.id = i.paciente_id WHERE')} GROUP BY p.id ORDER BY fecha DESC LIMIT 6`, { id });
  const pautas = await sel<{ dosis: string | null; frecuencia: string | null; duracion: string | null; n: number }>(`SELECT im.dosis, im.frecuencia, im.duracion, count(*)::int AS n
    FROM documentos.indicacion_medicamentos im WHERE im.vademecum_id = :id AND im.deleted_at IS NULL AND NOT ${vacio('im.frecuencia')} GROUP BY 1, 2, 3 ORDER BY n DESC LIMIT 3`, { id });
  return { medicamento: m, uso: { total: u?.total ?? 0, n90: u?.n90 ?? 0, ultima: u?.ultima ?? null, pacientes, pautas } };
}

export async function duplicado(nombre: string, conc: string, excepto = 0) {
  return (await uno<{ id: number; nombre_comercial: string; concentracion: string | null; activo: boolean }>(`SELECT id::int, nombre_comercial, concentracion, coalesce(activo, true) AS activo
    FROM documentos.medicamentos WHERE deleted_at IS NULL AND lower(trim(nombre_comercial)) = lower(trim(:n)) AND lower(trim(coalesce(concentracion, ''))) = lower(trim(:c)) AND id <> :x LIMIT 1`,
    { n: nombre, c: conc, x: excepto })) ?? null;
}

/** Todo el catálogo para «Descargar Excel» (activos, o todos con `inactivos`). */
export async function exportar(inactivos: boolean) {
  return sel<Record<string, unknown>>(`SELECT ${COLS}, m.indicaciones, m.contraindicaciones, m.reacciones_adversas FROM documentos.medicamentos m
    WHERE m.deleted_at IS NULL ${inactivos ? '' : `AND ${ACT}`} ORDER BY m.nombre_comercial`);
}
