import { guardarArchivo } from '@/lib/archivos';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Quien } from '../comun';
import { medidas } from './medidas';
import { exigirSinFirma } from '../estudio/candado';

/**
 * guardar_collage del CRM: la lámina (PNG o JPG) llega como ARCHIVO (no base64) a la resolución real de las imágenes
 * y se guarda en la carpeta privada con su receta (JSON validado y re-serializado, nunca se ejecuta). Con `archivo_id`
 * reemplaza un collage existente (la versión anterior queda en la papelera). Mejora sobre el CRM: allí la lámina se
 * mandaba en base64 y, si pasaba de ~7 MB, se bajaba la resolución hasta la de la vista previa (salía pixelada).
 */
const MB60 = 60 * 1024 * 1024;
const contar = `UPDATE pacs.estudios SET total_imagenes = (SELECT count(*) FROM pacs.archivos a WHERE a.estudio_id = :e AND a.deleted_at IS NULL), actualizado_por = :u WHERE id = :e`;

function receta(txt: unknown): string {
  let r: unknown;
  try { r = JSON.parse(s(txt)); } catch { throw err('La receta del collage no es válida.'); }
  if (!r || typeof r !== 'object' || Array.isArray(r)) throw err('La receta del collage no es válida.');
  const j = JSON.stringify({ ...(r as object), tipo: 'collage' });
  if (j.length > 65000) throw err('La receta del collage es demasiado grande. Quita algunas imágenes o ajustes.');
  return j;
}

export async function guardarCollage(q: Quien, f: FormData, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para guardar collages.');
  const a = f.get('imagen');
  if (!(a instanceof File)) throw err('No se recibió la imagen del collage.', 400, 'archivo');
  if (a.size > MB60) throw err('El collage pasa de 60 MB: usa menos imágenes o la calidad 300 ppp.', 413, 'archivo');
  const e = await uno<{ id: number; estado: string; numero: string }>(`SELECT id::int, estado, numero_estudio AS numero FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL`, { id: id(f.get('estudio_id')) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  if (e.estado === 'cancelado') throw err('El estudio está cancelado: reábrelo para guardar collages.', 409, 'cancelado');
  await exigirSinFirma(e.id, 'cambiar sus collages'); // pacs-m1 (PAC-2)
  const rec = receta(f.get('receta'));
  const editar = id(f.get('archivo_id'));
  if (editar && !(await uno(`SELECT 1 FROM pacs.archivos WHERE id = :a AND estudio_id = :e AND deleted_at IS NULL AND coalesce(anotacion, '') LIKE '%"tipo":"collage"%'`, { a: editar, e: e.id })))
    throw err('El collage que intentas editar no existe.', 404, 'no_encontrado');
  const b = Buffer.from(await a.arrayBuffer());
  const g = await guardarArchivo(`pacs/${e.id}`, b, { maxBytes: MB60, aceptar: ['png', 'jpg'] });
  const m = medidas(b), nombre = s(f.get('nombre')).replace(/[\\/<>:"|?*\u0000-\u001f]/g, '_').slice(0, 120) || 'Collage de imágenes';
  const archivoId = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_imgs_${e.id}` }, c);
    await exigirSinFirma(e.id, 'cambiar sus collages', c); // otra pestaña pudo firmar mientras tanto
    let orden: number | null = null;
    if (editar) {
      orden = Number((await uno<{ o: number }>('SELECT orden::int AS o FROM pacs.archivos WHERE id = :a', { a: editar }, c))?.o ?? 0) || null;
      await ej(`UPDATE pacs.archivos SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Reemplazado por una versión nueva del collage' WHERE id = :a`, { u: q.uid, a: editar }, c);
    }
    const r = await uno<{ id: number }>(`INSERT INTO pacs.archivos (estudio_id, nombre_archivo, nombre_original, ruta_relativa, tipo_mime, extension, tamano_bytes,
        ancho_px, alto_px, es_clave, anotacion, orden, subido_por, creado_en)
      VALUES (:e, :f, :n, :r, :m, :x, :t, :w, :h, false, :a, coalesce(:o, (SELECT coalesce(max(orden), 0) + 1 FROM pacs.archivos WHERE estudio_id = :e)), :u, now()) RETURNING id::int`,
    { e: e.id, f: `collage_${g.ruta.split('/').pop()}`, n: `${nombre}.${g.ext}`, r: g.ruta, m: g.mime, x: g.ext, t: b.length, w: m?.w ?? null, h: m?.h ?? null, a: rec, o: orden, u: q.uid }, c);
    await ej(contar, { e: e.id, u: q.uid }, c);
    return r!.id;
  });
  await log(q, editar ? 'pacs_collage_editar' : 'pacs_collage_guardar', `Collage #${archivoId}${editar ? ` (reemplaza al #${editar})` : ''} ${editar ? 'actualizado' : 'guardado'} en ${e.numero} (${m ? `${m.w} × ${m.h} px` : 'sin medidas'})`, p, e.id);
  return { ok: true, archivo_id: archivoId, msg: editar ? 'Collage actualizado correctamente.' : 'Collage guardado correctamente.' };
}

/** Receta de un collage guardado (para volver a abrirlo en el editor). */
export async function recetaCollage(archivoId: unknown) {
  const a = await uno<{ r: string }>(`SELECT anotacion AS r FROM pacs.archivos WHERE id = :id AND deleted_at IS NULL`, { id: id(archivoId) });
  if (!a) throw err('Collage no encontrado.', 404, 'no_encontrado');
  try { const r = JSON.parse(s(a.r)); return { receta: r && r.tipo === 'collage' ? r : null }; } catch { return { receta: null }; }
}
