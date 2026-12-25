import { uno } from '@/lib/pg';
import { leerArchivo, responderArchivo } from '@/lib/archivos';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Quien } from '../comun';

/**
 * Ver o descargar una imagen o PDF del estudio. Los archivos clínicos nunca tienen una ruta pública: salen por la API,
 * con sesión y permiso (puede_ver_pacs). Las miniaturas y el visor no se anotan en la bitácora; abrir el original aparte o descargarlo sí.
 * Los del CRM (legacy) se leen de su copia en la carpeta de Ecognia (des-1, Migración › Archivos del CRM).
 */
export async function verArchivo(q: Quien, archivoId: unknown, modo: string, p: Peticion): Promise<Response> {
  exigir(puede(q, 'puede_ver_pacs'), 'No tienes permiso para ver imágenes.');
  const a = await uno<Record<string, unknown>>(`SELECT a.ruta_relativa, a.video_ruta, lower(coalesce(a.extension, '')) AS ext, coalesce(a.nombre_original, a.nombre_archivo, 'imagen') AS nombre,
      e.id::int AS eid, e.numero_estudio FROM pacs.archivos a JOIN pacs.estudios e ON e.id = a.estudio_id
    WHERE a.id = :id AND a.deleted_at IS NULL AND e.deleted_at IS NULL`, { id: id(archivoId) });
  if (!a) throw err('Imagen no encontrada.', 404, 'no_encontrado');
  if (modo === 'video') { // pacs-d3b: el clip del ecógrafo en MP4
    if (!a.video_ruta) throw err('Esta imagen no tiene video.', 404, 'no_encontrado');
    return responderArchivo(await leerArchivo(s(a.video_ruta)), 'mp4', `${s(a.nombre).replace(/\.\w+$/, '')}.mp4`);
  }
  const b = await leerArchivo(s(a.ruta_relativa));
  const ext = s(a.ext) === 'jpeg' ? 'jpg' : s(a.ext);
  if (modo === 'ver' || modo === 'descargar') await log(q, modo === 'descargar' ? 'pacs_descargar_imagen' : 'pacs_ver_imagen', `Imagen «${s(a.nombre)}» de ${s(a.numero_estudio)}`, p, Number(a.eid));
  return responderArchivo(b, ext, s(a.nombre), modo === 'descargar');
}
