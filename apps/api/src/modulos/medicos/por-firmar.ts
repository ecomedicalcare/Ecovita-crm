import type { ClasePorFirmar, PorFirmar } from '@ecovita/shared';
import { F } from '../pacientes/ficha';
import { sel } from '../pacientes/filtros';
import { nombreDe, nulo } from './comun';

/**
 * Documentos en borrador que le toca firmar a un médico: evaluaciones, notas de evolución e informes de PACS. Lo usan
 * «Mi día» y el panel del médico. De cada estudio cuenta solo su último informe, el que abre PACS. `id` nulo = los de todos (solo lo pide el superadmin).
 */
export const SQL_POR_FIRMAR: Record<ClasePorFirmar, string> = {
  evaluacion: `SELECT 'evaluacion' AS clase, x.id, x.codigo, x.creado_en AS f, x.paciente_id FROM clinico.evaluaciones x
    WHERE (:id::bigint IS NULL OR x.medico_firma_id = :id) AND x.estado = 'borrador' AND x.deleted_at IS NULL`,
  nota: `SELECT 'nota' AS clase, x.id, x.codigo, x.creado_en AS f, x.paciente_id FROM clinico.notas_evolucion x
    WHERE (:id::bigint IS NULL OR x.medico_firma_id = :id) AND x.estado = 'borrador' AND x.deleted_at IS NULL`,
  informe: `SELECT 'informe' AS clase, e.id, e.numero_estudio AS codigo, x.creado_en AS f, e.paciente_id FROM pacs.informes x
    JOIN pacs.estudios e ON e.id = x.estudio_id AND e.deleted_at IS NULL
    WHERE (:id::bigint IS NULL OR x.medico_firmante_id = :id) AND coalesce(x.estado_informe, 'borrador') = 'borrador' AND x.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM pacs.informes y WHERE y.estudio_id = x.estudio_id AND y.id > x.id AND y.deleted_at IS NULL)`,
};

export async function porFirmar(id: number | null, clases: ClasePorFirmar[], tope: number): Promise<{ total: number; filas: PorFirmar[] }> {
  if (!clases.length) return { total: 0, filas: [] };
  const r = await sel<Record<string, unknown>>(
    `SELECT d.clase, d.id, d.codigo, ${F('d.f')} AS fecha, p.nombre, p.apellido, count(*) OVER ()::int AS total
       FROM (${clases.map((c) => SQL_POR_FIRMAR[c]).join(' UNION ALL ')}) d LEFT JOIN clinico.pacientes p ON p.id = d.paciente_id
      ORDER BY d.f DESC NULLS LAST, d.id DESC LIMIT :tope`, { id, tope });
  return {
    total: Number(r[0]?.total) || 0,
    filas: r.map((x) => ({ clase: x.clase as ClasePorFirmar, id: Number(x.id), codigo: nulo(x.codigo), fecha: nulo(x.fecha), paciente: nombreDe(x) })),
  };
}
