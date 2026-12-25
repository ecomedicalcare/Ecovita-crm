import qrcode from 'qrcode-generator';
import { APTITUD_EVAL, MOTIVOS_EVAL, textoRestriccion, rutaValidar } from '@ecovita/shared';
import { dmy, h, txt } from './piezas';
import { envolver, pieCentro } from './hoja';
import { membrete } from './seccionesA';
import { bloqueMedico } from './seccionesC';
import { empresaNombre, nombrePac, type DocEval } from './tipos';

/**
 * Certificado de aptitud laboral (evaluacion-3, pedido en la ampliación): una hoja para la empresa SIN datos clínicos —
 * paciente, empresa y puesto, tipo de evaluación, el resultado con su tipo (temporal o permanente) y fecha de revisión,
 * restricciones y recomendaciones, vigencia, firma y sello del médico, y el QR de verificación pública. Español o inglés.
 */
export type IdiomaApt = 'es' | 'en';
const T = {
  es: { tit: 'CERTIFICADO DE APTITUD LABORAL', pac: 'Trabajador', doc: 'Cédula / Pasaporte', edad: 'Edad', anios: 'años', emp: 'Empresa', puesto: 'Puesto', depto: 'Departamento',
    tipo: 'Tipo de evaluación', res: 'Resultado de la evaluación', temp: 'Restricción temporal', perm: 'Restricción permanente', rev: 'Revisión', restr: 'Restricciones',
    recom: 'Recomendaciones', obs: 'Observaciones', emision: 'Fecha de emisión', vence: 'Válido hasta', verif: 'Verifique la autenticidad de este certificado escaneando el código QR.',
    sinQr: 'El código de verificación se genera al firmar la evaluación.', nota: 'Este certificado no contiene información clínica. El expediente médico completo es confidencial y solo se entrega con la autorización del trabajador.',
    apt: { apto: 'APTO para el puesto evaluado', apto_restricciones: 'APTO con restricciones o recomendaciones', pendiente: 'PENDIENTE de evaluación complementaria', no_apto: 'NO APTO para el puesto evaluado' } as Record<string, string> },
  en: { tit: 'CERTIFICATE OF FITNESS FOR WORK', pac: 'Worker', doc: 'ID / Passport', edad: 'Age', anios: 'years', emp: 'Company', puesto: 'Position', depto: 'Department',
    tipo: 'Type of assessment', res: 'Assessment result', temp: 'Temporary restriction', perm: 'Permanent restriction', rev: 'Review', restr: 'Restrictions',
    recom: 'Recommendations', obs: 'Remarks', emision: 'Issue date', vence: 'Valid until', verif: 'Verify the authenticity of this certificate by scanning the QR code.',
    sinQr: 'The verification code is created when the assessment is signed.', nota: 'This certificate contains no clinical information. The full medical record is confidential and is only released with the worker’s authorization.',
    apt: { apto: 'FIT for the assessed position', apto_restricciones: 'FIT with restrictions or recommendations', pendiente: 'PENDING further assessment', no_apto: 'UNFIT for the assessed position' } as Record<string, string> },
};
const COLOR: Record<string, [string, string]> = { ok: ['#047857', '#ecfdf5'], warn: ['#b45309', '#fffbeb'], info: ['#1d4ed8', '#eff6ff'], danger: ['#b91c1c', '#fef2f2'] };
export const urlValidarEval = (t: string) => `${location.origin}${rutaValidar('evaluacion', t)}`;

function qrSvg(texto: string) {
  const q = qrcode(0, 'M');
  q.addData(texto); q.make();
  return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
}

