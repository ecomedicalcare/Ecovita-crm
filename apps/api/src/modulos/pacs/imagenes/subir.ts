import type { ArchivoPacs } from '@ecovita/shared';
import { guardarArchivo } from '@/lib/archivos';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, texto, type Quien } from '../comun';
import { medidas } from './medidas';
import { exigirSinFirma } from '../estudio/candado';

/**
 * subir_imagen y eliminar_imagen del CRM. Cada archivo va a la carpeta PRIVADA (nunca a una ruta pública), con el tipo
 * decidido por su contenido (JPG, PNG, GIF, WEBP o PDF; 25 MB). La primera imagen pasa el estudio de «solicitado» a
 * «en proceso». total_imagenes se recalcula. Mejoras: eliminar deja el archivo en la papelera (deleted_at) en vez de
 * borrarlo del disco, y la nota de la imagen se limpia y recorta (en el CRM una nota larga rompía la subida).
 */
const MB25 = 25 * 1024 * 1024, MB200 = 200 * 1024 * 1024;
const contar = `UPDATE pacs.estudios SET total_imagenes = (SELECT count(*) FROM pacs.archivos a WHERE a.estudio_id = :e AND a.deleted_at IS NULL), actualizado_por = :u WHERE id = :e`;

async function abierto(estudioId: number) {
  const e = await uno<{ id: number; estado: string; numero: string }>(`SELECT id::int, estado, numero_estudio AS numero FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL`, { id: estudioId });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  if (e.estado === 'cancelado') throw err('El estudio está cancelado: reábrelo para cambiar sus imágenes.', 409, 'cancelado');
  await exigirSinFirma(e.id, 'cambiar sus imágenes'); // pacs-m1 (PAC-2)
  return e;
}

/**
 * pacs-d5a · «Capturar desde el equipo»: un clip grabado de la salida de video llega como MP4 (hasta 200 MB) junto a su
 * primer cuadro en PNG, igual que los clips del puente (video_ruta); el cuadro es la imagen que se ve en la miniatura.
 */
export async function subir(q: Quien, estudioId: unknown, archivo: File, nota: unknown, clave: boolean, p: Peticion, video?: File): Promise<{ archivo: ArchivoPacs; estado: string; msg: string }> {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para subir imágenes.');
  const e = await abierto(id(estudioId));
  if (archivo.size > MB25) throw err('El archivo excede el límite de 25 MB.', 413, 'archivo');
  const b = Buffer.from(await archivo.arrayBuffer());
  const g = await guardarArchivo(`pacs/${e.id}`, b, { maxBytes: MB25, aceptar: ['jpg', 'png', 'gif', 'webp', 'pdf'] });
  if (video && (g.ext === 'pdf' || video.size > MB200)) throw err(g.ext === 'pdf' ? 'El clip va con su primer cuadro en imagen.' : 'El clip excede el límite de 200 MB.', 413, 'archivo');
  const gv = video ? { ...(await guardarArchivo(`pacs/${e.id}`, Buffer.from(await video.arrayBuffer()), { maxBytes: MB200, aceptar: ['mp4'] })), bytes: video.size } : null;
  const m = g.ext === 'pdf' ? null : medidas(b);
  const nombre = (archivo.name || `imagen.${g.ext}`).replace(/[\\/<>:"|?*\u0000-\u001f]/g, '_').slice(0, 160);
  const anot = texto(nota, 2000);
  const r = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_imgs_${e.id}` }, c); // subidas a la vez: el conteo y el orden no se pisan
    await exigirSinFirma(e.id, 'cambiar sus imágenes', c);
    const a = await uno<{ id: number; orden: number }>(`INSERT INTO pacs.archivos (estudio_id, nombre_archivo, nombre_original, ruta_relativa, tipo_mime, extension, tamano_bytes,
        ancho_px, alto_px, es_clave, anotacion, orden, subido_por, creado_en, es_cine, video_ruta, video_bytes)
      VALUES (:e, :f, :n, :r, :m, :x, :t, :w, :h, :k, :a, (SELECT coalesce(max(orden), 0) + 1 FROM pacs.archivos WHERE estudio_id = :e), :u, now(), :cine, :vr, :vb) RETURNING id::int, orden::int`,
    { e: e.id, f: g.ruta.split('/').pop(), n: nombre, r: g.ruta, m: g.mime, x: g.ext, t: b.length, w: m?.w ?? null, h: m?.h ?? null, k: clave, a: anot, u: q.uid,
      cine: !!gv, vr: gv?.ruta ?? null, vb: gv?.bytes ?? null }, c);
    await ej(contar, { e: e.id, u: q.uid }, c);
    if (e.estado === 'solicitado') await ej(`UPDATE pacs.estudios SET estado = 'en_proceso' WHERE id = :e`, { e: e.id }, c);
    return a!;
  });
  await log(q, 'pacs_subir_imagen', `${gv ? 'Clip' : 'Imagen'} «${nombre}» (#${r.id}) subid${gv ? 'o' : 'a'} a ${e.numero}`, p, e.id);
  return {
    archivo: { id: r.id, nombre, mime: g.mime, es_imagen: g.mime.startsWith('image/'), es_collage: false, bytes: b.length, ancho: m?.w ?? null, alto: m?.h ?? null,
      clave, anotacion: anot, orden: r.orden, video: !!gv },
    estado: e.estado === 'solicitado' ? 'en_proceso' : e.estado, msg: 'Imagen subida correctamente.',
  };
}

export async function eliminarImagen(q: Quien, archivoId: unknown, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para eliminar imágenes.');
  const a = await uno<{ e: number; n: string }>(`SELECT estudio_id::int AS e, coalesce(nombre_original, nombre_archivo, 'imagen') AS n FROM pacs.archivos
    WHERE id = :id AND deleted_at IS NULL`, { id: id(archivoId) });
  if (!a) throw err('Imagen no encontrada.', 404, 'no_encontrado');
  const e = await abierto(a.e);
  await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_imgs_${e.id}` }, c);
    await exigirSinFirma(e.id, 'cambiar sus imágenes', c);
    await ej(`UPDATE pacs.archivos SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Eliminada desde el visor' WHERE id = :id`, { u: q.uid, id: id(archivoId) }, c);
    await ej(contar, { e: e.id, u: q.uid }, c);
  });
  await log(q, 'pacs_eliminar_imagen', `Imagen «${s(a.n)}» (#${id(archivoId)}) eliminada de ${e.numero}`, p, e.id);
  return { ok: true, msg: 'Imagen eliminada.' };
}
