import { esDeConsulta, type CertActividad, type CertDetalle, type PdfCert } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import { DIAS_POR_VENCER, DIAS_REST, EDAD, EFECTIVO, err, idioma } from './comun';
import { nombreIdioma, textosIdioma } from './idiomas';
import { imgPara } from '../docmed/archivo';
import { retencionPdf } from './emision';
import { disenoDe } from './diseno';
import { sinPermisoEntrega } from '../clinico/barrera';

/** Detalle de un certificado (modo ver), datos del PDF y validación pública. */
const SQL = `SELECT c.*, c.id::int AS id, c.fecha_emision::text AS fe, c.fecha_vencimiento::text AS fv, c.fecha_inicio::text AS fi, c.fecha_fin::text AS ff,
    c.fecha_anulacion::text AS fa, c.pdf_generado_en::text AS pg, c.apostilla_subida_en::text AS aps, c.apostilla_enviada_en::text AS ape, ${EFECTIVO} AS efectivo, ${DIAS_REST} AS dr,
    p.nombre AS pn, coalesce(p.apellido, '') AS pa, p.cedula AS pc, p.pasaporte AS pp, p.sexo AS ps, p.nacionalidad AS pnac, p.email AS pe, p.telefono AS pt,
    p.fecha_nacimiento::text AS pfn, ${EDAD('p.fecha_nacimiento')} AS edad,
    med.id::int AS mid, coalesce(med.nombre, au.nombre, '') AS mn, coalesce(med.apellido, '') AS ma, coalesce(med.sexo, 'M') AS ms, coalesce(e.nombre, '') AS mesp,
    coalesce(med.subespecialidad, '') AS msub, coalesce(med.exequatur, '') AS mexe, coalesce(med.cmd, '') AS mcmd, coalesce(med.cedula, '') AS mced,
    med.firma AS mfirma, med.sello AS msello, coalesce(med.sello_forma, 'circular') AS mforma,
    cof.id::int AS cid, cof.nombre AS cn, coalesce(cof.apellido, '') AS ca, coalesce(cof.sexo, 'M') AS cs, coalesce(ce.nombre, '') AS cesp, coalesce(cof.exequatur, '') AS cexe,
    coalesce(cof.cmd, '') AS ccmd, cof.firma AS cfirma, cof.sello AS csello,
    emp.id::int AS eid, emp.nombre AS en, emp.nombre_comercial AS enc, emp.logo AS elogo
  FROM documentos.certificados c JOIN clinico.pacientes p ON p.id = c.paciente_id
  LEFT JOIN clinico.medicos med ON med.id = c.medico_ref_id LEFT JOIN seguridad.usuarios au ON au.id = c.medico_usuario_id
  LEFT JOIN clinico.especialidades e ON e.id = med.especialidad_id
  LEFT JOIN clinico.medicos cof ON cof.id = c.medico_cofirmante_id LEFT JOIN clinico.especialidades ce ON ce.id = cof.especialidad_id
  LEFT JOIN ocupacional.empresas emp ON emp.id = c.empresa_id`;
type R = Record<string, unknown>;
const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
const s = (v: unknown) => (v == null ? null : String(v));