export function documentoAptitud(d: DocEval, idioma: IdiomaApt = 'es') {
  const t = T[idioma], v = d.v, apt = txt(v, 'aptitud'), op = APTITUD_EVAL.find(([k]) => k === apt);
  // «Apto» no lleva restricciones: lo marcado antes de cambiar de decisión salía en la vista previa
  const a = apt && apt !== 'apto' ? d.ex.aptitud_det : { tipo: '', revision: '', restricciones: [], recomendaciones: [] };
  const [col, fondo] = COLOR[op?.[2] ?? 'info']!, p = d.f.paciente;
  const tipos = MOTIVOS_EVAL.find(([k]) => k === 'laboral')?.[3].filter(([o]) => d.motivo.op.includes(o)).map(([, l]) => l) ?? [];
  const fila = (l: string, x: string) => `<tr><td class="ev-c ev-l" style="width:30%">${l}</td><td class="ev-c"><strong>${x ? h(x) : '&mdash;'}</strong></td></tr>`;
  const vence = d.f.fecha_vencimiento ? dmy(d.f.fecha_vencimiento) : d.dias ? `${d.dias} ${idioma === 'en' ? 'days from signing' : 'días desde la firma'}` : '';
  const qr = d.ctx.qr ? `<td style="width:34mm;text-align:center;vertical-align:middle;padding:4px"><div style="width:28mm;height:28mm;margin:0 auto">${qrSvg(urlValidarEval(d.ctx.qr))}</div></td>` : '';
  const lista = (titulo: string, l: string[]) => (l.length ? `<div class="ev-sub">${titulo}</div><ul class="ev-ul">${l.map((x) => `<li>${h(x)}</li>`).join('')}</ul>` : '');
  const cuerpo = `${membrete(d, false)}
<div class="ap-tit">${t.tit}</div>
<table class="ev-tb ap-datos">${fila(t.pac, nombrePac(d))}${fila(t.doc, p.cedula || p.pasaporte)}${fila(t.edad, p.edad ? `${p.edad} ${t.anios}` : '')}
${fila(t.emp, empresaNombre(d))}${fila(t.puesto, txt(v, 'lab_puesto'))}${txt(v, 'lab_departamento') ? fila(t.depto, txt(v, 'lab_departamento')) : ''}${fila(t.tipo, tipos.join(' · '))}</table>
<div class="ap-res" style="border-color:${col};background:${fondo}"><span class="lbl">${t.res}</span><strong style="color:${col}">${op ? h(t.apt[apt] ?? op[1]) : '&mdash;'}</strong>
${a.tipo ? `<span class="ap-tipo">${a.tipo === 'temporal' ? t.temp : t.perm}${a.tipo === 'temporal' && a.revision ? ` · ${t.rev}: ${dmy(a.revision)}` : ''}</span>` : ''}</div>
${lista(t.restr, a.restricciones.map(textoRestriccion))}${lista(t.recom, a.recomendaciones)}
${txt(v, 'aptitud_restricciones') ? `<div class="ev-nota"><span style="color:#64748b">${t.obs}:</span> ${h(txt(v, 'aptitud_restricciones'))}</div>` : ''}
<table class="ev-tb ap-vig"><tr><td style="padding:6px 0"><span class="lbl">${t.emision}</span><br><strong>${dmy(d.ctx.creado)}</strong></td>
<td style="padding:6px 0"><span class="lbl">${t.vence}</span><br><strong>${vence || '&mdash;'}</strong></td>
<td style="padding:6px 0"><span class="lbl">No.</span><br><strong>${h(d.f.codigo || '—')}</strong></td></tr></table>
${bloqueMedico(d)}
<table class="ev-tb ap-qr"><tr>${qr}<td style="font-size:7.5pt;color:#475569;vertical-align:middle;padding:4px 8px">${d.ctx.qr ? t.verif : t.sinQr}<br><span style="color:#94a3b8;font-size:7pt">${h(t.nota)}</span></td></tr></table>`;
  const css = `.ap-tit{text-align:center;font-size:14pt;font-weight:bold;letter-spacing:.08em;color:#1e3a8a;margin:6px 0 8px}
.ap-datos{margin-bottom:8px}.ap-res{border:1.5pt solid;border-radius:3mm;padding:4mm 5mm;margin:6px 0 4px;text-align:center}
.ap-res strong{display:block;font-size:15pt;margin:2px 0}.ap-tipo{display:inline-block;font-size:8.5pt;color:#334155;font-weight:bold}
.ap-vig{margin-top:8px;border-top:0.5pt solid #e2e8f0}.ap-qr{margin-top:8px;border:0.5pt solid #e2e8f0;border-radius:2mm}.ap-qr svg{width:100%;height:100%}`;
  const marca = d.previa ? 'VISTA PREVIA' : d.f.estado === 'anulado' ? 'ANULADA' : d.f.estado !== 'finalizado' ? 'BORRADOR' : '';
  return envolver(`${idioma === 'en' ? 'Certificate of fitness' : 'Certificado de aptitud'} — ${nombrePac(d)}`, cuerpo, [pieCentro(d), `${h(d.f.codigo || 'NUEVA')} &middot; ${h(nombrePac(d))}`], marca, css);
}
