import { fin13Activo } from '../../clinico/ordenes';
import { adendasDe } from './adenda';
import { puedeEntregar, sinPermisoEntrega } from '../../clinico/barrera';
import { mapaRetenido } from '../mapa/cobro';
import { mapaHoja } from '../mapa/hoja';
import type { PdfCtxPacs, SelloTipoPacs } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../../acceso/config';
import { comoDataUri } from '../../docmed/archivo';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id as idDe, log, puede, s, vigenciaMeses, type Entrada, type Quien } from '../comun';
import { disenoDoc, disenoEnUso } from '../../docmed/diseno';
import { leerInforme } from './leer';
import { ladoDe } from '../estudio/candado';

/**
 * Contexto del PDF del informe (pacs_pdf_datos + pacs_pdf_html del CRM): centro, ajustes de firma y sello
 * (pacs_pdf_firma, pacs_pdf_sello_tipo, pacs_pdf_sello_mm), estudio, paciente con su seguro, informe y firmante —o el
 * radiólogo asignado si aún no hay firmante— con firma y sellos incrustados (auditoría R-01: la ruta nunca sale).
 * ?medico= cambia el firmante para la vista previa (lo elegido en pantalla, sin guardar).
 */
type F = Record<string, unknown>;
const SELLOS: SelloTipoPacs[] = ['medico', 'clinico', 'ambos', 'ninguno'];

/** Centro (membrete), común al PDF y a la verificación pública. */
export async function centroPacs() {
  const [logoP, selloP] = await Promise.all([cfgTexto('clinic_logo_path', ''), cfgTexto('clinic_sello_path', '')]);
  return {
    nombre: await cfgTexto('clinic_name', 'Ecognia'), comercial: await cfgTexto('clinic_nombre_com', ''),
    slogan: (await cfgTexto('clinic_slogan', '')) || (await cfgTexto('clinic_specialty', 'Unidad Médica Diagnóstica')),
    direccion: await cfgTexto('clinic_address', ''), telefono: await cfgTexto('clinic_phone', ''), whatsapp: await cfgTexto('clinic_whatsapp', ''),
    rnc: await cfgTexto('clinic_rnc', ''), email: await cfgTexto('clinic_email', ''), web: (await cfgTexto('clinic_website', '')) || (await cfgTexto('web_clinica', '')),
    logo: (await cfgBool('clinic_logo_mostrar', true)) ? await comoDataUri(logoP || 'images/logoadmin.png') : null,
    sello: selloP ? await comoDataUri(selloP) : null,
  };
}

/** Médico con firma y sello incrustados (si la columna está vacía, la ruta por defecto de Médicos). */
export async function medicoPacs(mid: number) {
  if (!mid) return null;
  const m = await uno<F>(`SELECT m.id::int, coalesce(m.nombre, '') AS n, coalesce(m.apellido, '') AS a, coalesce(m.sexo, 'M') AS sx, coalesce(m.exequatur, '') AS exe,
      coalesce(m.cmd, '') AS cmd, coalesce(m.subespecialidad, '') AS sub, coalesce(es.nombre, '') AS esp, m.firma, m.sello
    FROM clinico.medicos m LEFT JOIN clinico.especialidades es ON es.id = m.especialidad_id WHERE m.id = :id AND m.deleted_at IS NULL`, { id: mid });
  if (!m) return null;
  const [firma, sello] = await Promise.all([comoDataUri(s(m.firma) || `uploads/firmas/medico_${mid}.png`), comoDataUri(s(m.sello) || `uploads/sellos/sello_${mid}.png`)]);
  return { titulo: m.sx === 'F' ? 'Dra.' : 'Dr.', nombre: `${s(m.n)} ${s(m.a)}`.trim(), especialidad: [s(m.esp), s(m.sub)].filter(Boolean).join(' · '),
    exequatur: s(m.exe), cmd: s(m.cmd), firma, sello };
}

