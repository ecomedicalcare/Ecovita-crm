import type { ModuloDashId, RangoInfo } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { serieDe } from '../reportes/rango';

/**
 * Tendencia y distribución de cada módulo del PHP (dashboard-data.php › dtrend y ddist): la mini gráfica de la tarjeta y
 * las gráficas del detalle. `dia` es la expresión de la fecha YA en día de Santo Domingo (date), así una columna `date`
 * no se corre de día. Médicos solo con permiso de Agenda (lo revisa quien llama).
 */
type Dist = { k: string; n: number }[];
export interface Tendencia { serie: number[] | null; dist: Dist | null; dist_t?: string; dist2?: Dist | null; dist2_t?: string }
const TZ = (c: string) => `(${c} AT TIME ZONE 'America/Santo_Domingo')::date`;
const EN = (dia: string) => `${dia} BETWEEN :d::date AND :h::date`;
interface Def { serie?: { tabla: string; dia: string; where?: string }; dist?: [string, string]; dist2?: [string, string] }
const DEFS: Partial<Record<ModuloDashId, Def>> = {
  pacientes: { serie: { tabla: 'clinico.pacientes', dia: TZ('creado_en'), where: 'activo' } },
  medicos: { dist: ['Citas completadas por médico', `SELECT trim(concat_ws(' ', m.nombre, m.apellido)) AS k, count(*)::int AS n FROM agenda.citas c JOIN clinico.medicos m ON m.id = c.medico_id
    WHERE c.deleted_at IS NULL AND c.estado = 'completada' AND ${EN(TZ('c.fecha'))} GROUP BY 1 ORDER BY 2 DESC LIMIT 6`] },
  empresas: { serie: { tabla: 'clinico.evaluaciones', dia: TZ('creado_en'), where: 'empresa_id IS NOT NULL' },
    dist: ['Evaluaciones por empresa', `SELECT coalesce(nullif(trim(e.nombre_comercial), ''), e.nombre) AS k, count(*)::int AS n FROM clinico.evaluaciones v
      JOIN ocupacional.empresas e ON e.id = v.empresa_id WHERE v.deleted_at IS NULL AND ${EN(TZ('v.creado_en'))} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`] },
  evaluacion: { serie: { tabla: 'clinico.evaluaciones', dia: TZ('creado_en') },
    dist: ['Por estado', `SELECT coalesce(estado, 'sin estado') AS k, count(*)::int AS n FROM clinico.evaluaciones WHERE deleted_at IS NULL AND ${EN(TZ('creado_en'))} GROUP BY 1 ORDER BY 2 DESC`] },
  notas: { serie: { tabla: 'clinico.notas_evolucion', dia: `coalesce(fecha_nota, ${TZ('creado_en')})` },
    dist: ['Por estado', `SELECT coalesce(estado, 'sin estado') AS k, count(*)::int AS n FROM clinico.notas_evolucion WHERE deleted_at IS NULL
      AND ${EN(`coalesce(fecha_nota, ${TZ('creado_en')})`)} GROUP BY 1 ORDER BY 2 DESC`] },
  documentos: { serie: { tabla: 'documentos.medico_legales', dia: TZ('fecha_firma'), where: `estado = 'firmado' AND revocado_at IS NULL` },
    dist: ['Por estado', `SELECT coalesce(estado, 'sin estado') AS k, count(*)::int AS n FROM documentos.medico_legales WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC`] },
  items: { dist: ['Por tipo', `SELECT coalesce(nullif(tipo_item, ''), 'otro') AS k, count(*)::int AS n FROM finanzas.items WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC`] },
  certificados: { serie: { tabla: 'documentos.certificados', dia: TZ('fecha_emision') },
    dist: ['Por tipo', `SELECT coalesce(nullif(tipo_certificado, ''), 'Otro') AS k, count(*)::int AS n FROM documentos.certificados WHERE deleted_at IS NULL
      AND ${EN(TZ('fecha_emision'))} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`] },
  pacs: { serie: { tabla: 'pacs.estudios', dia: TZ('fecha_solicitud') },
    dist: ['Por modalidad', `SELECT coalesce(nullif(modalidad, ''), 'Otro') AS k, count(*)::int AS n FROM pacs.estudios WHERE deleted_at IS NULL
      AND ${EN(TZ('fecha_solicitud'))} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`],
    dist2: ['Por estado (todos)', `SELECT coalesce(estado, 'sin estado') AS k, count(*)::int AS n FROM pacs.estudios WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC`] },
  recetas: { serie: { tabla: 'documentos.recetas', dia: TZ('fecha_emision'), where: `estado <> 'anulada'` } },
};

const claveDe = (dia: string, agr: RangoInfo['agrupar']) =>
  agr === 'semana' ? `date_trunc('week', ${dia})::date::text` : agr === 'mes' ? `date_trunc('month', ${dia})::date::text` : `${dia}::text`;

export async function tendencia(id: ModuloDashId, R: RangoInfo, keys: string[], agenda: boolean): Promise<Tendencia> {
  const d = DEFS[id];
  if (!d || (id === 'medicos' && !agenda)) return { serie: null, dist: null };
  const p = { d: R.desde, h: R.hasta_calc };
  const [serie, dist, dist2] = await Promise.all([
    d.serie ? sel<{ k: string; t: number }>(`SELECT ${claveDe(d.serie.dia, R.agrupar)} AS k, count(*)::float AS t FROM ${d.serie.tabla}
      WHERE deleted_at IS NULL ${d.serie.where ? `AND ${d.serie.where}` : ''} AND ${EN(d.serie.dia)} GROUP BY 1`, p) : null,
    d.dist ? sel<{ k: string; n: number }>(d.dist[1], p) : null,
    d.dist2 ? sel<{ k: string; n: number }>(d.dist2[1], p) : null,
  ]);
  return {
    serie: serie ? serieDe(serie, keys) : null,
    dist: dist?.length ? dist : null, dist_t: d.dist?.[0],
    dist2: dist2?.length ? dist2 : null, dist2_t: d.dist2?.[0],
  };
}
