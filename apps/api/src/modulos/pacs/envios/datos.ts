import { MAX_MB_ENVIO_PACS, PACS_ASUNTO0, PACS_CUERPO0, esModoImagenesPacs, type DatosEnvioPacs, type ModoImagenesPacs } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../../acceso/config';
import { err, exigir, id as idDe, puede, s, type Quien } from '../comun';
import { textoModal } from '../../correos-motor/modal';

/**
 * Lo que necesita el modal «Enviar al paciente»: correo y teléfono del paciente (siempre precargados: el CRM los dejaba
 * vacíos desde la lista), sus estudios firmados del MISMO DÍA que el elegido —para mandarlos juntos— con sus collages, y
 * el asunto/cuerpo de la plantilla pacs_informe_email_* ya con sus variables.
 */
type F = Record<string, unknown>;
export const MAX_MB = MAX_MB_ENVIO_PACS;
export const ASUNTO0 = PACS_ASUNTO0;
export const CUERPO0 = PACS_CUERPO0;
/** Con varios estudios en un mismo envío (y la plantilla sin personalizar) se usa el plural. */
const ASUNTO_N = 'Informes radiológicos — {nombre} — {centro}';
const CUERPO_N = 'Estimado/a {nombre},\n\nAdjuntos encontrará sus informes radiológicos:\n{lista}\n\nSi tiene alguna pregunta, no dude en contactarnos.\n\nAtentamente,\n{centro}';
const y = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0] ?? '');
export const rellenar = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);
/** Día del estudio en la zona del centro (realizado o, si no, solicitado). */
export const DIA = `(coalesce(pe.fecha_realizacion, pe.fecha_solicitud) AT TIME ZONE 'America/Santo_Domingo')::date`;

/**
 * Estudios firmados de un paciente en un día (o los ids dados), con sus collages y sus imágenes originales. Solo los
 * archivos de la versión firmada vigente (pacs-m1, PAC-2); en las firmadas antes de pacs-m1, que no guardan la lista, los
 * subidos hasta la firma (pacs-e1, PAC-15). Solo JPG, PNG y WebP: el DICOM nunca va adjunto.
 */
export async function firmados(where: string, p: Record<string, unknown>) {
  const est = await sel<F>(`SELECT pe.id::int, pe.paciente_id::int AS pid, pe.numero_estudio AS num, pe.modalidad AS mo, coalesce(pe.tipo_estudio, '') AS tipo,
      to_char(${DIA}, 'YYYY-MM-DD') AS f, to_char(pe.fecha_entrega AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS ent
    FROM pacs.estudios pe WHERE pe.deleted_at IS NULL AND pe.estado <> 'cancelado' AND ${where}
      AND EXISTS (SELECT 1 FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL AND pi.estado_informe = 'final')
    ORDER BY pe.id`, p);
  const ids = est.map((e) => Number(e.id));
  const arch = ids.length ? await sel<F>(`SELECT a.id::int, a.estudio_id::int AS e, coalesce(a.nombre_original, a.nombre_archivo) AS n, coalesce(a.tamano_bytes, 0)::bigint AS b,
      (coalesce(a.nombre_archivo, '') LIKE 'collage_%' OR coalesce(a.anotacion, '') LIKE '%"tipo":"collage"%') AS col
    FROM pacs.archivos a
    JOIN LATERAL (SELECT i.firmado_en, (SELECT v.archivos FROM pacs.informes_versiones v WHERE v.informe_id = i.id AND v.deleted_at IS NULL
        AND v.version = coalesce(i.version, 1) ORDER BY v.id DESC LIMIT 1) AS lista
      FROM pacs.informes i WHERE i.estudio_id = a.estudio_id AND i.deleted_at IS NULL AND i.estado_informe = 'final' ORDER BY i.id DESC LIMIT 1) f ON true
    WHERE a.estudio_id = ANY(:ids::bigint[]) AND a.deleted_at IS NULL AND a.legacy_id IS NULL AND lower(coalesce(a.extension, '')) IN ('png', 'jpg', 'jpeg', 'webp')
      AND CASE WHEN f.lista IS NOT NULL THEN a.id = ANY(f.lista) ELSE f.firmado_en IS NULL OR a.creado_en <= f.firmado_en END
    ORDER BY a.orden NULLS LAST, a.id`, { ids }) : [];
  const de = (e: number, col: boolean) => arch.filter((c) => Number(c.e) === e && !!c.col === col).map((c) => ({ id: Number(c.id), nombre: s(c.n), bytes: Number(c.b) }));
  return est.map((e) => ({ id: Number(e.id), pid: Number(e.pid), numero: s(e.num), modalidad: s(e.mo), tipo: s(e.tipo), fecha: s(e.f), entregado: (e.ent as string) ?? null,
    collages: de(Number(e.id), true), imagenes: de(Number(e.id), false) }));
}

