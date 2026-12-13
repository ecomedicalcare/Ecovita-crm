import qrcode from 'qrcode-generator';
import type { PdfCert } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { logoEnGrupo, partesMembrete } from '@/lib/logoDoc';
import { CSS_MPDF } from './estilo';
import { registrarTextos } from './otros';
import { cedulaRD, diasRestantes, dmy, dmyHm, especialidad, etq, h, sinEmoji, textoCertificado } from './textos';

/**
 * El certificado = el MISMO documento que arma certificados-pdf.php con mPDF: membrete de 3 columnas, título, texto con
 * borde azul, tabla de datos del paciente, signos vitales, antropometría e IMC y el pie (firma, sello del médico, sello del
 * centro, QR si está activo, co-firma y banda con el centro). Carta (215.9 × 279.4 mm, márgenes de 15 mm); el pie se empuja
 * al fondo de la primera página como hace el CRM. «Guardar como PDF» da el mismo documento.
 */
export const urlValidarCert = (t: string) => `${location.origin}/validar/certificado?token=${t}`;
const imc = (kg: number, cm: number) => (kg > 0 && cm > 0 ? Math.round((kg / (cm / 100) ** 2) * 10) / 10 : 0);
function clasIMC(v: number, edad: number) {
  if (v <= 0) return '';
  if (edad > 0 && edad < 18) return v < 16 ? 'bajo_severo' : v < 18.5 ? 'bajo' : v < 25 ? 'normal' : v < 30 ? 'sobrepeso' : 'obesidad';
  return v < 18.5 ? 'bajo' : v < 25 ? 'normal' : v < 30 ? 'sobrepeso' : v < 35 ? 'obesidad_1' : v < 40 ? 'obesidad_2' : 'obesidad_3';
}
const colorIMC = (k: string) => (k === 'normal' ? '#166534' : k.startsWith('bajo') ? '#92400e' : k === 'sobrepeso' ? '#b45309' : k.startsWith('obesidad') ? '#991b1b' : '#374151');
const r1 = (n: number) => Math.round(n * 10) / 10;
const F = 'font-family:Arial,Helvetica,sans-serif; font-size:11px; color:#1e3a8a;';

