import type { ActividadPacs, ArchivoPacs, EstudioPacs } from '@ecovita/shared';
import { disenoEnUso } from '../../docmed/diseno';
import { tituloEstudioPacs } from '@ecovita/shared';
import { env } from '@/lib/env';
import { sel, uno } from '@/lib/pg';
import { EDAD, err, id, nOrNull, nombreMed, s } from '../comun';
import { INFORME } from '../lista/filas';
import { textoCorto } from '../lista/historia';
import { ladoDe } from './candado';
import { leerCritico } from '../informe/critico';
import { adendasDe } from '../informe/adenda';
import { medidasDe } from '../puente/medidas';

/**
 * Lecturas de un estudio (get_estudio, get_estudios_previos y get_actividad del CRM). El texto del informe no viaja
 * completo aquí (solo la impresión en texto corto): el informe tiene su propia lectura en pacs-3.
 */
type R = Record<string, unknown>;
export const esCollage = (a: R) => s(a.nombre_archivo).startsWith('collage_') || s(a.anotacion).includes('"tipo":"collage"');

export async function archivosDe(estudioId: number): Promise<ArchivoPacs[]> {
  const f = await sel<R>(`SELECT id::int, coalesce(nombre_original, nombre_archivo, 'archivo') AS nombre, coalesce(tipo_mime, '') AS mime, nombre_archivo, coalesce(anotacion, '') AS anotacion,
      coalesce(tamano_bytes, 0)::int AS bytes, ancho_px::int AS ancho, alto_px::int AS alto, coalesce(es_clave, false) AS clave, coalesce(orden, 0)::int AS orden,
      (SELECT eq.nombre FROM pacs.equipos eq WHERE eq.id = pacs.archivos.equipo_id) AS equipo, video_ruta IS NOT NULL AS video
    FROM pacs.archivos WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY orden, id`, { e: estudioId });
  return f.map((a) => ({ id: Number(a.id), nombre: s(a.nombre), mime: s(a.mime), es_imagen: s(a.mime).startsWith('image/'), es_collage: esCollage(a),
    bytes: Number(a.bytes) || 0, ancho: nOrNull(a.ancho), alto: nOrNull(a.alto), clave: !!a.clave, anotacion: esCollage(a) ? '' : s(a.anotacion), orden: Number(a.orden) || 0, equipo: (a.equipo as string) ?? null, video: !!a.video }));
}