export async function pdfCtxPacs(estudioId: unknown, medicoId: unknown, q?: Quien): Promise<PdfCtxPacs> {
  const e = await uno<F>(`SELECT pe.id::int, pe.numero_estudio AS num, pe.modalidad AS mo, coalesce(pe.tipo_estudio, '') AS tipo, coalesce(pe.region_anatomica, '') AS reg, pe.lado,
      to_char(coalesce(pe.fecha_realizacion, pe.fecha_solicitud) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS f, coalesce(pe.prioridad, 'normal') AS pr,
      coalesce(pe.urgente, false) AS urg, coalesce(pe.medico_solicitante_texto, '') AS sol, coalesce(pe.indicacion_clinica, '') AS ind, pe.medico_interpreta_id::int AS mi,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.pasaporte, '') AS pp, coalesce(p.sexo, '') AS sx,
      CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(coalesce(pe.fecha_realizacion, pe.fecha_solicitud, now())::date, p.fecha_nacimiento))::int END AS edad,
      coalesce(hc.seguro_medico, '') AS seg, coalesce(hc.numero_poliza, '') AS pol,
      (SELECT coalesce(nullif(pi.qr_token, ''), pi.token_pub) FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL AND pi.estado_informe = 'final' ORDER BY pi.id DESC LIMIT 1) AS qr,
      (SELECT pi.diseno_id::int FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL ORDER BY pi.id DESC LIMIT 1) AS dis,
      (SELECT pi.medico_firmante_id::int FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL ORDER BY pi.id DESC LIMIT 1) AS fid,
      pe.orden_id::int AS orden, EXISTS (SELECT 1 FROM pacs.entregas en WHERE en.estudio_id = pe.id) AS entregado
    FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id
    LEFT JOIN LATERAL (SELECT seguro_medico, numero_poliza FROM clinico.historias_clinicas h WHERE h.paciente_id = p.id AND h.deleted_at IS NULL ORDER BY h.id DESC LIMIT 1) hc ON true
    WHERE pe.id = :id AND pe.deleted_at IS NULL`, { id: idDe(estudioId) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  const inf = await leerInforme(Number(e.id));
  // fin-13d (D1): con la entrega retenida por el cobro, el PDF sale como vista previa (sin firma, sello ni QR)
  const retenido = (!e.entregado && (await fin13Activo()) && !(await puedeEntregar(Number(e.orden) || null))) || (!e.entregado && (await mapaRetenido(Number(e.id)))) || (await sinPermisoEntrega(q));
  const med = await medicoPacs(idDe(medicoId) || Number(e.fid) || Number(e.mi) || 0);
  const st = await cfgTexto('pacs_pdf_sello_tipo', 'medico');
  const seguro = s(e.seg) ? `${s(e.seg)}${s(e.pol) ? ` · Póliza ${s(e.pol)}` : ''}` : 'Privado / no indicado';
  return {
    centro: await centroPacs(),
    cfg: { firma: await cfgBool('pacs_pdf_firma', true), sello_tipo: (SELLOS as string[]).includes(st) ? (st as SelloTipoPacs) : 'medico',
      sello_mm: await cfgNum('pacs_pdf_sello_mm', 40, 15, 60), firma_w: await cfgNum('firma_medico_width_mm', 45, 5, 120),
      firma_h: await cfgNum('firma_medico_height_mm', 12, 5, 120), vigencia_meses: await vigenciaMeses() },
    estudio: { id: Number(e.id), numero: s(e.num), modalidad: s(e.mo), tipo: s(e.tipo), region: s(e.reg), lado: ladoDe(e.lado), fecha: s(e.f), prioridad: s(e.pr), urgente: !!e.urg,
      solicitante: s(e.sol), indicacion: s(e.ind) },
    paciente: { nombre: s(e.pn), apellido: s(e.pa), doc_lbl: s(e.pc) ? 'Cédula' : s(e.pp) ? 'Pasaporte' : 'Documento', doc: s(e.pc) || s(e.pp) || '—', sexo: s(e.sx).toUpperCase(),
      edad: e.edad == null ? null : Number(e.edad), seguro },
    informe: inf ? { estado: inf.estado, version: inf.version, firmado: inf.firmado, tecnica: inf.tecnica, hallazgos: inf.hallazgos, conclusion: inf.conclusion, recomendaciones: inf.recomendaciones } : null,
    medico: med && retenido ? { ...med, firma: null, sello: null } : med,
    qr: inf?.estado === 'final' && e.qr && !retenido ? s(e.qr) : null,
    retenido: retenido ? 'Vista previa: la entrega está retenida hasta que se pague la factura.' : null,
    diseno: await disenoDoc('informe_pacs', e.dis, inf?.estado === 'final'),
    diseno_imagenes: (await disenoEnUso('imagenes_pacs'))?.contenido ?? null, // pl-pacs2
    mapa: await mapaHoja(Number(e.id)),
    adendas: inf?.estado === 'final' ? await adendasPdf(inf.id, inf.version, retenido) : [], // pacs-m2 · F5
  };
}

/** pacs-m2 · F5: cada adenda con la firma de su médico (sin firma mientras la entrega esté retenida). */
async function adendasPdf(informeId: number, version: number, retenido: boolean): Promise<NonNullable<PdfCtxPacs['adendas']>> {
  return Promise.all((await adendasDe(informeId, version)).map(async (a) => {
    const m = await medicoPacs(a.medico_id);
    return { texto: a.texto, firmado: a.firmado, medico: m ? { titulo: m.titulo, nombre: m.nombre, exequatur: m.exequatur, firma: retenido ? null : m.firma } : null };
  }));
}

/** Bitácora: PDF del informe descargado, impreso o visto (exportación de un documento clínico, docs/seguridad.md). */
export async function pdfLogPacs(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_ver_pacs'));
  const id = idDe(i.estudio_id), modo = ['descargar', 'imprimir', 'ver', 'imagenes'].includes(s(i.modo)) ? s(i.modo) : 'ver';
  const e = await uno<F>('SELECT numero_estudio AS n FROM pacs.estudios WHERE id = :id', { id });
  if (e) await log(q, 'pacs_pdf', `PDF del informe ${s(e.n)} (${modo})`, p, id);
  return { ok: true };
}
