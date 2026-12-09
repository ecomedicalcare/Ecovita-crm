import { fin13Activo } from '../clinico/ordenes';
import { exigirEntregaPublica, puedeEntregar, sinPermisoEntrega } from '../clinico/barrera';
import { APTITUD_EVAL, limpiarAptitudDet, type PdfCtxEval, type ValidarEval } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { permitir } from '@/lib/limites';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import { comoDataUri } from '../docmed/archivo';
import { centroVal } from '../certificados/validar';
import type { Peticion } from '../acceso/registro';
import { err, log, s, type Quien } from './comun';

/**
 * evaluacion-3 parte 1 · PDF: el contexto que el documento necesita además del formulario
 * — centro, ajustes eval_pdf_*, médico firmante con firma y sello incrustados (R-01), archivos adjuntos, fecha y token del
 * QR — y la validación pública del QR (sin sesión, con límite por IP y sin datos clínicos).
 */
type Fila = Record<string, unknown>;
const n = (k: string, d: number) => cfgNum(k, d, 5, 120);

/** ?id= (guardada) y/o ?medico= (el elegido en pantalla, para la vista previa). q = null: el portal de la empresa (solo cuenta la retención por cobro). */
export async function pdfCtx(q: Quien | null, id: number, medicoId: number): Promise<PdfCtxEval> {
  void q;
  const e = id > 0 ? await uno<Fila>(`SELECT id::int, medico_firma_id::int AS mf, qr_token, estado, orden_id::int AS orden,
      to_char(coalesce(creado_en, now()) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS creado FROM clinico.evaluaciones WHERE id = :id AND deleted_at IS NULL`, { id }) : undefined;
  if (id > 0 && !e) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
  const mid = medicoId || Number(e?.mf) || 0;
  const m = mid ? await uno<Fila>(`SELECT m.id::int, coalesce(m.nombre, '') AS nombre, coalesce(m.apellido, '') AS apellido, coalesce(m.sexo, 'M') AS sexo,
      coalesce(m.exequatur, '') AS exequatur, coalesce(m.cmd, '') AS cmd, coalesce(m.subespecialidad, '') AS sub, coalesce(es.nombre, '') AS esp,
      m.firma, m.sello, coalesce(m.sello_forma, 'circular') AS forma
    FROM clinico.medicos m LEFT JOIN clinico.especialidades es ON es.id = m.especialidad_id WHERE m.id = :id AND m.deleted_at IS NULL`, { id: mid }) : undefined;
  const [logoP, selloP] = await Promise.all([cfgTexto('clinic_logo_path', ''), cfgTexto('clinic_sello_path', '')]);
  const [logo, selloInst, firma, sello] = await Promise.all([
    (await cfgBool('clinic_logo_mostrar', true)) ? comoDataUri(logoP || 'images/logoadmin.png') : null,
    (await cfgBool('clinic_sello_mostrar', true)) && selloP ? comoDataUri(selloP) : null,
    m ? comoDataUri(s(m.firma) || `uploads/firmas/medico_${mid}.png`) : null,
    m ? comoDataUri(s(m.sello) || `uploads/sellos/sello_${mid}.png`) : null,
  ]);
  const archivos = id > 0 ? (await sel<Fila>(`SELECT coalesce(categoria, 'otro') AS categoria, coalesce(nombre_mostrar, nombre_archivo, 'archivo') AS nombre
    FROM clinico.evaluacion_archivos WHERE evaluacion_id = :id AND deleted_at IS NULL ORDER BY categoria, creado_en`, { id })).map((r) => ({ categoria: s(r.categoria), nombre: s(r.nombre) })) : [];
  const esp = [s(m?.esp), s(m?.sub)].filter(Boolean).join(' · ');
  // fin-13d (D1): con la entrega retenida por el cobro, el PDF sale como vista previa (sin firma, sello ni QR)
  const retenido = !!e && (((await fin13Activo()) && !(await puedeEntregar(Number(e.orden) || null))) || (await sinPermisoEntrega(q)));
  return {
    centro: {
      nombre: await cfgTexto('clinic_name', 'Ecognia'), comercial: await cfgTexto('clinic_nombre_com', ''), slogan: await cfgTexto('clinic_slogan', 'Unidad Médica Diagnóstica'),
      direccion: await cfgTexto('clinic_address', ''), telefono: await cfgTexto('clinic_phone', ''), whatsapp: await cfgTexto('clinic_whatsapp', ''),
      rnc: await cfgTexto('clinic_rnc', ''), email: await cfgTexto('clinic_email', ''), web: await cfgTexto('clinic_website', ''),
      logo, sello: selloInst, sello_mm: await n('clinic_sello_size_mm', 25),
    },
    cfg: {
      confidencial: await cfgBool('eval_pdf_confidencial', true), firma: await cfgBool('eval_pdf_firma', true), sello: await cfgBool('eval_pdf_sello_medico', true),
      sello_pos: (await cfgTexto('eval_pdf_sello_posicion', 'debajo')) === 'lado' ? 'lado' : 'debajo',
      firma_w: await n('firma_medico_width_mm', 45), firma_h: await n('firma_medico_height_mm', 12), sello_mm: await n('sello_medico_size_mm', 22),
      sello_w: await n('sello_medico_ancho_mm', 30), sello_h: await n('sello_medico_alto_mm', 18),
    },
    medico: m ? { id: mid, titulo: m.sexo === 'F' ? 'Dra.' : 'Dr.', nombre: `${s(m.nombre)} ${s(m.apellido)}`.trim(), especialidad: esp, exequatur: s(m.exequatur), cmd: s(m.cmd),
      firma: retenido ? null : firma, sello: retenido ? null : sello, sello_forma: m.forma === 'rectangular' ? 'rectangular' : 'circular' } : null,
    archivos, creado: s(e?.creado) || new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 16).replace('T', ' '),
    qr: e?.estado === 'finalizado' && s(e.qr_token) && !retenido ? s(e.qr_token) : null,
    retenido: retenido ? 'Vista previa: la entrega está retenida hasta que se pague la factura.' : null,
  };
}

