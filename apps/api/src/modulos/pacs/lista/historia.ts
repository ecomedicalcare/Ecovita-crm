import type { EstudioLineaPacs, LineaPacs } from '@ecovita/shared';
import { tituloEstudioPacs } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { EDAD, err, id, nOrNull, s, vigenciaMeses } from '../comun';
import { aFila, sqlFilas } from './filas';

/**
 * Historia de imágenes del paciente (get_linea_tiempo del CRM): todos sus estudios activos, del más nuevo al más viejo
 * (200 como máximo), con su informe, la impresión diagnóstica en texto corto y la primera imagen (sin collages).
 */
export async function historia(pacienteId: unknown, estudioId: unknown): Promise<LineaPacs> {
  let pid = id(pacienteId);
  if (!pid && id(estudioId)) pid = Number((await uno<{ pid: number }>('SELECT paciente_id::int AS pid FROM pacs.estudios WHERE id = :e AND deleted_at IS NULL', { e: id(estudioId) }))?.pid ?? 0);
  if (!pid) throw err('Paciente no encontrado.', 404, 'no_encontrado');
  const p = await uno<Record<string, unknown>>(`SELECT p.id::int, p.nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.sexo, '') AS sexo, ${EDAD} AS edad
    FROM clinico.pacientes p WHERE p.id = :pid`, { pid });
  if (!p) throw err('Paciente no encontrado.', 404, 'no_encontrado');
  const meses = await vigenciaMeses();
  const filas = await sel<Record<string, unknown>>(sqlFilas(meses, 'pe.paciente_id = :pid AND pe.deleted_at IS NULL', 'pe.fecha_solicitud DESC, pe.id DESC', 'LIMIT 200')
    .replace('SELECT pe.id::int,', `SELECT pi.conclusion AS concl, pe.id::int,`), { pid });
  const ids = filas.map((r) => Number(r.id));
  const thumbs = ids.length ? await sel<{ e: number; a: number }>(`SELECT DISTINCT ON (a.estudio_id) a.estudio_id::int AS e, a.id::int AS a FROM pacs.archivos a
      WHERE a.estudio_id = ANY(:ids) AND a.deleted_at IS NULL AND a.tipo_mime LIKE 'image/%' AND coalesce(a.nombre_archivo, '') NOT LIKE 'collage\\_%'
      AND coalesce(a.anotacion, '') NOT LIKE '%"tipo":"collage"%' ORDER BY a.estudio_id, a.es_clave DESC NULLS LAST, a.orden, a.id`, { ids }) : [];
  const estudios = filas.map((r): EstudioLineaPacs => {
    const f = aFila(r);
    return {
      id: f.id, numero: f.numero, modalidad: f.modalidad, tipo: tituloEstudioPacs(f.tipo), region: f.region, lado: f.lado, estado: f.estado, urgente: f.urgente, solicitado: f.solicitado,
      realizado: f.realizado, entregado: f.entregado, imagenes: f.imagenes, solicitante: f.solicitante, interpreta: f.interpreta?.nombre ?? null,
      interpreta_sexo: f.interpreta?.sexo ?? null, interpreta_esp: f.interpreta?.esp ?? null, informe: f.informe, conclusion: textoCorto(s(r.concl)),
      thumb: thumbs.find((t) => t.e === f.id)?.a ?? null,
    };
  });
  return { paciente: { id: Number(p.id), nombre: s(p.nombre), apellido: s(p.apellido), cedula: s(p.cedula), sexo: s(p.sexo), edad: nOrNull(p.edad) }, estudios, vigenciaMeses: meses };
}

/** El HTML del informe no viaja a la lista: texto plano de 140 caracteres. */
export function textoCorto(html: string, max = 140) {
  const t = html.replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
