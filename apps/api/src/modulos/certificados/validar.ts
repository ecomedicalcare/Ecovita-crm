import { ej, uno } from '@/lib/pg';
import { permitir } from '@/lib/limites';
import { cfgBool, cfgTexto } from '../acceso/config';
import { comoDataUri } from '../docmed/archivo';
import { err, idioma } from './comun';
import { infoIdioma } from './idiomas';
import { pdfDatos, sqlFila } from './detalle';
import { exigirQrCert } from './emision';

/**
 * Validación pública del QR o del código corto (validar-certificado.php), sin sesión: 20 intentos cada 10 minutos por IP,
 * marca «vencido» si ya pasó la fecha, datos parciales del paciente (privacidad) y, si sigue vigente, el PDF.
 */
async function limite(ip: string) {
  // 20 intentos cada 10 minutos por IP, compartido por todos los procesos (seguridad.limites, auditoría H-10)
  if (!(await permitir(`cert:${ip}`, 20, 600))) throw err('Demasiados intentos de validación desde tu conexión. Espera unos minutos e inténtalo de nuevo.', 429, 'limite');
}
const ocultar = (n: string) => n.trim().split(/\s+/).map((x) => ([...x].length <= 2 ? x : [...x].slice(0, 2).join('') + '•'.repeat([...x].length - 2))).join(' ');
const parcial = (d: string) => { const s = d.trim(); return !s ? '' : s.length <= 6 ? '•'.repeat(s.length) : `${s.slice(0, 3)}${'•'.repeat(s.length - 6)}${s.slice(-3)}`; };
const TIPOS: Record<string, string> = { escolar: 'Certificado Escolar', academico: 'Certificado Académico', laboral: 'Certificado Laboral', viaje: 'Certificado de Viaje',
  aptitud_fisica: 'Certificado de Aptitud Física', buena_salud: 'Certificado de Buena Salud' };

/** Encabezado de la página pública (logo blanco, RNC, teléfono, WhatsApp, dirección). */
export async function centroVal() {
  return { nombre: await cfgTexto('clinic_name', 'Ecomedicc'), logo: (await cfgTexto('clinic_logo_white_path', '')) || 'images/logo-white.png', rnc: await cfgTexto('clinic_rnc', ''),
    telefono: await cfgTexto('clinic_phone', ''), whatsapp: await cfgTexto('clinic_whatsapp', ''), direccion: await cfgTexto('clinic_address', '') };
}

export async function validarCert(token: string, codigo: string, conPdf: boolean, ip: string) {
  await limite(ip);
  let r: Record<string, unknown> | undefined;
  if (token) {
    if (!/^[a-f0-9]{32}$/.test(token)) throw err('Token de validación inválido o malformado.', 400, 'token');
    r = await uno(`${sqlFila} WHERE c.qr_token = :t AND c.deleted_at IS NULL`, { t: token });
    if (!r) throw err('No se encontró ningún certificado con este token de verificación.', 404, 'no_encontrado');
  } else if (codigo) {
    const k = codigo.toUpperCase().trim();
    if (!/^[A-Z0-9]{6,8}$/.test(k)) throw err('Código inválido. Verifica que lo escribiste correctamente.', 400, 'codigo');
    r = await uno(`${sqlFila} WHERE c.codigo_corto = :k AND c.deleted_at IS NULL`, { k });
    if (!r) throw err('No se encontró ningún certificado con ese código.', 404, 'no_encontrado');
  } else throw err('Falta el token o código de validación.', 400, 'falta');
  let estado = String(r.estado ?? 'activo');
  const dr = r.dr == null ? null : Number(r.dr);
  if (estado === 'activo' && dr !== null && dr < 0) {
    await ej(`UPDATE documentos.certificados SET estado = 'vencido' WHERE id = :id AND estado = 'activo'`, { id: r.id });
    estado = 'vencido';
  }
  // fin-13d (H16): el QR de lo emitido y no pagado queda retenido (lo anulado y lo vencido se siguen mostrando como tales)
  if (estado === 'activo') await exigirQrCert(Number(r.id), r.orden_id == null ? null : Number(r.orden_id));
  if (conPdf) {
    if (estado !== 'activo') throw err(estado === 'vencido' ? 'Este certificado superó su vigencia; la descarga pública está deshabilitada.' : 'Certificado no disponible para descarga.', 410, 'no_disponible');
    const d = await pdfDatos(r);
    // Página pública: firmas y sellos incrustados, nunca la ruta del archivo (R-01)
    return { ...d, medico: { ...d.medico, firma: await comoDataUri(d.medico.firma), sello: await comoDataUri(d.medico.sello) },
      cofirmante: d.cofirmante && { ...d.cofirmante, firma: await comoDataUri(d.cofirmante.firma), sello: await comoDataUri(d.cofirmante.sello) },
      centro: { ...d.centro, sello: await comoDataUri(d.centro.sello) } };
  }
  const activo = estado === 'activo', total = Number(r.dias_vigencia) || 0, doc = String(r.pc || r.pp || '');
  const fs = activo && r.mid && (await cfgBool('cert_validar_firma_sello', false)) && r.pdf_firma !== false;
  return {
    estado, numero: String(r.numero_certificado ?? ''), token: String(r.qr_token ?? ''), tipo: TIPOS[String(r.tipo_certificado)] ?? String(r.tipo_certificado), idioma: idioma(r.idioma_certificado), idioma_info: await infoIdioma(idioma(r.idioma_certificado)),
    motivo_anulacion: estado === 'anulado' ? (r.motivo_anulacion as string) ?? null : null, fecha_anulacion: (r.fa as string) ?? null,
    dias_restantes: activo ? dr : null, dias_vigencia: total || null, pct: activo && total && dr !== null ? Math.max(0, Math.min(100, Math.round((dr / total) * 100))) : 100,
    paciente: { nombre: ocultar(`${r.pn ?? ''} ${r.pa ?? ''}`), doc_label: r.pc ? 'Cédula (parcial)' : r.pp ? 'Pasaporte (parcial)' : 'Documento', doc: parcial(doc) },
    medico: { nombre: `${r.ms === 'F' ? 'Dra.' : 'Dr.'} ${`${r.mn ?? ''} ${r.ma ?? ''}`.trim()}`, especialidad: activo ? String(r.mesp || '—') : null,
      exequatur: activo ? String(r.mexe || '—') : null, cmd: activo && r.mcmd ? String(r.mcmd) : null, firma: fs ? await comoDataUri(r.mfirma as string) : null, sello: fs ? await comoDataUri(r.msello as string) : null,
      sello_redondo: r.mforma !== 'rectangular' },
    fecha_emision: String(r.fe ?? ''), fecha_vencimiento: (r.fv as string) ?? null, fecha_inicio: activo ? (r.fi as string) ?? null : null, fecha_fin: activo ? (r.ff as string) ?? null : null,
    sv: activo ? { ta_s: r.sv_ta_sistolica ?? null, ta_d: r.sv_ta_diastolica ?? null, fc: r.sv_fc ?? null, resp: r.sv_resp ?? null, peso: r.sv_peso ?? null,
      peso_unidad: r.sv_peso_unidad === 'kg' ? 'kg' : 'lbs', talla: r.sv_talla ?? null } : null,
    hash: activo ? (r.pdf_hash as string) ?? null : null, codigo_corto: activo ? (r.codigo_corto as string) ?? null : null, centro: await centroVal(),
  };
}