export async function estudio(estudioId: unknown): Promise<EstudioPacs> {
  const e = await uno<R>(`SELECT pe.*, pe.id::int AS eid, pe.paciente_id::int AS pid, pe.cita_id::int AS cid,
      to_char(pe.fecha_solicitud, 'YYYY-MM-DD HH24:MI:SS') AS sol, to_char(pe.fecha_realizacion, 'YYYY-MM-DD HH24:MI:SS') AS rea,
      to_char(pe.fecha_informe, 'YYYY-MM-DD HH24:MI:SS') AS inf, to_char(pe.fecha_entrega, 'YYYY-MM-DD HH24:MI:SS') AS ent, to_char(pe.imagenes_expires_at, 'YYYY-MM-DD') AS exp,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.pasaporte, '') AS pp, coalesce(p.sexo, '') AS ps, ${EDAD} AS edad,
      coalesce(p.telefono, '') AS pt, coalesce(p.email, '') AS pm,
      mi.id::int AS mi_id, ${nombreMed('mi')} AS mi_n, mi.sexo AS mi_sx, coalesce(mi.exequatur, '') AS mi_ex, (SELECT me.nombre FROM clinico.especialidades me WHERE me.id = mi.especialidad_id) AS mi_esp,
      pi.id::int AS inf_id, pi.estado_informe AS inf_e, coalesce(pi.version, 1)::int AS inf_v, to_char(pi.firmado_en, 'YYYY-MM-DD HH24:MI:SS') AS inf_f, pi.conclusion AS inf_c,
      ${nombreMed('mf')} AS mf_n, mf.sexo AS mf_sx,
      (SELECT count(*)::int FROM pacs.nube_instancias n WHERE n.study_instance_uid = pe.study_instance_uid) AS nube
    FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id LEFT JOIN clinico.medicos mi ON mi.id = pe.medico_interpreta_id
    ${INFORME} LEFT JOIN clinico.medicos mf ON mf.id = pi.medico_firmante_id
    WHERE pe.id = :id AND pe.deleted_at IS NULL`, { id: id(estudioId) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  return {
    id: Number(e.eid), numero: s(e.numero_estudio), paciente_id: Number(e.pid), cita_id: nOrNull(e.cid), modalidad: (s(e.modalidad) || 'OTR') as EstudioPacs['modalidad'],
    tipo: tituloEstudioPacs(s(e.tipo_estudio)), region: s(e.region_anatomica), lado: ladoDe(e.lado), indicacion: s(e.indicacion_clinica), urgente: !!e.urgente,
    prioridad: (s(e.prioridad) || 'normal') as EstudioPacs['prioridad'], estado: s(e.estado) as EstudioPacs['estado'], equipo: s(e.equipo_utilizado),
    observaciones: s(e.observaciones), notas_tecnico: s(e.notas_tecnico), solicitado: s(e.sol), realizado: (e.rea as string) ?? null, informado: (e.inf as string) ?? null,
    entregado: (e.ent as string) ?? null, imagenes: Number(e.total_imagenes) || 0, vigencia_dias: nOrNull(e.imagenes_vigencia_dias), expira: (e.exp as string) ?? null,
    solicitante: s(e.medico_solicitante_texto),
    interpreta: e.mi_id ? { id: Number(e.mi_id), nombre: s(e.mi_n), sexo: (e.mi_sx as string) ?? null, esp: s(e.mi_esp), exequatur: s(e.mi_ex) } : null,
    paciente: { nombre: s(e.pn), apellido: s(e.pa), cedula: s(e.pc), pasaporte: s(e.pp), sexo: s(e.ps), edad: nOrNull(e.edad), telefono: s(e.pt), email: s(e.pm) },
    informe: e.inf_id ? { id: Number(e.inf_id), estado: s(e.inf_e) as NonNullable<EstudioPacs['informe']>['estado'], version: Number(e.inf_v) || 1, firmado: (e.inf_f as string) ?? null,
      conclusion: textoCorto(s(e.inf_c), 600), firmante: (e.mf_n as string) ?? null, firmante_sexo: (e.mf_sx as string) ?? null } : null,
    archivos: await archivosDe(Number(e.eid)),
    critico: await leerCritico(Number(e.eid)), // pacs-m2 · F1
    adendas: e.inf_id && e.inf_e === 'final' ? await adendasDe(Number(e.inf_id), Number(e.inf_v) || 1) : [], // pacs-m2 · F5
    collage_inicio: (await disenoEnUso('imagenes_pacs'))?.contenido.collage ?? null, // pl-pacs2: con qué empieza un collage nuevo
    confirmar_paciente: e.confirmar_paciente ? { id_equipo: s(e.confirmar_id_equipo), nombre_equipo: s(e.confirmar_nombre_equipo) } : null, // pacs-d3
    medidas_equipo: await medidasDe(Number(e.eid)), // pacs-d3c
    visor_nube: env().VISOR_URL && e.study_instance_uid ? Number(e.nube) || 0 : null, // pacs-d6
  };
}

/** Otros estudios del mismo paciente (misma modalidad primero), para «Comparar». */
export async function previos(estudioId: unknown) {
  const a = await uno<{ pid: number; m: string }>('SELECT paciente_id::int AS pid, modalidad AS m FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL', { id: id(estudioId) });
  if (!a) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  const f = await sel<R>(`SELECT pe.id::int, pe.numero_estudio AS numero, pe.modalidad, pe.tipo_estudio, to_char(pe.fecha_solicitud, 'YYYY-MM-DD') AS fecha,
      (SELECT count(*)::int FROM pacs.archivos x WHERE x.estudio_id = pe.id AND x.deleted_at IS NULL) AS archivos
    FROM pacs.estudios pe WHERE pe.paciente_id = :pid AND pe.id <> :id AND pe.deleted_at IS NULL ORDER BY (pe.modalidad = :m) DESC, pe.fecha_solicitud DESC LIMIT 20`,
  { pid: a.pid, id: id(estudioId), m: a.m });
  return { estudios: f.map((r) => ({ ...r, tipo: tituloEstudioPacs(s(r.tipo_estudio)), tipo_estudio: undefined })) };
}

/** Actividad: versiones firmadas y entregas (30, la más reciente primero). */
export async function actividad(estudioId: unknown): Promise<{ items: ActividadPacs[] }> {
  const e = id(estudioId);
  const v = await sel<R>(`SELECT v.version::int, to_char(coalesce(v.firmado_en, v.creado_en), 'YYYY-MM-DD HH24:MI:SS') AS fecha, v.motivo_cambio, ${nombreMed('m')} AS med, m.sexo
    FROM pacs.informes_versiones v LEFT JOIN clinico.medicos m ON m.id = v.medico_firmante_id WHERE v.estudio_id = :e AND v.deleted_at IS NULL ORDER BY v.id DESC LIMIT 30`, { e });
  const en = await sel<R>(`SELECT x.metodo, x.destino, to_char(x.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS fecha, nullif(u.nombre, '') AS usuario
    FROM pacs.entregas x LEFT JOIN seguridad.usuarios u ON u.id = x.realizado_por WHERE x.estudio_id = :e AND x.deleted_at IS NULL ORDER BY x.id DESC LIMIT 30`, { e });
  const items: ActividadPacs[] = [
    ...v.map((r) => ({ tipo: 'firma', fecha: s(r.fecha), version: Number(r.version) || 1, motivo: (r.motivo_cambio as string) ?? null,
      detalle: r.med ? `${r.sexo === 'F' ? 'Dra.' : 'Dr.'} ${s(r.med)}` : '' })),
    ...en.map((r) => ({ tipo: s(r.metodo), fecha: s(r.fecha), destino: (r.destino as string) ?? null, detalle: s(r.usuario) })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { items: items.slice(0, 30) };
}
