import type { PdfDoc, ValidacionDoc } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { exigirPase, mascaraDoc, mascaraNombre } from '@/lib/validacion';
import { cfg, cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import { EDAD, JOIN_MED, err, vigDefecto } from './comun';
import { comoDataUri, imgPara } from './archivo';
import { medsDe } from './leer';
import { tipoDoc } from './tipos';
import { disenoDe } from './diseno';
import { clasificar, fmtCedula, fmtTel, hoyRd, signosLeer, vigencia } from './util';

/**
 * Datos del PDF: el documento, el paciente (con ARS y póliza), el médico (firma, sello y su
 * forma), el centro y los ajustes de Configuraciones. El diseño lo pinta la web con el MISMO HTML del CRM.
 * Cada impresión suma al contador (veces_impresa) y la primera fija fecha_impresion, como el CRM.
 */
const SQL = `SELECT i.*, (SELECT count(*)::int FROM documentos.indicacion_versiones v WHERE v.indicacion_id = i.id) AS correcciones, i.fecha_emision::text AS fe, i.fecha_vencimiento::text AS fv, p.nombre AS pn, p.apellido AS pa, p.cedula AS pc, p.pasaporte AS pp, p.sexo AS ps, p.telefono AS pt,
    ${EDAD('p.fecha_nacimiento')} AS edad, hc.seguro_medico AS ars, hc.numero_poliza AS poliza,
    coalesce(nullif(trim(coalesce(med.nombre,'') || ' ' || coalesce(med.apellido,'')), ''), au.nombre, '') AS mn, coalesce(med.sexo, 'M') AS ms,
    coalesce(e.nombre, '') AS mesp, coalesce(med.subespecialidad, '') AS msub, coalesce(med.exequatur, '') AS mexe, coalesce(med.cmd, '') AS mcmd,
    med.firma AS mfirma, med.sello AS msello, coalesce(med.sello_forma, 'circular') AS mforma
  FROM documentos.indicaciones i LEFT JOIN clinico.pacientes p ON p.id = i.paciente_id ${JOIN_MED}
  LEFT JOIN clinico.especialidades e ON e.id = med.especialidad_id LEFT JOIN clinico.historias_clinicas hc ON hc.paciente_id = p.id AND hc.deleted_at IS NULL`;

/** Datos del centro y ajustes del PDF (Configuraciones): los usa cada documento y la muestra de Plantillas. */
export async function centroYCfg(): Promise<Pick<PdfDoc, 'centro' | 'cfg'>> {
  const formato = String(await cfgTexto('indicacion_pdf_formato', 'carta')).toLowerCase();
  const n = (k: string, d: number, min: number) => cfgNum(k, d, min, 400);
  return {
    centro: { nombre: await cfgTexto('clinic_name', 'Ecognia'), especialidad: await cfgTexto('clinic_specialty', 'Unidad Médica Diagnóstica'),
      direccion: await cfgTexto('clinic_address', 'Santo Domingo, RD'), telefono: await cfgTexto('clinic_phone', ''), whatsapp: await cfgTexto('clinic_whatsapp', ''),
      email: await cfgTexto('clinic_email', ''), rnc: await cfgTexto('clinic_rnc', ''), logo: await imgPara(await cfgTexto('clinic_logo_path', '')), // sin logo, sin imagen (BTN-2)
      sello: (await cfgBool('clinic_sello_mostrar', true)) ? (await imgPara(await cfgTexto('clinic_sello_path', ''))) || null : null, sello_mm: await n('clinic_sello_size_mm', 25, 10) },
    cfg: { formato: (['carta', 'media', 'a5'].includes(formato) ? formato : 'carta') as PdfDoc['cfg']['formato'], marca_agua: await cfgBool('indicacion_pdf_marca_agua', true),
      marca_alpha: Number(await cfg('indicacion_pdf_marca_agua_alpha', 0.07)) || 0.07, firma: await cfgBool('indicacion_pdf_firma', true), sello: await cfgBool('indicacion_pdf_sello_medico', true),
      logo: await cfgBool('clinic_logo_mostrar', true), firma_w: await n('firma_medico_width_mm', 45, 20), firma_h: await n('firma_medico_height_mm', 12, 6),
      sello_mm: await n('sello_medico_size_mm', 22, 10), sello_w: await n('sello_medico_ancho_mm', 30, 10), sello_h: await n('sello_medico_alto_mm', 18, 10) },
  };
}

async function armar(r: Record<string, unknown>): Promise<PdfDoc> {
  const id = Number(r.id), meds = (await medsDe([id])).get(id) ?? [];
  const tipo = String(r.tipo ?? clasificar(String(r.cuerpo ?? ''), meds.length));
  return {
    id, numero: String(r.numero_indicacion ?? ''), tipo, T: await tipoDoc(tipo), estado: String(r.estado ?? 'activa'), fecha_emision: String(r.fe ?? '').slice(0, 10) || hoyRd(),
    cuerpo: String(r.cuerpo ?? ''), diagnostico: (r.diagnostico as string) || null, signos: signosLeer(r.signos), qr: String(r.qr_token ?? ''), medicamentos: meds,
    vig: vigencia({ dias_vigencia: r.dias_vigencia, fecha_emision: r.fe, fecha_vencimiento: r.fv, estado: r.estado }, await vigDefecto()),
    paciente: { nombre: `${r.pn ?? ''} ${r.pa ?? ''}`.trim() || 'Paciente no disponible', edad: r.edad == null ? null : Number(r.edad), sexo: (r.ps as string) ?? null,
      cedula: fmtCedula(r.pc), pasaporte: String(r.pp ?? ''), telefono: fmtTel(r.pt), ars: String(r.ars ?? ''), poliza: String(r.poliza ?? '') },
    medico: { nombre: String(r.mn ?? ''), sexo: String(r.ms ?? 'M'), especialidad: String(r.mesp ?? ''), subespecialidad: String(r.msub ?? ''), exequatur: String(r.mexe ?? ''),
      cmd: String(r.mcmd ?? ''), firma: (r.mfirma as string) || null, sello: (r.msello as string) || null, sello_forma: String(r.mforma ?? 'circular') },
    ...(await centroYCfg()),
    // doc-3: el diseño con el que se emitió (vacío = la hoja de siempre)
    diseno: r.plantilla_id ? await disenoDe(Number(r.plantilla_id)) : null,
  };
}

/** Con sesión (permiso de imprimir): cuenta la impresión. */
export async function datosPdf(id: number, contar: boolean) {
  const r = await uno<Record<string, unknown>>(`${SQL} WHERE i.id = :id AND i.deleted_at IS NULL`, { id });
  if (!r) throw err('Documento no encontrado.', 404, 'no_encontrado');
  if (contar) await ej(`UPDATE documentos.indicaciones SET estado = CASE WHEN estado = 'activa' THEN 'impresa' ELSE estado END, veces_impresa = coalesce(veces_impresa, 0) + 1,
      fecha_impresion = coalesce(fecha_impresion, now()) WHERE id = :id`, { id });
  return { ...(await armar(r)), correcciones: Number(r.correcciones) };
}

/**
 * Validación pública del QR (qr-1, Q2–Q3): estado, fechas, médico y paciente enmascarado, sin el texto ni los
 * medicamentos. El PDF solo con el pase del paciente (fecha de nacimiento) y si sigue vigente y no está anulado.
 */
export async function validar(token: string, pase: string | null, conPdf: boolean): Promise<ValidacionDoc | PdfDoc> {
  if (!/^[a-f0-9]{32}$/.test(token)) throw err('Token de validación inválido o malformado.', 400, 'token');
  if (conPdf) exigirPase('indicacion', token, pase);
  const r = await uno<Record<string, unknown>>(`${SQL} WHERE i.qr_token = :t AND i.deleted_at IS NULL`, { t: token });
  if (!r) throw err('No se encontró ningún documento con este código de verificación.', 404, 'no_encontrado');
  const d = await armar(r);
  const valido = d.estado !== 'anulada' && d.vig.restantes >= 0;
  if (conPdf) {
    if (!valido) throw err('El documento ya no está vigente: no se puede descargar.', 410, 'vencido');
    // Página pública: firma y sellos incrustados, nunca la ruta del archivo (R-01)
    return { ...d, medico: { ...d.medico, firma: await comoDataUri(d.medico.firma), sello: await comoDataUri(d.medico.sello) },
      centro: { ...d.centro, sello: await comoDataUri(d.centro.sello) } };
  }
  return {
    valido, motivo: d.estado === 'anulada' ? 'Este documento fue ANULADO y no tiene validez médica.' : d.vig.restantes < 0 ? 'Este documento está VENCIDO.' : null,
    numero: d.numero, titulo: d.T.titulo, color: d.T.color, simbolo: d.T.simbolo, fecha: d.fecha_emision, vence: d.vig.vence, estado: d.estado, vig: d.vig,
    paciente: { nombre: mascaraNombre(d.paciente.nombre), doc: mascaraDoc(d.paciente.cedula ?? '') },
    medico: { nombre: `${d.medico.sexo === 'F' ? 'Dra.' : 'Dr.'} ${d.medico.nombre}`.trim(), especialidad: d.medico.especialidad, exequatur: d.medico.exequatur,
      // RONDA 28 del CRM: firma y sello en la página de validación, si Plantillas › Reglas lo enciende (apagado por defecto)
      ...(d.estado !== 'anulada' && (await cfgBool('indicacion_validar_firma_sello', false)) && { firma: await comoDataUri(d.medico.firma), sello: await comoDataUri(d.medico.sello), sello_forma: d.medico.sello_forma }) },
    centro: d.centro.nombre, pdf: valido,
  };
}