/** Bitácora de la descarga del PDF (exportación de un documento clínico: docs/seguridad.md). */
export async function pdfLog(q: Quien, i: Fila, p: Peticion) {
  const id = Number(i.id) || 0, tipo = i.tipo === 'aptitud' ? 'certificado de aptitud' : 'expediente';
  const e = await uno<Fila>(`SELECT codigo FROM clinico.evaluaciones WHERE id = :id`, { id });
  if (e) await log(q, 'pdf_evaluacion', `PDF (${tipo}) de la evaluación ${s(e.codigo)} descargado`, p, id);
  return { ok: true };
}

/* ── validación pública del QR ── */
const ocultar = (x: string) => x.trim().split(/\s+/).map((w) => ([...w].length <= 2 ? w : [...w].slice(0, 2).join('') + '•'.repeat([...w].length - 2))).join(' ');
const parcial = (d: string) => { const t = d.trim(); return !t ? '' : t.length <= 6 ? '•'.repeat(t.length) : `${t.slice(0, 3)}${'•'.repeat(t.length - 6)}${t.slice(-3)}`; };
const dmy = (f: string) => f.split('-').reverse().join('/');

export async function validarEval(token: string, ip: string): Promise<ValidarEval> {
  // 20 intentos cada 10 minutos por IP, compartido entre procesos (seguridad.limites, auditoría H-10)
  if (!(await permitir(`eval:${ip}`, 20, 600))) throw err('Demasiados intentos de validación desde su conexión. Espere unos minutos e inténtelo de nuevo.', 429, 'limite');
  if (!/^[a-f0-9]{32}$/.test(token)) throw err('El código de verificación no es válido.', 400, 'token');
  const r = await uno<Fila>(`SELECT e.codigo, e.estado, e.orden_id::int AS orden, e.aptitud, e.aptitud_det, coalesce(e.aptitud_restricciones, '') AS libre, coalesce(e.lab_puesto, '') AS puesto,
      coalesce(nullif(e.lab_empresa_nombre, ''), emp.nombre_comercial, emp.nombre) AS empresa, to_char(e.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS firmado,
      e.fecha_vencimiento::text AS fv, (e.fecha_vencimiento - current_date)::int AS dr,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.pasaporte, '') AS pp,
      trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS mn, coalesce(m.sexo, 'M') AS ms, coalesce(es.nombre, '') AS mesp, coalesce(m.exequatur, '') AS mexe
    FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id LEFT JOIN ocupacional.empresas emp ON emp.id = e.empresa_id
    LEFT JOIN clinico.medicos m ON m.id = e.medico_firma_id LEFT JOIN clinico.especialidades es ON es.id = m.especialidad_id
    WHERE e.qr_token = :t AND e.deleted_at IS NULL`, { t: token });
  if (!r) throw err('No se encontró ninguna evaluación con este código de verificación.', 404, 'no_encontrado');
  const dr = r.dr == null ? null : Number(r.dr);
  const estado: ValidarEval['estado'] = r.estado === 'anulado' ? 'anulada' : r.estado !== 'finalizado' ? 'sin_firmar' : dr !== null && dr < 0 ? 'vencida' : 'vigente';
  // H16: el QR de la evaluación vigente se retiene como el de PACS y Certificados mientras la entrega lo esté (envíos frenados = nunca salió)
  if (estado === 'vigente') await exigirEntregaPublica(Number(r.orden) || null, false);
  const vale = estado === 'vigente', det = limpiarAptitudDet(r.aptitud_det), apt = APTITUD_EVAL.find(([k]) => k === r.aptitud);
  const c = await centroVal();
  return {
    estado, codigo: s(r.codigo), fecha: r.firmado ? dmy(s(r.firmado)) : '', vence: r.fv ? dmy(s(r.fv)) : null, dias_restantes: vale ? dr : null,
    paciente: { nombre: ocultar(`${s(r.pn)} ${s(r.pa)}`), doc_label: r.pc ? 'Cédula (parcial)' : r.pp ? 'Pasaporte (parcial)' : 'Documento', doc: parcial(s(r.pc) || s(r.pp)) },
    empresa: vale ? s(r.empresa) || null : null, puesto: vale ? s(r.puesto) || null : null,
    medico: { nombre: r.mn ? `${r.ms === 'F' ? 'Dra.' : 'Dr.'} ${s(r.mn)}` : '—', especialidad: s(r.mesp) || '—', exequatur: s(r.mexe) || '—' },
    aptitud: vale && apt ? { valor: apt[0], texto: apt[1], tipo: det.tipo, revision: det.revision ? dmy(det.revision) : null } : null,
    centro: { nombre: c.nombre, logo: c.logo, rnc: c.rnc, telefono: c.telefono, whatsapp: c.whatsapp, direccion: c.direccion },
  };
}