export async function fila(id: number): Promise<R> {
  const r = await uno<R>(`${SQL} WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!r) throw err('Certificado no encontrado.', 404, 'no_encontrado');
  return r;
}
const medico = (r: R) => ({ id: Number(r.mid) || 0, nombre: String(r.mn ?? ''), apellido: String(r.ma ?? ''), sexo: String(r.ms ?? 'M'), especialidad: String(r.mesp ?? ''),
  subespecialidad: String(r.msub ?? ''), exequatur: String(r.mexe ?? ''), cmd: String(r.mcmd ?? ''), cedula: String(r.mced ?? '') });
const sv = (r: R) => ({ ta_s: num(r.sv_ta_sistolica), ta_d: num(r.sv_ta_diastolica), fc: num(r.sv_fc), resp: num(r.sv_resp), peso: num(r.sv_peso),
  peso_unidad: (r.sv_peso_unidad === 'kg' ? 'kg' : 'lbs') as 'kg' | 'lbs', talla: num(r.sv_talla), incluir: r.sv_incluir_en_pdf !== false });

/** Etiquetas de la actividad y valores legibles (antes se veían IDs crudos). */
const CAMPOS: Record<string, string> = { texto_personalizado: 'Texto del certificado', medico_ref_id: 'Médico emisor', idioma_certificado: 'Idioma', observaciones: 'Observaciones',
  diagnostico: 'Diagnóstico', tipo_certificado: 'Tipo', apto: 'Aptitud', dias_vigencia: 'Vigencia (días)', empresa_id: 'Empresa', medico_cofirmante_id: 'Co-firmante',
  reposo_dias: 'Días de reposo', fecha_inicio: 'Fecha de inicio', fecha_fin: 'Fecha de fin', destino_pais: 'País de destino', apostillar: 'Apostilla',
  dirigido_a: 'Dirigido a', hora_llegada: 'Hora de llegada', hora_salida: 'Hora de salida', pdf_firma: 'Firma en el PDF', pdf_sello: 'Sello en el PDF' };
export const TIPO: Record<string, string> = { escolar: 'Escolar', academico: 'Académico', laboral: 'Laboral', viaje: 'Viaje', aptitud_fisica: 'Aptitud Física', buena_salud: 'Buena Salud',
  licencia: 'Licencia médica', asistencia: 'Constancia de asistencia' };

export async function detalle(id: number): Promise<CertDetalle> {
  const r = await fila(id);
  const dr = num(r.dr);
  const hist = await sel<R>(`SELECT h.campo, coalesce(h.valor_anterior, '') AS va, coalesce(h.valor_nuevo, '') AS vn, h.creado_en::text AS f, coalesce(u.nombre, 'Sistema') AS us
    FROM documentos.certificado_historial h LEFT JOIN seguridad.usuarios u ON u.id = h.usuario_id WHERE h.certificado_id = :id AND h.deleted_at IS NULL ORDER BY h.creado_en DESC LIMIT 30`, { id });
  const env = await sel<R>(`SELECT e.canal, coalesce(e.destino, '') AS destino, coalesce(e.ok, false) AS ok, e.detalle, e.creado_en::text AS f, coalesce(u.nombre, 'Sistema') AS us
    FROM documentos.certificado_envios e LEFT JOIN seguridad.usuarios u ON u.id = e.enviado_por WHERE e.certificado_id = :id AND e.deleted_at IS NULL ORDER BY e.creado_en DESC LIMIT 30`, { id });
  const ids = [...new Set(hist.filter((h) => ['medico_ref_id', 'medico_cofirmante_id'].includes(String(h.campo))).flatMap((h) => [Number(h.va), Number(h.vn)]).filter(Boolean))];
  const meds = new Map((ids.length ? await sel<{ id: number; n: string }>(`SELECT id::int, CASE WHEN sexo = 'F' THEN 'Dra. ' ELSE 'Dr. ' END || nombre || ' ' || coalesce(apellido, '') AS n
    FROM clinico.medicos WHERE id IN (:ids)`, { ids }) : []).map((m) => [m.id, m.n]));
  const nombresIdi = await nombreIdioma();
  const legible = (campo: string, v: string) => {
    if (!v) return '';
    if (campo === 'medico_ref_id' || campo === 'medico_cofirmante_id') return meds.get(Number(v)) ?? `#${v}`;
    if (campo === 'apostillar') return ['1', 'true', 't'].includes(v) ? 'Para apostillar' : 'Sin apostilla';
    if (campo === 'apto') return ['1', 'true', 't'].includes(v) ? 'Apto' : 'No apto';
    if (campo === 'idioma_certificado') return nombresIdi.get(v) ?? v;
    if (campo === 'pdf_firma' || campo === 'pdf_sello') return ['1', 'true', 't'].includes(v) ? 'Visible' : 'Oculta';
    if (campo === 'tipo_certificado') return TIPO[v] ?? v;
    return v.replace(/<[^>]*>/g, '');
  };
  const actividad: CertActividad[] = [
    ...env.map((e): CertActividad => ({ t: 'env', fecha: String(e.f ?? ''), canal: e.canal === 'whatsapp' ? 'whatsapp' : 'correo', destino: String(e.destino), ok: !!e.ok, detalle: s(e.detalle), usuario: String(e.us) })),
    ...hist.map((h): CertActividad => ({ t: 'hist', fecha: String(h.f ?? ''), campo: CAMPOS[String(h.campo)] ?? String(h.campo), antes: legible(String(h.campo), String(h.va)), despues: legible(String(h.campo), String(h.vn)), usuario: String(h.us) })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
  let evaluacion = num(r.evaluacion_id);
  if (!evaluacion) evaluacion = num((await uno<R>(`SELECT id::int FROM clinico.evaluaciones WHERE paciente_id = :p AND estado = 'finalizado' AND deleted_at IS NULL ORDER BY creado_en DESC LIMIT 1`, { p: r.paciente_id }))?.id);
  return {
    id, numero: String(r.numero_certificado ?? ''), tipo: r.tipo_certificado as CertDetalle['tipo'], estado: String(r.estado ?? 'activo'), efectivo: r.efectivo as CertDetalle['efectivo'],
    idioma: idioma(r.idioma_certificado), apto: r.apto !== false, justificacion_no_apto: s(r.justificacion_no_apto), fecha_emision: String(r.fe ?? ''), fecha_vencimiento: s(r.fv),
    dias_vigencia: num(r.dias_vigencia), dias_restantes: dr, renovable: !esDeConsulta(r.tipo_certificado) && r.estado === 'activo' && dr !== null && dr <= DIAS_POR_VENCER,
    diagnostico: s(r.diagnostico), reposo_dias: num(r.reposo_dias), fecha_inicio: s(r.fi), fecha_fin: s(r.ff), observaciones: s(r.observaciones), texto_personalizado: s(r.texto_personalizado),
    motivo_anulacion: s(r.motivo_anulacion), fecha_anulacion: s(r.fa), qr_token: String(r.qr_token ?? ''), codigo_corto: s(r.codigo_corto), pdf_hash: s(r.pdf_hash), pdf_generado_en: s(r.pg),
    sv: sv(r),
    paciente: { id: Number(r.paciente_id), nombre: String(r.pn ?? ''), apellido: String(r.pa ?? ''), cedula: s(r.pc), pasaporte: s(r.pp), sexo: s(r.ps), nacionalidad: s(r.pnac),
      edad: num(r.edad), email: s(r.pe), telefono: s(r.pt), fecha_nacimiento: s(r.pfn) },
    medico: r.mn ? medico(r) : null, cofirmante: r.cid ? { id: Number(r.cid), nombre: `${r.cn} ${r.ca}`.trim(), sexo: String(r.cs) } : null,
    empresa: r.eid ? { id: Number(r.eid), nombre: String(r.enc || r.en) } : null, evaluacion_id: evaluacion, evaluacion_vinculada: !!num(r.evaluacion_id), renovado_de_id: num(r.renovado_de_id),
    consulta_id: num(r.consulta_id), dirigido_a: s(r.dirigido_a), hora_llegada: s(r.hora_llegada)?.slice(0, 5) ?? null, hora_salida: s(r.hora_salida)?.slice(0, 5) ?? null,
    destino: s(r.destino_pais) || null, apostilla: { pedir: !!r.apostillar, enviada_en: s(r.ape),
      archivo: r.apostilla_ruta ? { nombre: String(r.apostilla_nombre || `Apostilla_${r.numero_certificado}.${r.apostilla_ext}`), ext: String(r.apostilla_ext ?? ''), fecha: String(r.aps ?? '') } : null },
    pdf: { ...(await firmaSello(r)), propio: r.pdf_firma != null || r.pdf_sello != null, hay_firma: !!r.mfirma, hay_sello: !!r.msello },
    actividad,
  };
}

/** Firma y sello del médico en el PDF: lo que se eligió en el certificado o, si no, lo de Configuraciones. */
async function firmaSello(r: R) {
  return { firma: r.pdf_firma != null ? !!r.pdf_firma : await cfgBool('cert_pdf_firma_medico', true), sello: r.pdf_sello != null ? !!r.pdf_sello : await cfgBool('cert_pdf_sello_medico', true) };
}

/** Datos del PDF: el certificado + ajustes de Configuraciones (cert_pdf_*, firma/sello y centro). */
export async function pdfDatos(r: R, q?: { uid: number; claims: import('@ecovita/shared').AccessClaims }): Promise<PdfCert> {
  const n = (k: string, d: number) => cfgNum(k, d, 1, 400), fs = await firmaSello(r), idi = idioma(r.idioma_certificado);
  // fin-13d: el borrador y lo retenido por el cobro salen como vista previa (sin firma, sellos ni QR)
  const ret = (await retencionPdf(Number(r.id), String(r.estado ?? 'activo'), num(r.orden_id)))
    ?? (!esDeConsulta(r.tipo_certificado) && (await sinPermisoEntrega(q)) ? 'Vista previa: para la versión final hace falta el permiso «Entregar informes y documentos».' : null), sin = !!ret;
  return {
    id: Number(r.id), numero: String(r.numero_certificado ?? ''), tipo: r.tipo_certificado as PdfCert['tipo'], estado: String(r.estado ?? 'activo'), idioma: idi, retenido: ret,
    trad: idi === 'es' || idi === 'en' ? null : await textosIdioma(idi),
    fecha_emision: String(r.fe ?? ''), fecha_vencimiento: s(r.fv), fecha_anulacion: s(r.fa), motivo_anulacion: s(r.motivo_anulacion), texto_personalizado: String(r.texto_personalizado ?? ''),
    observaciones: s(r.observaciones), diagnostico: s(r.diagnostico), reposo_dias: num(r.reposo_dias), fecha_inicio: s(r.fi), fecha_fin: s(r.ff), qr_token: sin ? '' : String(r.qr_token ?? ''),
    codigo_corto: sin ? null : s(r.codigo_corto), dirigido_a: s(r.dirigido_a), sv: sv(r),
    paciente: { nombre: String(r.pn ?? ''), apellido: String(r.pa ?? ''), cedula: s(r.pc), pasaporte: s(r.pp), sexo: s(r.ps), nacionalidad: s(r.pnac), edad: num(r.edad), fecha_nacimiento: s(r.pfn) },
    medico: { ...medico(r), firma: sin ? null : s(r.mfirma), sello: sin ? null : s(r.msello), sello_forma: String(r.mforma ?? 'circular') },
    cofirmante: r.cid ? { id: Number(r.cid), nombre: String(r.cn ?? ''), apellido: String(r.ca ?? ''), sexo: String(r.cs ?? 'M'), especialidad: String(r.cesp ?? ''), exequatur: String(r.cexe ?? ''),
      cmd: String(r.ccmd ?? ''), firma: sin ? null : s(r.cfirma), sello: sin ? null : s(r.csello) } : null,
    empresa: r.eid ? { nombre: String(r.en ?? ''), nombre_comercial: s(r.enc), logo: s(r.elogo) } : null,
    centro: { nombre: await cfgTexto('clinic_name', 'Ecognia'), rnc: await cfgTexto('clinic_rnc', '1-32-57510-5'), telefono: await cfgTexto('clinic_phone', '(809) 466-7162'),
      whatsapp: await cfgTexto('clinic_whatsapp', '(829) 935-1611'), direccion: await cfgTexto('clinic_address', 'Santo Domingo, RD'), logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))) || null,
      logo_mostrar: await cfgBool('clinic_logo_mostrar', true), logo_mm: await n('clinic_logo_width_mm', 22),
      sello: !sin && (await cfgBool('clinic_sello_mostrar', true)) && (await cfgBool('cert_pdf_sello', true)) ? (await imgPara(await cfgTexto('clinic_sello_path', ''))) || null : null, sello_mm: await n('clinic_sello_size_mm', 25) },
    cfg: { firma: fs.firma && !sin, sello_medico: fs.sello && !sin, qr: !sin && (await cfgBool('cert_pdf_qr_verificacion', false)),
      legal: (await cfgBool('cert_pdf_texto_legal', false)) ? (await cfgTexto('cert_texto_legal', '')).trim() : '', pie: (await cfgTexto('cert_texto_pie', '')).trim(),
      firma_w: await n('firma_medico_width_mm', 45), firma_h: await n('firma_medico_height_mm', 12), sello_mm: await n('sello_medico_size_mm', 22),
      sello_w: await n('sello_medico_ancho_mm', 30), sello_h: await n('sello_medico_alto_mm', 18) },
    diseno: r.plantilla_id ? await disenoDe(Number(r.plantilla_id)) : null,
  };
}
export const sqlFila = SQL;
