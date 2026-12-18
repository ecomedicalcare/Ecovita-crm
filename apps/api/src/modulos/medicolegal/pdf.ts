import type { PdfDl } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { correoPublicado } from '../correos-motor/enviar';
import { EDAD_FIRMA, ESTADO, JOINS, codigoDoc, err, exigir, log, n, numDoc, puede, s, type Quien, type R } from './comun';
import { COLS_HUELLA, huellaCorta } from './huella';
import { clinicaDl, opcionesDl } from './opciones';
import { sanear } from './plantillas';
import { asegurarSnapshot, medicoInfo } from './snapshot';
import { urlVerificar } from './verificar';
import { evento } from './escribir';

/** Datos del PDF (dlGenerarPdfDocumento): el navegador lo arma con el mismo diseño de mPDF. */
export async function pdfDatos(id: number, origen: string): Promise<PdfDl> {
  const snap = await asegurarSnapshot(id);
  const d = await uno<R>(`SELECT d.*, d.id::int AS id, ${ESTADO} AS estado_ef, ${COLS_HUELLA}, to_char(d.revocado_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS rv,
      t.nombre AS tipo_doc, coalesce(t.descripcion,'') AS tdesc, p.nombre AS pn, coalesce(p.apellido,'') AS pa, coalesce(nullif(p.cedula,''), p.pasaporte, '') AS pced,
      ${EDAD_FIRMA} AS edad, coalesce(p.sexo,'') AS ps, p.fecha_nacimiento::text AS pfn ${JOINS} WHERE d.id = :id AND d.deleted_at IS NULL`, { id });
  if (!d) throw err('Documento no encontrado o en la papelera.', 404, 'no_encontrado');
  if (d.estado === 'pendiente') throw err('El documento todavía no está firmado.');
  const [cl, o, med] = [await clinicaDl(), await opcionesDl(), await medicoInfo(Number(d.medico_id) || null)];
  const codigo = codigoDoc(numDoc(d), d.ftxt), huella = huellaCorta(d);
  let pok: unknown = null; try { pok = JSON.parse(s(d.puntos_confirmados) || 'null'); } catch { pok = null; }
  return {
    id, codigo, huella, hash: s(d.hash_integridad).toLowerCase(), verificar_url: urlVerificar(origen, codigo, huella), estado: s(d.estado_ef) as PdfDl['estado'],
    tipo_doc: s(d.tipo_doc), descripcion: s(d.tdesc), fecha: s(d.ftxt), snapshot: sanear(snap) /* saneado al mostrar (R-03); la huella usa lo guardado */, procedimiento: s(d.procedimiento).trim(),
    ip: s(d.ip_firmante), modo_firma: s(d.modo_firma), lectura_seg: Number(d.lectura_seg) || 0,
    paciente: { nombre: `${s(d.pn)} ${s(d.pa)}`.trim(), cedula: s(d.pced).trim(), edad: n(d.edad), sexo: s(d.ps), fnac: (d.pfn as string) ?? null },
    firmado_como: s(d.nombre_paciente_firmado), firma_pac: /^data:image\/png;base64,/.test(s(d.firma_paciente)) ? s(d.firma_paciente) : '',
    firmante: { tipo: s(d.firmante_tipo) || 'paciente', nombre: s(d.firmante_nombre).trim(), cedula: s(d.firmante_cedula).trim(), parentesco: s(d.firmante_parentesco).trim() },
    testigo: s(d.testigo_nombre).trim() ? { nombre: s(d.testigo_nombre).trim(), cedula: s(d.testigo_cedula).trim(),
      firma: /^data:image\/png;base64,/.test(s(d.firma_testigo)) ? s(d.firma_testigo) : '' } : null,
    puntos_ok: Array.isArray(pok) ? pok.map(String).filter(Boolean) : [],
    medico: med ? { nombre: med.nombre, cmd: med.cmd, especialidad: med.especialidad, sexo: med.sexo, firma: (s(d.firma_medico) || med.firma) || null } : null,
    revocado: d.rv ? { fecha: s(d.rv), motivo: s(d.revocado_motivo) } : null, anulado_motivo: s(d.anulado_motivo),
    clinica: cl, cfg: { color: o.dl_pdf_color, papel: o.dl_pdf_papel as PdfDl['cfg']['papel'], qr: !!o.dl_pdf_qr, huella: !!o.dl_pdf_huella, ip: !!o.dl_pdf_ip,
      lectura: !!o.dl_pdf_lectura, testigo: o.dl_testigo, pie: o.dl_pdf_pie },
  };
}

/** Correo con el PDF adjunto (lo arma el navegador); asunto y mensaje de Configuraciones. */
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export async function enviarCorreo(q: Quien, i: Record<string, unknown>, p: Peticion, origen: string) {
  exigir(puede(q, 'puede_ver_documentos_legales'));
  const id = Number(i.doc_id) || 0, email = s(i.email).trim();
  if (!id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw err('Escribe un correo válido.');
  const d = await pdfDatos(id, origen);
  const pdf = s(i.pdf), b = /^[A-Za-z0-9+/=]+$/.test(pdf) ? Buffer.from(pdf, 'base64') : null;
  if (!b || b.length < 500 || b.length > 12_000_000 || b.subarray(0, 5).toString() !== '%PDF-') throw err('No se pudo preparar el PDF del documento.');
  const o = await opcionesDl(), vars: Record<string, string> = { documento: d.tipo_doc, clinica: d.clinica.nombre, paciente: d.paciente.nombre, codigo: d.codigo };
  const rep = (t: string) => t.replace(/\{(documento|clinica|paciente|codigo)\}/g, (_, k: string) => vars[k]!);
  const parr = rep(o.dl_correo_mensaje).split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 8);
  // doc-5b: la plantilla publicada en Plantillas › Correos › Médico-legales (el PDF va siempre adjunto); sin ella, la de Legales
  const pub = await correoPublicado('medicolegal', vars);
  const asunto = pub?.asunto || rep(o.dl_correo_asunto).trim().slice(0, 180) || `Su ${d.tipo_doc} — ${d.clinica.nombre}`;
  const html = pub?.html ?? `<p>Estimado(a) ${esc(d.paciente.nombre)},</p>${parr.map((x) => `<p>${esc(x)}</p>`).join('')}<p style="color:#64748b;font-size:12px">Si usted no esperaba este correo, por favor ignórelo y avísenos.</p>`;
  const nombre = `${d.tipo_doc.replace(/[^A-Za-z0-9áéíóúÁÉÍÓÚñÑüÜ ._-]+/g, '').trim() || 'Documento'} ${d.fecha.slice(8, 10)}-${d.fecha.slice(5, 7)}-${d.fecha.slice(0, 4)}.pdf`;
  const r = await correo(email, d.paciente.nombre, asunto, html, pub?.texto ?? parr.join('\n\n'), [{ filename: nombre, content: b, contentType: 'application/pdf' }]);
  if (!r.ok) throw err('No se pudo enviar el correo. Revisa Configuraciones › Correo (SMTP).', 502, 'smtp');
  await evento(id, 'correo', `Enviado por correo (…@${email.split('@')[1]})`, q.uid);
  await log(q, 'enviar_email', `Doc #${id} enviado por correo (PDF adjunto) a ${email}`, p, id);
  return { ok: true, msg: 'Correo enviado con el PDF adjunto.' };
}
