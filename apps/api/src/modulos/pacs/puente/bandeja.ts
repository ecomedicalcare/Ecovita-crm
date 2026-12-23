import { decidirUnion, numeroDicom, type DatosSinAsignar, type GrupoSinAsignar } from '@ecovita/shared';
import { leerArchivo, responderArchivo } from '@/lib/archivos';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';

/**
 * pacs-d3 · «Imágenes sin asignar» (Carlos 22-dic-2026, con el ejemplo de otro sistema: agrupar por estudio, «Asignar» y
 * «Descartar»). Lo que el puente no pudo unir solo (P0) espera aquí agrupado por estudio del equipo (StudyInstanceUID).
 * Asignar a mano lo decide una persona con permiso de editar PACS y queda en la bitácora; si el ID del equipo no es el
 * del paciente del estudio, se anota. Al dar de alta un equipo se vuelven a probar sus imágenes (reprocesarEquipo).
 */
const CLAVE = `coalesce(s.study_instance_uid, 'sop:' || s.sop_instance_uid)`;
const PEND = 's.resuelta_en IS NULL AND NOT s.descartada';

export async function listarSinAsignar(q: Quien): Promise<DatosSinAsignar> {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para ver las imágenes sin asignar.');
  const grupos = await sel<GrupoSinAsignar>(`SELECT ${CLAVE} AS clave, (array_agg(s.motivo ORDER BY s.recibida_en DESC))[1] AS motivo,
      max(s.accession) AS accession, max(s.paciente_id_equipo) AS paciente_id_equipo, max(s.paciente_nombre) AS paciente_nombre,
      max(s.modalidad) AS modalidad, max(s.estacion_ae) AS estacion_ae, max(s.fecha_estudio) AS fecha_estudio, count(*)::int AS imagenes,
      (array_agg(s.id::int ORDER BY s.numero_serie NULLS LAST, s.numero_instancia NULLS LAST, s.id))[1:6] AS miniaturas,
      max(s.recibida_en)::text AS recibida_en,
      (SELECT json_build_object('id', e.id, 'numero', e.numero_estudio, 'paciente', trim(p.nombre || ' ' || coalesce(p.apellido, '')))
         FROM pacs.estudios e LEFT JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = max(s.estudio_propuesto) AND e.deleted_at IS NULL) AS propuesto
    FROM pacs.sin_asignar s WHERE ${PEND} GROUP BY ${CLAVE} ORDER BY max(s.recibida_en) DESC LIMIT 100`, {});
  const t = await uno<{ n: number }>(`SELECT count(DISTINCT ${CLAVE})::int AS n FROM pacs.sin_asignar s WHERE ${PEND}`, {});
  return { grupos, total: t?.n ?? 0 };
}

/** Miniatura o imagen de la bandeja: archivo clínico, solo con sesión y permiso (nunca una ruta pública). */
export async function verSinAsignar(q: Quien, sid: unknown): Promise<Response> {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para ver las imágenes sin asignar.');
  const a = await uno<{ ruta: string; ext: string }>(`SELECT ruta_relativa AS ruta, lower(coalesce(extension, 'png')) AS ext FROM pacs.sin_asignar WHERE id = :id`, { id: id(sid) });
  if (!a) throw err('Imagen no encontrada.', 404, 'no_encontrado');
  return responderArchivo(await leerArchivo(a.ruta), a.ext === 'jpeg' ? 'jpg' : a.ext, `sin-asignar-${id(sid)}.${a.ext}`);
}

interface Destino { id: number; numero: string; paciente_id: number | null }

