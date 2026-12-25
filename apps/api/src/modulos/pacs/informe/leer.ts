import type { ClasePlantillaPacs, DatosInformePacs, EstadoInformePacs, InformePacs, PlantillaInformePacs, VersionInformePacs } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { err, id as idDe, nombreMed, s } from '../comun';
import { htmlSeguro } from './html';

/**
 * Lecturas del informe (pacs.php?modo=informe + get_historial_versiones + get_plantillas del CRM): el informe con sus
 * 4 secciones, las versiones firmadas (con el motivo de cada corrección) y las plantillas rápidas del estudio: primero
 * las de su modalidad y tipo; si no hay, las de la modalidad (deModalidad = true).
 */
type F = Record<string, unknown>;
const TXT = (a = '') => `${a}tecnica, ${a}hallazgos, ${a}conclusion, ${a}recomendaciones`;
const textos = (r: F) => ({ tecnica: htmlSeguro(r.tecnica), hallazgos: htmlSeguro(r.hallazgos), conclusion: htmlSeguro(r.conclusion), recomendaciones: htmlSeguro(r.recomendaciones) });
const FH = (c: string) => `to_char(${c}, 'YYYY-MM-DD HH24:MI:SS')`;

export async function leerInforme(estudioId: number): Promise<InformePacs | null> {
  const r = await uno<F>(`SELECT id::int, estado_informe AS e, coalesce(version, 1)::int AS v, medico_firmante_id::int AS fid, plantilla_id::int AS pid,
      ${FH('firmado_en')} AS f, ${FH('coalesce(actualizado_en, creado_en)')} AS a, to_char(coalesce(actualizado_en, creado_en), 'YYYY-MM-DD HH24:MI:SS.US') AS b,
      coalesce(critico, false) AS crit, coalesce(critico_texto, '') AS ctx, ${TXT()}
    FROM pacs.informes WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { e: estudioId });
  if (!r) return null;
  return { id: Number(r.id), estado: (s(r.e) || 'borrador') as EstadoInformePacs, version: Number(r.v) || 1, firmante_id: r.fid ? Number(r.fid) : null,
    plantilla_id: r.pid ? Number(r.pid) : null, firmado: (r.f as string) ?? null, actualizado: (r.a as string) ?? null, base: s(r.b), critico: !!r.crit, critico_texto: s(r.ctx), ...textos(r) };
}

export async function versionesInforme(estudioId: number): Promise<VersionInformePacs[]> {
  const r = await sel<F>(`SELECT v.id::int, coalesce(v.version, 1)::int AS v, ${FH('coalesce(v.firmado_en, v.creado_en)')} AS f, v.motivo_cambio AS mot,
      coalesce(${nombreMed('m')}, '—') AS med, ${TXT('v.')}
    FROM pacs.informes_versiones v LEFT JOIN clinico.medicos m ON m.id = v.medico_firmante_id
    WHERE v.estudio_id = :e AND v.deleted_at IS NULL ORDER BY v.version DESC, v.id DESC`, { e: estudioId });
  return r.map((x) => ({ id: Number(x.id), version: Number(x.v), firmado: (x.f as string) ?? null, firmante: s(x.med), motivo: (x.mot as string) || null, ...textos(x) }));
}

export async function plantillasDe(modalidad: string, tipo: string) {
  const q = (conTipo: boolean) => sel<F>(`SELECT id::int, nombre, modalidad, coalesce(tipo_estudio, '') AS tipo, coalesce(clasificacion, 'normal') AS cl, pareja_id::int AS par,
      tecnica_base AS tecnica, hallazgos_base AS hallazgos, conclusion_base AS conclusion, recomendaciones_base AS recomendaciones
    FROM pacs.plantillas_informe WHERE coalesce(activa, true) AND deleted_at IS NULL AND modalidad = :m ${conTipo ? 'AND tipo_estudio = :t' : ''}
    ORDER BY orden NULLS LAST, nombre`, { m: modalidad, t: tipo });
  let r = tipo ? await q(true) : [], deModalidad = false;
  if (!r.length) { r = await q(false); deModalidad = !!tipo && r.length > 0; }
  const plantillas: PlantillaInformePacs[] = r.map((x) => ({ id: Number(x.id), nombre: s(x.nombre), modalidad: s(x.modalidad), tipo: s(x.tipo),
    clasificacion: (x.cl === 'patologica' ? 'patologica' : 'normal') as ClasePlantillaPacs, pareja: x.par ? Number(x.par) : null, ...textos(x) }));
  return { plantillas, deModalidad };
}

/** Todo lo de la página del informe en una sola llamada (accion=informe&id=N). */
export async function datosInforme(idEstudio: unknown): Promise<DatosInformePacs> {
  const e = await uno<F>('SELECT id::int, modalidad, coalesce(tipo_estudio, \'\') AS tipo FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL', { id: idDe(idEstudio) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  const [informe, versiones, pl] = await Promise.all([leerInforme(Number(e.id)), versionesInforme(Number(e.id)), plantillasDe(s(e.modalidad), s(e.tipo))]);
  return { informe, versiones, ...pl };
}