function cuerpoHtml(c: PdfCert) {
  const i = c.idioma, p = c.paciente, { html, tablaPac, docValor } = textoCertificado(c);
  const logo = c.centro.logo_mostrar && logoEnGrupo('clinicos') ? urlArchivo(c.centro.logo || 'images/logoadmin.png') : null;
  // El certificado conserva su propio ancho del logo (por centro); de Identidad toma el interruptor y la posición.
  const lg = partesMembrete(logo ? `<img src="${h(logo)}" style="width:${c.centro.logo_mm}mm; max-height:62px; object-fit:contain;" alt="Logo">` : '', 'padding:0 8px');
  const emp = c.empresa?.logo ? urlArchivo(c.empresa.logo) : null;
  const dr = diasRestantes(c.fecha_vencimiento), nombre = `${p.nombre} ${p.apellido}`.trim();
  const fila = (lbl: string, val: string, alt: boolean, strong = false) => `<tr${alt ? ' class="alt"' : ''}><td class="lbl">${h(lbl)}</td><td>${strong ? `<strong>${val}</strong>` : val}</td></tr>`;
  const sv: [string, string][] = [];
  if (c.sv.incluir) {
    if (c.sv.ta_s) sv.push([etq('ta_abrev', i), `${c.sv.ta_s}/${c.sv.ta_d ?? ''} mmHg`]);
    if (c.sv.fc) sv.push([etq('fc_abrev', i), `${c.sv.fc} ${etq('lpm', i)}`]);
    if (c.sv.resp) sv.push([etq('resp_abrev', i), `${c.sv.resp} ${etq('rpm', i)}`]);
  }
  const kg = Number(c.sv.peso) || 0, cm = Number(c.sv.talla) || 0, v = imc(kg, cm), cls = clasIMC(v, p.edad ?? 0), tm = cm / 100;
  const peso = c.sv.peso_unidad === 'lbs' && kg > 0 ? r1(kg * 2.20462) : kg;
  const sp = (l: string, val: string, color = '#1e293b', mr = 16) => `<span style="margin-right:${mr}px;white-space:nowrap;"><span style="color:#64748b;font-weight:normal;">${h(l)}</span><span style="color:${color};font-weight:700;margin-left:3px;">${val}</span></span>`;
  return `${c.retenido ? `<div class="alert-anulado">&#9888; ${h(c.retenido)}</div>` : ''}${c.estado === 'anulado' ? `<div class="alert-anulado">&#9888; ${h(etq('cert_anulado', i))}${c.fecha_anulacion ? ` &mdash; ${dmyHm(c.fecha_anulacion)}` : ''}${c.motivo_anulacion ? ` | ${h(etq('motivo', i))} ${h(c.motivo_anulacion)}` : ''}</div>` : ''}
${lg.arriba}<table class="membrete-table" cellspacing="0" cellpadding="0"><tr>${lg.izq}
<td style="vertical-align:middle; text-align:left;"><div class="centro-nombre">${h(c.centro.nombre)}</div><div class="centro-sub">${h(etq('unidad_medica_diag', i))}</div>
<div class="centro-sub">RNC: ${h(c.centro.rnc)}</div><div class="centro-sub">Tel: ${h(c.centro.telefono)} &nbsp;|&nbsp; WhatsApp: ${h(c.centro.whatsapp)} &nbsp;|&nbsp; ${h(c.centro.direccion)}</div></td>
<td style="width:140px; vertical-align:top; text-align:right; font-size:8.5px; color:#64748b; padding-left:6px;">
${emp ? `<img src="${h(emp)}" style="max-height:30px;max-width:70px;object-fit:contain;"><br><span style="font-size:7px;color:#64748b;">${h(etq('en_convenio_con', i))} ${h(c.empresa!.nombre_comercial || c.empresa!.nombre)}</span><br><br>` : ''}
${h(etq('fecha_emision', i))}<br><strong style="color:#1e293b;">${dmyHm(c.fecha_emision)}</strong><br><br>${h(etq('estado', i))}<br>
<strong style="color:${c.estado === 'activo' ? '#047857' : c.estado === 'borrador' ? '#b45309' : '#b91c1c'};">${h(etq(c.estado === 'activo' || c.estado === 'borrador' ? c.estado : 'anulado', i))}</strong>
${dr !== null ? `<br><br>${h(etq('vigencia', i))}<br><strong style="color:${dr > 0 ? '#047857' : '#b91c1c'};">${dr > 0 ? `${dr} ${h(etq('dias', i))}` : h(etq('vencido', i))}</strong><br><span style="font-size:7.5px; color:#64748b;">${h(etq('vence', i))} ${dmy(c.fecha_vencimiento)}</span>`
    : `<br><br>${h(etq('documento_oficial', i))}<br><span style="font-size:7.5px; color:#64748b;">${h(etq('uso_medico_exclusivo', i))}</span>`}
<br><br><span class="cert-num-badge">${h(c.numero || etq('borrador', i))}</span></td>${lg.der}</tr></table>
<div class="cert-title"><h1>${h(etq('certificado_medico', i))}</h1></div>
<div class="cert-text-block">${html}</div>
${c.cfg.legal && i === 'es' ? `<div style="margin:6px 0 2px;padding:5px 9px;border-left:2px solid #94a3b8;font-size:9px;line-height:1.45;color:#475569;font-style:italic;">${h(c.cfg.legal).replace(/\n/g, '<br />')}</div>` : ''}
${tablaPac ? `<table class="tbl-pac" cellspacing="0" cellpadding="0"><thead><tr><th colspan="2">${h(sinEmoji(etq('datos_paciente', i)))}</th></tr></thead><tbody>
${fila(etq('nombre_completo', i), h(nombre), false, true)}${docValor ? fila(etq(p.cedula ? 'cedula_identidad' : 'pasaporte', i), h(p.cedula ? cedulaRD(p.cedula) : docValor), true) : ''}
${p.fecha_nacimiento ? fila(etq('fecha_nacimiento', i), dmy(p.fecha_nacimiento), !p.cedula) : ''}${fila(etq('sexo', i), h(etq(p.sexo === 'F' ? 'femenino' : 'masculino', i)), true)}
${c.reposo_dias ? fila(etq('dias_reposo', i), `${c.reposo_dias} ${h(etq('dias', i))}`, false) : ''}${c.fecha_inicio ? fila(etq('periodo', i), `${dmy(c.fecha_inicio)} &mdash; ${dmy(c.fecha_fin)}`, true) : ''}
</tbody></table>` : ''}
${sv.length ? `<table class="tbl-sv" cellspacing="0" cellpadding="0"><thead><tr><th>${h(sinEmoji(etq('signos_vitales', i)))}</th></tr></thead><tbody><tr><td style="padding:6px 10px;">
${sv.map(([l, val]) => `<span style="margin-right:18px; white-space:nowrap; font-size:11px;"><span style="color:#64748b; font-weight:normal;">${h(l)}:</span><span style="color:#1e293b; font-weight:700; margin-left:3px;">${h(val)}</span></span>`).join('')}</td></tr></tbody></table>` : ''}
${kg > 0 || cm > 0 ? `<table class="tbl-sv" cellspacing="0" cellpadding="0" style="margin-top:5px;"><thead><tr><th>${h(sinEmoji(etq('antropometria', i)))}</th></tr></thead><tbody><tr><td style="padding:5px 10px;font-size:11px;">
${kg ? sp(etq('peso', i), `${peso} ${c.sv.peso_unidad}`) : ''}${cm ? sp(etq('talla', i), `${cm} cm`) : ''}${v > 0 ? `${sp(etq('imc', i), `${v} kg/m&sup2;`)}<span style="white-space:nowrap;"><span style="color:#64748b;font-weight:normal;">${h(etq('clasif', i))}</span><span style="color:${colorIMC(cls)};font-weight:700;margin-left:3px;">${h(etq(`imc_${cls}`, i))}</span></span>` : ''}
${tm > 0 ? `<div style="font-size:8px;color:#475569;margin-top:3px;">${h(etq('p_max', i))} <strong>${r1(tm * tm * 25)} kg</strong> &nbsp;&middot;&nbsp; ${h(etq('p_min', i))} <strong>${r1(tm * tm * 18.5)} kg</strong></div>` : ''}</td></tr></tbody></table>` : ''}`;
}

function firmante(t: { nombre: string; apellido: string; sexo: string; especialidad: string; exequatur: string; cmd: string; firma: string | null }, c: PdfCert, extra = '', sub = '') {
  const i = c.idioma, f = t.firma && c.cfg.firma ? urlArchivo(t.firma) : null;
  return `${f ? `<img src="${h(f)}" style="height:${c.cfg.firma_h}mm; width:${c.cfg.firma_w}mm; object-fit:contain; margin-bottom:1px; display:block;" alt="Firma">` : '<div style="height:38px;"></div>'}
<table cellspacing="0" cellpadding="0" style="width:65%; border-collapse:collapse; margin:1px 0 4px 0;"><tr><td style="border-bottom:1.2px solid #1e3a8a; font-size:1px; line-height:1px;">&nbsp;</td></tr></table>
<div style="${F} font-weight:700;">${h(`${t.sexo === 'F' ? 'Dra.' : 'Dr.'} ${t.nombre} ${t.apellido}`.replace(/\s+/g, ' ').trim())}${extra}</div>
${t.especialidad ? `<div style="${F}">${h(etq('especialidad', i))} ${h(especialidad(t.especialidad, i))}</div>` : ''}${sub}
${t.exequatur || t.cmd ? `<div style="${F}">${t.exequatur ? `${h(etq('exequatur', i))} ${h(t.exequatur)}` : ''}${t.exequatur && t.cmd ? ' &nbsp;|&nbsp; ' : ''}${t.cmd ? `${h(etq('cmd', i))} ${h(t.cmd)}` : ''}</div>` : ''}`;
}

function pieHtml(c: PdfCert) {
  const i = c.idioma, m = c.medico, cf = c.cofirmante, nombre = `${c.paciente.nombre} ${c.paciente.apellido}`.trim();
  const rect = m.sello_forma === 'rectangular';
  const estSello = rect ? `width:${c.cfg.sello_w + 6}mm;height:${c.cfg.sello_h + 4}mm;object-fit:contain;` : `width:${c.cfg.sello_mm + 6}mm;height:${c.cfg.sello_mm + 6}mm;object-fit:contain;border-radius:50%;`;
  const sello = m.sello && c.cfg.sello_medico ? urlArchivo(m.sello) : null, selloC = c.centro.sello ? urlArchivo(c.centro.sello) : null;
  let qr = '';
  if (c.cfg.qr) { const q = qrcode(0, 'M'); q.addData(urlValidarCert(c.qr_token)); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }).replace('<svg ', '<svg style="width:90px;height:90px;display:inline-block" '); }
  const ahora = new Date().toLocaleString('en-US', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  const [fd, hr] = ahora.split(', '); const [mm, dd, yy] = fd!.split('/');
  return `<table style="width:100%; border-collapse:collapse; border-top:1px solid #cbd5e1; padding-top:8px;" cellspacing="0" cellpadding="0"><tr>
<td style="width:46%; vertical-align:bottom; padding-right:8px; padding-bottom:10px; text-align:left;">${firmante(m, c, '', m.subespecialidad ? `<div style="${F}">${h(etq('subespecialidad', i))} ${h(especialidad(m.subespecialidad, i))}</div>` : '')}</td>
<td style="width:14%; vertical-align:bottom; text-align:left; padding:4px 14px 10px 4px;">${sello ? `<img src="${h(sello)}" style="${estSello}" alt="Sello médico">` : ''}</td>
<td style="width:14%; vertical-align:bottom; text-align:center; padding:4px 4px 10px;">${selloC ? `<img src="${h(selloC)}" style="width:${c.centro.sello_mm + 6}mm;height:${c.centro.sello_mm + 6}mm;object-fit:contain;border-radius:50%;opacity:.9;" alt="Sello institucional">` : ''}</td>
<td style="width:26%; vertical-align:bottom; text-align:center; padding-top:4px; padding-bottom:10px;">${qr ? `${qr}<br><span style="font-family:Arial,Helvetica,sans-serif; font-size:9px; color:#64748b;">${h(etq('escanee_verificar', i))}</span>${c.codigo_corto ? `<br><span style="font-family:Arial,Helvetica,sans-serif; font-size:8px; color:#94a3b8; letter-spacing:1px;">${h(etq('codigo', i))} ${h(c.codigo_corto)}</span>` : ''}` : ''}</td></tr>
${cf ? `<tr><td colspan="4" style="padding-top:4px;border-top:1px dashed #cbd5e1;"><table style="width:100%; border-collapse:collapse;" cellspacing="0" cellpadding="0"><tr>
<td style="width:46%; vertical-align:bottom; padding-right:8px; padding-bottom:6px; text-align:left;">${firmante({ ...cf, firma: cf.firma }, { ...c, cfg: { ...c.cfg, firma: true } }, ` <span style="font-weight:400;font-size:9px;color:#64748b">${h(etq('co_firmante', i))}</span>`)}</td>
<td style="width:14%; vertical-align:bottom; text-align:left; padding:4px 14px 6px 4px;">${cf.sello ? `<img src="${h(urlArchivo(cf.sello)!)}" style="${estSello}" alt="Sello co-firmante">` : ''}</td><td colspan="2"></td></tr></table></td></tr>` : ''}
<tr><td colspan="4" style="border-top:1.5px solid #0284c7; background:#f1f5fb; padding:6px 8px 4px 8px; font-family:Arial,Helvetica,sans-serif; font-size:10px; color:#334155; line-height:1.5;">
<table style="width:100%; border-collapse:collapse;" cellspacing="0" cellpadding="0"><tr><td style="text-align:left;">
${c.cfg.pie && i === 'es' ? h(c.cfg.pie) : `<b style="color:#1e3a8a;">${h(c.centro.nombre)}</b> &mdash; ${h(c.centro.direccion)}`}<br>${h(etq('documento_generado', i))} ${dd}/${mm}/${yy} ${hr} &mdash; ${h(etq('confidencial', i))}</td>
<td style="text-align:right;">${h(etq('certificado', i))} ${h(c.numero)}<br>${h(etq('paciente', i))} ${h(nombre)}</td></tr></table></td></tr></table>`;
}

/** Documento completo (uno o varios certificados, una hoja carta cada uno). */
export function documentoCert(docs: PdfCert[], conBarra = true) {
  const d0 = docs[0]!;
  for (const c of docs) registrarTextos(c.idioma, c.trad);
  const hojas = docs.map((c) => `<div class="hoja"><div class="cuerpo">${cuerpoHtml(c)}</div><div class="pie" style="page-break-inside:avoid;margin-top:10px;">${pieHtml(c)}</div></div>`).join('')
    .replace(/<img /g, '<img onerror="this.style.visibility=\'hidden\'" '); // una firma o sello que no carga no deja el ícono roto
  const titulo = docs.length === 1 ? `${etq('titulo_doc', d0.idioma)} ${d0.numero}` : `${docs.length} certificados`;
  return `<!DOCTYPE html><html lang="${d0.idioma}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${h(titulo)}</title>
<style>${CSS_MPDF}
html{background:#e5eaf2} body{background:transparent}
.bar{position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:10px;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);border-bottom:1px solid #dbe3ee}
.bar button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font:600 13px/1 system-ui,sans-serif;cursor:pointer}
.bar .pri{background:#0284c7;border-color:#0284c7;color:#fff}
.hoja{position:relative;width:215.9mm;min-height:279.4mm;margin:18px auto;padding:15mm;background:#fff;box-shadow:0 20px 50px -20px rgba(15,23,42,.45);border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
.hoja .cuerpo{position:relative;flex:1} .hoja .pie{position:relative}
@media print{@page{size:215.9mm 279.4mm;margin:0} html{background:#fff} .bar{display:none} .hoja{margin:0;box-shadow:none;border-radius:0;page-break-after:always} *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
${conBarra ? '<div class="bar"><button type="button" class="pri" data-accion="imprimir">Imprimir</button><button type="button" data-accion="imprimir">Guardar como PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>' : ''}
${hojas}</body></html>`;
}
