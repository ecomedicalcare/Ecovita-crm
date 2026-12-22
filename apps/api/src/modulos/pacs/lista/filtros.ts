import { DIAS_POR_VENCER_PACS, ESTADOS_PACS, MODALIDADES_PACS } from '@ecovita/shared';
import { fecha, id, s, sinTildes } from '../comun';

/**
 * WHERE de la lista, el pulso y el CSV (pacsWhereLista del CRM, mismos parámetros). Corrige del CRM: la búsqueda va
 * con parámetros (no se arma el SQL con el texto), sin tildes ni mayúsculas, y también encuentra por pasaporte.
 */
export type FiltrosCrudos = Record<string, string | null | undefined>;
export const DESDE = `FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id`;
export const URGENTE_ACTIVO = `(pe.urgente AND pe.estado NOT IN ('entregado','cancelado'))`;

export function filtros(f: FiltrosCrudos, meses: number, conEstado = true) {
  const w = ['pe.deleted_at IS NULL'], p: Record<string, unknown> = {};
  const ids = s(f.ids).split(',').map(id).filter(Boolean).slice(0, 500);
  if (ids.length) { w.push('pe.id = ANY(:ids)'); p.ids = ids; return { where: w.join(' AND '), p }; }
  const q = s(f.q).trim();
  if (q) {
    w.push(`(sistema.sin_tildes(p.nombre || ' ' || coalesce(p.apellido, '')) LIKE :q OR sistema.sin_tildes(coalesce(p.apellido, '') || ' ' || p.nombre) LIKE :q
      OR p.cedula ILIKE :qd OR p.pasaporte ILIKE :qd OR pe.numero_estudio ILIKE :qd OR sistema.sin_tildes(coalesce(pe.tipo_estudio, '')) LIKE :q)`);
    p.q = `%${sinTildes(q)}%`; p.qd = `%${q}%`;
  }
  const est = s(f.estado) || (s(f.tab) !== 'todos' ? s(f.tab) : '');
  if (conEstado && (ESTADOS_PACS as readonly string[]).includes(est)) { w.push('pe.estado = :estado'); p.estado = est; }
  const mod = s(f.modalidad).toUpperCase();
  if ((MODALIDADES_PACS as readonly string[]).includes(mod)) { w.push('pe.modalidad = :mod'); p.mod = mod; }
  if (s(f.urgente) === '1' || s(f.urgente) === 'true') w.push('pe.urgente');
  // pacs-m2 · F1: solo los estudios con un hallazgo crítico sin aviso registrado (la campana lleva aquí)
  if (s(f.critico) === '1') w.push('EXISTS (SELECT 1 FROM pacs.criticos pc WHERE pc.estudio_id = pe.id AND pc.avisado_en IS NULL AND pc.deleted_at IS NULL)');
  if (id(f.medico)) { w.push('pe.medico_interpreta_id = :med'); p.med = id(f.medico); }
  if (fecha(f.desde)) { w.push('pe.fecha_solicitud::date >= :desde'); p.desde = f.desde; }
  if (fecha(f.hasta)) { w.push('pe.fecha_solicitud::date <= :hasta'); p.hasta = f.hasta; }
  const FIN = `SELECT 1 FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL AND pi.estado_informe = 'final' AND pi.firmado_en IS NOT NULL`;
  const vence = `pi.firmado_en + interval '${meses} months'`, pv = `interval '${DIAS_POR_VENCER_PACS} days'`;
  const v = s(f.vigencia);
  if (v === 'vencido') w.push(`EXISTS (${FIN} AND ${vence} < now())`);
  else if (v === 'por_vencer') w.push(`EXISTS (${FIN} AND ${vence} BETWEEN now() AND now() + ${pv})`);
  else if (v === 'vigente') w.push(`EXISTS (${FIN} AND ${vence} > now() + ${pv})`);
  else if (v === 'sin_informe') w.push(`NOT EXISTS (SELECT 1 FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL AND pi.estado_informe = 'final')`);
  return { where: w.join(' AND '), p };
}
