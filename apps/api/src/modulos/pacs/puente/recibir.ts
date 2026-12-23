import { decidirUnion, numeroDesdeIdEquipo, numeroDicom, type DatosDicom, type MotivoSinAsignar } from '@ecovita/shared';
import { guardarArchivo } from '@/lib/archivos';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { medidas } from '../imagenes/medidas';
import type { PuenteDb } from './clave';

/**
 * pacs-d1 · una imagen que manda el puente (ya convertida a PNG o JPG por el puente, N1/D4) con sus datos DICOM.
 * 1. Repetir no duplica: si su SOPInstanceUID ya está (en el estudio o en la bandeja) responde «repetida».
 * 2. Se busca el equipo por su AE Title y el estudio por el número (AccessionNumber).
 * 3. decidirUnion (shared): se une SOLO si coinciden número E ID del paciente y el estudio está abierto y sin firmar.
 *    Si no, va a pacs.sin_asignar con su motivo (P0: nada se pega por adivinanza).
 * Cada imagen queda en la bitácora del estudio o de la bandeja.
 */
const MB25 = 25 * 1024 * 1024, MB200 = 200 * 1024 * 1024;
/** pacs-d3b: el clip en MP4 (si el puente lo mandó), guardado junto a su primer cuadro. */
const guardarVideo = async (sub: string, v?: Buffer) => (v?.length ? { ...(await guardarArchivo(sub, v, { maxBytes: MB200, aceptar: ['mp4'] })), bytes: v.length } : null);
export type ResultadoRecibir = { resultado: 'unida'; estudio: string; archivo_id: number } | { resultado: 'sin_asignar'; motivo: MotivoSinAsignar }
  | { resultado: 'repetida' };

const ESTUDIO = `SELECT e.id::int, e.numero_estudio AS numero, e.paciente_id::int AS paciente_id, e.estado,
  EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = e.id AND i.deleted_at IS NULL AND i.estado_informe = 'final') AS firmado FROM pacs.estudios e`;
export interface EstudioDb { id: number; numero: string; paciente_id: number | null; estado: string; firmado: boolean }

/** Equipo, estudio y si se puede unir (también lo usan las medidas del equipo, pacs-d3c). */
export interface Destino { eq?: { id: number; nombre: string }; e?: EstudioDb; destino: EstudioDb | null; confirmar: boolean; motivo: MotivoSinAsignar }
export async function destinoDe(d: DatosDicom): Promise<Destino> {
  const eq = d.estacion_ae ? await uno<{ id: number; nombre: string }>(`SELECT id::int, nombre FROM pacs.equipos
    WHERE upper(ae_title) = upper(:ae) AND activo AND deleted_at IS NULL`, { ae: d.estacion_ae.trim() }) : undefined;
  const num = numeroDicom(d.accession);
  const e = num ? await uno<EstudioDb>(`${ESTUDIO} WHERE upper(e.numero_estudio) = :n AND e.deleted_at IS NULL ORDER BY e.id DESC LIMIT 1`, { n: num }) : undefined;
  const u = decidirUnion(d, !!eq, e ?? null);
  if (u.unir && e && eq) return { eq, e, destino: e, confirmar: false, motivo: 'estudio_no_existe' };
  // pacs-d3 (Carlos: «Solo si no hay Worklist»): sin número, pero con el número escrito en el ID del paciente → se une
  // a ese estudio si está abierto, y queda «Confirmar paciente» (no se firma hasta confirmarlo)
  if (eq && !u.unir && u.motivo === 'sin_numero') {
    const otro = numeroDesdeIdEquipo(d.paciente_id, d.modalidad, new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 4));
    const e2 = otro ? await uno<EstudioDb>(`${ESTUDIO} WHERE upper(e.numero_estudio) = :n AND e.deleted_at IS NULL ORDER BY e.id DESC LIMIT 1`, { n: otro }) : undefined;
    if (e2 && !e2.firmado && (e2.estado === 'solicitado' || e2.estado === 'en_proceso')) return { eq, e, destino: e2, confirmar: true, motivo: 'sin_numero' };
  }
  return { eq, e, destino: null, confirmar: false, motivo: u.unir ? 'estudio_no_existe' : u.motivo };
}