/** Pasa las imágenes pendientes de un grupo al estudio (mismo candado que la subida a mano). Devuelve cuántas entraron. */
async function mover(clave: string, e: Destino, uid: number | null, where = ''): Promise<number> {
  return tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_imgs_${e.id}` }, c);
    const f = await uno<{ firmado: boolean; estado: string }>(`SELECT EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = :e AND i.deleted_at IS NULL
      AND i.estado_informe = 'final') AS firmado, estado FROM pacs.estudios WHERE id = :e AND deleted_at IS NULL`, { e: e.id }, c);
    if (!f) throw err('Ese estudio no existe.', 404, 'no_encontrado');
    if (f.firmado) throw err(`${e.numero} ya tiene el informe firmado: no se le agregan imágenes. Haz una adenda o usa otro estudio.`, 409, 'firmado');
    if (f.estado === 'cancelado') throw err(`${e.numero} está cancelado.`, 409, 'cancelado');
    const filas = await sel<{ id: number }>(`WITH m AS (
        INSERT INTO pacs.archivos (estudio_id, nombre_archivo, nombre_original, ruta_relativa, tipo_mime, extension, tamano_bytes, ancho_px, alto_px,
          es_clave, orden, creado_en, sop_instance_uid, series_instance_uid, numero_serie, numero_instancia, es_cine, equipo_id, subido_por, video_ruta, video_bytes)
        SELECT :e, regexp_replace(s.ruta_relativa, '^.*/', ''), concat_ws(' · ', coalesce(eq.nombre, s.estacion_ae, 'Equipo'), 'serie ' || coalesce(s.numero_serie, 1),
            coalesce(s.numero_instancia, 1)::text) || '.' || coalesce(s.extension, 'png'),
          s.ruta_relativa, s.tipo_mime, s.extension, s.tamano_bytes, s.ancho_px, s.alto_px, false,
          (SELECT coalesce(max(orden), 0) FROM pacs.archivos WHERE estudio_id = :e) + row_number() OVER (ORDER BY s.numero_serie NULLS LAST, s.numero_instancia NULLS LAST, s.id),
          now(), s.sop_instance_uid, s.series_instance_uid, s.numero_serie, s.numero_instancia, s.es_cine, s.equipo_id, :u, s.video_ruta, s.video_bytes
        FROM pacs.sin_asignar s LEFT JOIN pacs.equipos eq ON eq.id = s.equipo_id
        WHERE ${CLAVE} = :k AND ${PEND} ${where}
        ON CONFLICT (sop_instance_uid) WHERE sop_instance_uid IS NOT NULL DO NOTHING RETURNING id, sop_instance_uid)
      UPDATE pacs.sin_asignar s SET resuelta_en = now(), resuelta_por = :u, asignada_estudio_id = :e, asignada_archivo_id = m.id
      FROM m WHERE s.sop_instance_uid = m.sop_instance_uid RETURNING s.id::int`, { e: e.id, k: clave, u: uid }, c);
    if (!filas.length) return 0;
    await ej(`UPDATE pacs.estudios SET total_imagenes = (SELECT count(*) FROM pacs.archivos x WHERE x.estudio_id = :e AND x.deleted_at IS NULL),
        origen = 'equipo', study_instance_uid = coalesce(study_instance_uid, (SELECT max(study_instance_uid) FROM pacs.sin_asignar WHERE asignada_estudio_id = :e)),
        estado = CASE WHEN estado = 'solicitado' THEN 'en_proceso' ELSE estado END, fecha_realizacion = coalesce(fecha_realizacion, now()) WHERE id = :e`, { e: e.id }, c);
    // pacs-d3c: las medidas del equipo de ese mismo estudio DICOM se van con sus imágenes
    await ej('UPDATE pacs.medidas_equipo SET estudio_id = :e WHERE estudio_id IS NULL AND deleted_at IS NULL AND study_instance_uid = :k', { e: e.id, k: clave }, c);
    return filas.length;
  });
}

const destino = (eid: number) => uno<Destino>(`SELECT id::int, numero_estudio AS numero, paciente_id::int AS paciente_id FROM pacs.estudios
  WHERE id = :e AND deleted_at IS NULL`, { e: eid });

export async function asignarSinAsignar(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para asignar imágenes a un estudio.');
  const clave = texto(i.clave, 140), e = await destino(id(i.estudio_id));
  if (!clave) throw err('Falta el grupo de imágenes.', 400, 'clave');
  if (!e) throw err('Elige el estudio al que van estas imágenes.', 400, 'estudio_id');
  const g = await uno<{ pid: string | null }>(`SELECT max(s.paciente_id_equipo) AS pid FROM pacs.sin_asignar s WHERE ${CLAVE} = :k`, { k: clave });
  const n = await mover(clave, e, q.uid);
  if (!n) throw err('Estas imágenes ya se asignaron o se descartaron.', 409, 'resuelta');
  const distinto = g?.pid && e.paciente_id != null && g.pid.replace(/\D/g, '').replace(/^0+/, '') !== String(e.paciente_id);
  await log(q, 'pacs_asignar_imagenes', `Asignó a mano ${n} ${n === 1 ? 'imagen' : 'imágenes'} del equipo a ${e.numero}${distinto ? ` (el equipo traía el ID «${s(g?.pid)}»)` : ''}`, p, e.id);
  return { ok: true, n, msg: `${n} ${n === 1 ? 'imagen pasó' : 'imágenes pasaron'} a ${e.numero}.` };
}

export async function descartarSinAsignar(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para descartar imágenes.');
  const clave = texto(i.clave, 140), motivo = texto(i.motivo, 200);
  if (motivo.length < 3) throw err('Escribe por qué se descartan (por ejemplo «prueba del equipo»).', 400, 'motivo');
  const r = await uno<{ n: number }>(`WITH d AS (UPDATE pacs.sin_asignar s SET descartada = true, motivo_descarte = :m, resuelta_en = now(), resuelta_por = :u
    WHERE ${CLAVE} = :k AND ${PEND} RETURNING 1) SELECT count(*)::int AS n FROM d`, { k: clave, m: motivo, u: q.uid });
  if (!r?.n) throw err('Estas imágenes ya se asignaron o se descartaron.', 409, 'resuelta');
  await log(q, 'pacs_descartar_imagenes', `Descartó ${r.n} ${r.n === 1 ? 'imagen' : 'imágenes'} sin asignar: ${motivo}`, p);
  return { ok: true, msg: `${r.n} ${r.n === 1 ? 'imagen descartada' : 'imágenes descartadas'}. Siguen guardadas por si hace falta revisarlas.` };
}

/**
 * Al dar de alta (o reactivar) un equipo, sus imágenes que esperaban por «equipo desconocido» se vuelven a probar con la
 * misma regla del puente: las que coinciden en número E ID entran solas; las demás se quedan con su motivo nuevo.
 */
export async function reprocesarEquipo(equipoId: number, ae: string, p: Peticion, uid: number): Promise<number> {
  await ej(`UPDATE pacs.sin_asignar s SET equipo_id = :eq WHERE ${PEND} AND s.motivo = 'equipo_desconocido' AND upper(s.estacion_ae) = :ae`, { eq: equipoId, ae });
  const grupos = await sel<{ clave: string; accession: string | null; pid: string | null }>(`SELECT ${CLAVE} AS clave, max(s.accession) AS accession,
    max(s.paciente_id_equipo) AS pid FROM pacs.sin_asignar s WHERE ${PEND} AND s.motivo = 'equipo_desconocido' AND s.equipo_id = :eq GROUP BY ${CLAVE}`, { eq: equipoId });
  let unidas = 0;
  for (const g of grupos) {
    const num = numeroDicom(g.accession ?? '');
    const e = num ? await uno<Destino & { estado: string; firmado: boolean }>(`SELECT e.id::int, e.numero_estudio AS numero, e.paciente_id::int AS paciente_id, e.estado,
        EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = e.id AND i.deleted_at IS NULL AND i.estado_informe = 'final') AS firmado
      FROM pacs.estudios e WHERE upper(e.numero_estudio) = :n AND e.deleted_at IS NULL ORDER BY e.id DESC LIMIT 1`, { n: num }) : undefined;
    const u = decidirUnion({ accession: g.accession ?? '', paciente_id: g.pid ?? '' }, true, e ?? null);
    if (u.unir && e) { unidas += await mover(g.clave, e, null).catch(() => 0); continue; }
    await ej(`UPDATE pacs.sin_asignar s SET motivo = :m, estudio_propuesto = :e WHERE ${CLAVE} = :k AND ${PEND}`, { m: u.unir ? 'estudio_no_existe' : u.motivo, e: e?.id ?? null, k: g.clave });
  }
  if (unidas) await registrarLog(uid, 'pacs_reprocesar_equipo', 'pacs', `Al dar de alta el equipo ${ae} entraron solas ${unidas} imágenes que esperaban`, p, { referencia: equipoId });
  return unidas;
}

/** Estudios abiertos (sin informe firmado ni cancelados) para «Asignar a estudio»: por número o por paciente. */
export async function estudiosParaAsignar(q: Quien, sp: URLSearchParams) {
  exigir(puede(q, 'puede_editar_pacs'), 'No tienes permiso para asignar imágenes a un estudio.');
  const t = texto(sp.get('q'), 60);
  if (t.length < 2) return { estudios: [] };
  const estudios = await sel<{ id: number; numero: string; paciente: string; tipo: string; fecha: string }>(`SELECT e.id::int, e.numero_estudio AS numero,
      trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS paciente, coalesce(nullif(e.tipo_estudio, ''), e.modalidad) AS tipo,
      to_char(coalesce(e.fecha_solicitud, e.creado_en), 'YYYY-MM-DD') AS fecha
    FROM pacs.estudios e JOIN clinico.pacientes p ON p.id = e.paciente_id
    WHERE e.deleted_at IS NULL AND e.estado IN ('solicitado', 'en_proceso', 'completado')
      AND NOT EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = e.id AND i.deleted_at IS NULL AND i.estado_informe = 'final')
      AND (e.numero_estudio ILIKE :l OR sistema.sin_tildes(p.nombre || ' ' || coalesce(p.apellido, '')) LIKE sistema.sin_tildes(:l) OR p.cedula LIKE :l)
    ORDER BY coalesce(e.fecha_solicitud, e.creado_en) DESC LIMIT 20`, { l: `%${t}%` });
  return { estudios };
}