/** pacs-e1: lo que el modal marca de entrada (Configuración › PACS › Correo al paciente). */
export async function modoImagenes(): Promise<ModoImagenesPacs> {
  const m = (await cfgTexto('pacs_envio_imagenes', 'collages')).trim();
  return esModoImagenesPacs(m) ? m : 'collages';
}

type Est = { numero: string; tipo: string; modalidad: string };
/** Las variables del correo de hoy y los Datos de Plantillas › Correos (doc-5c) para un paciente y sus estudios. */
export function varsPacs(pac: { nombre: string; apellido: string }, estudios: Est[], centro: string): Record<string, string> {
  return { nombre: pac.nombre, apellido: pac.apellido, numero_estudio: y(estudios.map((x) => x.numero)), tipo_estudio: y([...new Set(estudios.map((x) => x.tipo))]),
    modalidad: y([...new Set(estudios.map((x) => x.modalidad))]), centro, lista: estudios.map((x) => `• ${x.tipo || x.modalidad} (${x.numero})`).join('\n'),
    'paciente.nombre': `${pac.nombre} ${pac.apellido}`.trim() };
}
/** doc-5c (C3): con un estudio sale «Informe listo»; con varios, «Varios informes». */
export const clavePacs = (n: number): 'pacs_informes' | 'pacs_informe' => (n > 1 ? 'pacs_informes' : 'pacs_informe');

export async function plantillaCorreo(vars: Record<string, string>, varios = false) {
  const pub = await textoModal(clavePacs(varios ? 2 : 1), vars); // doc-5c (C2): con plantilla publicada, su texto llena el modal
  if (pub) return { asunto: pub.asunto, cuerpo: pub.cuerpo };
  const a = (await cfgTexto('pacs_informe_email_subject', ASUNTO0)) || ASUNTO0, c = (await cfgTexto('pacs_informe_email_template', CUERPO0)) || CUERPO0;
  return { asunto: rellenar(varios && a === ASUNTO0 ? ASUNTO_N : a, vars), cuerpo: rellenar(varios && c === CUERPO0 ? CUERPO_N : c, vars) };
}

export async function datosEnvio(q: Quien, estudio: unknown): Promise<DatosEnvioPacs> {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para enviar informes.');
  const e = await uno<F>(`SELECT pe.id::int, pe.paciente_id::int AS pid, to_char(${DIA}, 'YYYY-MM-DD') AS f, p.nombre, coalesce(p.apellido, '') AS ap,
      coalesce(p.email, '') AS email, coalesce(p.telefono, '') AS tel FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id
    WHERE pe.id = :id AND pe.deleted_at IS NULL`, { id: idDe(estudio) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  const mismos = await firmados(`pe.paciente_id = :pid AND ${DIA} = :f::date`, { pid: e.pid, f: e.f });
  const estudios = [...mismos.filter((x) => x.id === Number(e.id)), ...mismos.filter((x) => x.id !== Number(e.id))].map(({ pid: _p, ...x }) => x);
  if (!estudios.some((x) => x.id === Number(e.id))) throw err('Solo se envían estudios con el informe firmado.', 409, 'sin_firmar');
  const centro = await cfgTexto('clinic_name', 'Ecognia');
  const t = await plantillaCorreo(varsPacs({ nombre: s(e.nombre), apellido: s(e.ap) }, estudios, centro), estudios.length > 1);
  return { paciente: { id: Number(e.pid), nombre: s(e.nombre), apellido: s(e.ap), email: s(e.email), telefono: s(e.tel) }, estudios, ...t,
    whatsappApi: !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim(),
    modoImagenes: await modoImagenes(), maxMb: MAX_MB };
}

/** Envío por lote (enviar_informe_lote): los estudios elegidos agrupados por paciente; los no firmados se omiten. */
export async function loteEnvio(q: Quien, idsTxt: string | null) {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para enviar informes.');
  const ids = [...new Set(s(idsTxt).split(',').map(Number).filter((x) => x > 0))].slice(0, 100);
  if (!ids.length) throw err('Selecciona estudios para enviar.');
  const est = await firmados('pe.id = ANY(:ids::bigint[])', { ids });
  const pids = [...new Set(est.map((e) => e.pid))];
  const pacs = pids.length ? await sel<F>("SELECT id::int, nombre, coalesce(apellido, '') AS ap, coalesce(email, '') AS email, coalesce(telefono, '') AS tel FROM clinico.pacientes WHERE id = ANY(:p::bigint[])", { p: pids }) : [];
  return { omitidos: ids.length - est.length, modoImagenes: await modoImagenes(), maxMb: MAX_MB,
    whatsappApi: !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim(), pacientes: pacs.map((x) => ({ id: Number(x.id), nombre: `${s(x.nombre)} ${s(x.ap)}`.trim(), email: s(x.email), telefono: s(x.tel),
    estudios: est.filter((e) => e.pid === Number(x.id)).map(({ pid: _p, ...e }) => e) })) };
}