export async function recibirImagen(pu: PuenteDb, d: DatosDicom, b: Buffer, p: Peticion, v?: Buffer): Promise<ResultadoRecibir> {
  const ya = await uno(`SELECT 1 FROM pacs.archivos WHERE sop_instance_uid = :s UNION ALL SELECT 1 FROM pacs.sin_asignar WHERE sop_instance_uid = :s LIMIT 1`, { s: d.sop_uid });
  if (ya) return { resultado: 'repetida' };
  const x = await destinoDe(d);
  if (x.destino && x.eq) return unir(pu, x.eq, x.destino, d, b, p, x.confirmar, v);
  return aBandeja(pu, x.eq?.id ?? null, x.e?.id ?? null, x.motivo, d, b, p, v);
}

async function unir(pu: PuenteDb, eq: { id: number; nombre: string }, e: EstudioDb, d: DatosDicom, b: Buffer, p: Peticion, confirmar = false, v?: Buffer): Promise<ResultadoRecibir> {
  const g = await guardarArchivo(`pacs/${e.id}`, b, { maxBytes: MB25, aceptar: ['png', 'jpg'] }), gv = await guardarVideo(`pacs/${e.id}`, v);
  const m = medidas(b), nombre = `${eq.nombre} · serie ${d.numero_serie ?? 1} · ${d.numero_instancia ?? 1}.${g.ext}`.replace(/[\\/<>:"|?*]/g, '_').slice(0, 160);
  const r = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_imgs_${e.id}` }, c); // el mismo candado que la subida a mano
    const f = await uno<{ firmado: boolean; estado: string }>(`SELECT EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = :e AND i.deleted_at IS NULL
      AND i.estado_informe = 'final') AS firmado, estado FROM pacs.estudios WHERE id = :e`, { e: e.id }, c);
    if (!f || f.firmado || f.estado === 'cancelado') return null; // se firmó o canceló mientras llegaba: a la bandeja
    const a = await uno<{ id: number }>(`INSERT INTO pacs.archivos (estudio_id, nombre_archivo, nombre_original, ruta_relativa, tipo_mime, extension, tamano_bytes,
        ancho_px, alto_px, es_clave, orden, creado_en, sop_instance_uid, series_instance_uid, numero_serie, numero_instancia, es_cine, equipo_id, video_ruta, video_bytes)
      VALUES (:e, :f, :n, :r, :m, :x, :t, :w, :h, false, (SELECT coalesce(max(orden), 0) + 1 FROM pacs.archivos WHERE estudio_id = :e), now(),
        :sop, :ser, :ns, :ni, :cine, :eq, :vr, :vb)
      ON CONFLICT (sop_instance_uid) WHERE sop_instance_uid IS NOT NULL DO NOTHING RETURNING id::int`,
    { e: e.id, f: g.ruta.split('/').pop(), n: nombre, r: g.ruta, m: g.mime, x: g.ext, t: b.length, w: m?.w ?? null, h: m?.h ?? null,
      sop: d.sop_uid, ser: d.series_uid ?? null, ns: d.numero_serie ?? null, ni: d.numero_instancia ?? null, cine: d.es_cine || !!gv, eq: eq.id, vr: gv?.ruta ?? null, vb: gv?.bytes ?? null }, c);
    if (!a) return { id: 0 };
    await ej(`UPDATE pacs.estudios SET total_imagenes = (SELECT count(*) FROM pacs.archivos x WHERE x.estudio_id = :e AND x.deleted_at IS NULL),
        origen = 'equipo', equipo_id = coalesce(equipo_id, :eq), study_instance_uid = coalesce(study_instance_uid, :st),
        estado = CASE WHEN estado = 'solicitado' THEN 'en_proceso' ELSE estado END,
        fecha_realizacion = coalesce(fecha_realizacion, now()), equipo_utilizado = coalesce(nullif(equipo_utilizado, ''), :en),
        confirmar_paciente = confirmar_paciente OR (:cf AND paciente_confirmado_en IS NULL),
        confirmar_id_equipo = CASE WHEN :cf THEN :pid ELSE confirmar_id_equipo END, confirmar_nombre_equipo = CASE WHEN :cf THEN :pn ELSE confirmar_nombre_equipo END
      WHERE id = :e`,
    { e: e.id, eq: eq.id, st: d.study_uid ?? null, en: eq.nombre, cf: confirmar, pid: d.paciente_id || null, pn: d.paciente_nombre || null }, c);
    return a;
  });
  if (r === null) return aBandeja(pu, eq.id, e.id, 'firmado', d, b, p, v);
  if (r.id === 0) return { resultado: 'repetida' }; // la misma imagen llegó dos veces a la vez
  await registrarLog(0, 'pacs_puente_imagen', 'pacs', `Llegó una imagen del equipo «${eq.nombre}» a ${e.numero}${confirmar ? ` por el número escrito en el ID del paciente («${d.paciente_id}»), falta confirmar el paciente` : ''} (puente «${pu.nombre}»)`, p, { referencia: e.id });
  return { resultado: 'unida', estudio: e.numero, archivo_id: r.id };
}

async function aBandeja(pu: PuenteDb, equipo: number | null, propuesto: number | null, motivo: MotivoSinAsignar, d: DatosDicom, b: Buffer, p: Peticion, v?: Buffer): Promise<ResultadoRecibir> {
  const g = await guardarArchivo('pacs/sin-asignar', b, { maxBytes: MB25, aceptar: ['png', 'jpg'] }), m = medidas(b), gv = await guardarVideo('pacs/sin-asignar', v);
  const r = await uno<{ id: number }>(`INSERT INTO pacs.sin_asignar (puente_id, equipo_id, motivo, sop_instance_uid, study_instance_uid, series_instance_uid, numero_serie,
      numero_instancia, es_cine, accession, paciente_id_equipo, paciente_nombre, fecha_nacimiento, sexo, modalidad, estacion_ae, fecha_estudio, estudio_propuesto,
      ruta_relativa, tipo_mime, extension, tamano_bytes, ancho_px, alto_px, video_ruta, video_bytes)
    VALUES (:pu, :eq, :mo, :sop, :st, :ser, :ns, :ni, :cine, :acc, :pid, :pn, :fn, :sx, :mod, :ae, :fe, :prop, :r, :m, :x, :t, :w, :h, :vr, :vb)
    ON CONFLICT (sop_instance_uid) DO NOTHING RETURNING id::int`,
  { pu: pu.id, eq: equipo, mo: motivo, sop: d.sop_uid, st: d.study_uid ?? null, ser: d.series_uid ?? null, ns: d.numero_serie ?? null, ni: d.numero_instancia ?? null,
    cine: d.es_cine, acc: d.accession || null, pid: d.paciente_id || null, pn: d.paciente_nombre || null, fn: d.fecha_nacimiento || null, sx: d.sexo || null,
    mod: d.modalidad || null, ae: d.estacion_ae || null, fe: d.fecha_estudio || null, prop: propuesto, r: g.ruta, m: g.mime, x: g.ext, t: b.length,
    w: m?.w ?? null, h: m?.h ?? null, vr: gv?.ruta ?? null, vb: gv?.bytes ?? null });
  if (!r) return { resultado: 'repetida' };
  await registrarLog(0, 'pacs_puente_sin_asignar', 'pacs', `Imagen a «Imágenes sin asignar» (#${r.id}, ${motivo}) desde el puente «${pu.nombre}»`, p, { referencia: r.id });
  return { resultado: 'sin_asignar', motivo };
}
