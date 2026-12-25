import type { PdfCert } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { logoEnGrupo, partesMembrete } from '@/lib/logoDoc';
import { cedulaRD, diasRestantes, dmy, dmyHm, etq, h, sinEmoji, textoCertificado } from './textos';

/**
 * Las piezas del certificado (membrete, estado, título, texto, aviso legal, datos del paciente, signos vitales). Las usa
 * el certificado de siempre (hoja.ts) y, desde doc-2, el diseño por bloques: así se ven igual en los dos.
 */
const imc = (kg: number, cm: number) => (kg > 0 && cm > 0 ? Math.round((kg / (cm / 100) ** 2) * 10) / 10 : 0);
function clasIMC(v: number, edad: number) {
  if (v <= 0) return '';
  if (edad > 0 && edad < 18) return v < 16 ? 'bajo_severo' : v < 18.5 ? 'bajo' : v < 25 ? 'normal' : v < 30 ? 'sobrepeso' : 'obesidad';
  return v < 18.5 ? 'bajo' : v < 25 ? 'normal' : v < 30 ? 'sobrepeso' : v < 35 ? 'obesidad_1' : v < 40 ? 'obesidad_2' : 'obesidad_3';
}
const colorIMC = (k: string) => (k === 'normal' ? '#166534' : k.startsWith('bajo') ? '#92400e' : k === 'sobrepeso' ? '#b45309' : k.startsWith('obesidad') ? '#991b1b' : '#374151');
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Aviso de anulado o de vista previa (retenido): siempre arriba, ningún diseño lo quita. */
export function alerta(c: PdfCert) {
  const i = c.idioma;
  return `${c.retenido ? `<div class="alert-anulado">&#9888; ${h(c.retenido)}</div>` : ''}${c.estado === 'anulado' ? `<div class="alert-anulado">&#9888; ${h(etq('cert_anulado', i))}${c.fecha_anulacion ? ` &mdash; ${dmyHm(c.fecha_anulacion)}` : ''}${c.motivo_anulacion ? ` | ${h(etq('motivo', i))} ${h(c.motivo_anulacion)}` : ''}</div>` : ''}`;
}

function logo(c: PdfCert) {
  const src = c.centro.logo_mostrar && logoEnGrupo('clinicos') ? c.centro.logo && urlArchivo(c.centro.logo) : null;
  // El certificado conserva su propio ancho del logo (por centro); de Identidad toma el interruptor y la posición.
  return partesMembrete(src ? `<img src="${h(src)}" style="width:${c.centro.logo_mm}mm; max-height:62px; object-fit:contain;" alt="Logo">` : '', 'padding:7px 8px');
}
const datosCentro = (c: PdfCert) => `<td style="vertical-align:middle; text-align:left;"><div class="centro-nombre">${h(c.centro.nombre)}</div><div class="centro-sub">${h(etq('unidad_medica_diag', c.idioma))}</div>
<div class="centro-sub">RNC: ${h(c.centro.rnc)}</div><div class="centro-sub">Tel: ${h(c.centro.telefono)} &nbsp;|&nbsp; WhatsApp: ${h(c.centro.whatsapp)} &nbsp;|&nbsp; ${h(c.centro.direccion)}</div></td>`;

/** Fecha de emisión, estado, vigencia y número (con el convenio si lo hay). */
export function estado(c: PdfCert) {
  const i = c.idioma, emp = c.empresa?.logo ? urlArchivo(c.empresa.logo) : null, dr = diasRestantes(c.fecha_vencimiento);
  return `${emp ? `<img src="${h(emp)}" style="max-height:30px;max-width:70px;object-fit:contain;"><br><span style="font-size:7px;color:#64748b;">${h(etq('en_convenio_con', i))} ${h(c.empresa!.nombre_comercial || c.empresa!.nombre)}</span><br><br>` : ''}
${h(etq('fecha_emision', i))}<br><strong style="color:#1e293b;">${dmyHm(c.fecha_emision)}</strong><br><br>${h(etq('estado', i))}<br>
<strong style="color:${c.estado === 'activo' ? '#047857' : c.estado === 'borrador' ? '#b45309' : '#b91c1c'};">${h(etq(c.estado === 'activo' || c.estado === 'borrador' ? c.estado : 'anulado', i))}</strong>
${dr !== null ? `<br><br>${h(etq('vigencia', i))}<br><strong style="color:${dr > 0 ? '#047857' : '#b91c1c'};">${dr > 0 ? `${dr} ${h(etq('dias', i))}` : h(etq('vencido', i))}</strong><br><span style="font-size:7.5px; color:#64748b;">${h(etq('vence', i))} ${dmy(c.fecha_vencimiento)}</span>`
    : `<br><br>${h(etq('documento_oficial', i))}<br><span style="font-size:7.5px; color:#64748b;">${h(etq('uso_medico_exclusivo', i))}</span>`}
<br><br><span class="cert-num-badge">${h(c.numero || etq('borrador', i))}</span>`;
}
const COL_ESTADO = 'vertical-align:top; text-align:right; font-size:8.5px; color:#64748b;';
export const estadoSuelto = (c: PdfCert) => `<div style="${COL_ESTADO} line-height:1.7;">${estado(c)}</div>`;

/** El membrete de siempre: logo, datos del centro y la columna de estado. */
export function membrete(c: PdfCert, conEstado = true) {
  const lg = logo(c);
  return `${lg.arriba}<table class="membrete-table" cellspacing="0" cellpadding="0"><tr>${lg.izq}
${datosCentro(c)}${conEstado ? `<td style="width:140px; ${COL_ESTADO} padding-left:6px;">${estado(c)}</td>` : ''}${lg.der}</tr></table>`;
}

const TITULO: Partial<Record<PdfCert['tipo'], string>> = { licencia: 'licencia_medica', asistencia: 'constancia_asistencia' };
export const titulo = (c: PdfCert) => `<div class="cert-title"><h1>${h(etq(TITULO[c.tipo] ?? 'certificado_medico', c.idioma))}</h1></div>`;

/** El texto con borde azul, línea por línea: así un texto largo puede seguir en otra hoja. */
export function textoPartes(c: PdfCert) {
  const lineas = textoCertificado(c).html.split(/<br\s*\/?>\n?/), n = lineas.length;
  return lineas.map((l, k) => {
    const st = n === 1 ? '' : k === 0 ? ' style="margin-bottom:0;padding-bottom:0"' : k === n - 1 ? ' style="padding-top:0"' : ' style="margin-bottom:0;padding-top:0;padding-bottom:0"';
    return `<div class="cert-text-block"${st}>${l.trim() || '&nbsp;'}</div>`;
  });
}

export const legal = (c: PdfCert) => (c.cfg.legal && c.idioma === 'es'
  ? `<div style="margin:6px 0 2px;padding:5px 9px;border-left:2px solid #94a3b8;font-size:9px;line-height:1.45;color:#475569;font-style:italic;">${h(c.cfg.legal).replace(/\n/g, '<br />')}</div>` : '');

/** Tabla de datos del paciente (si el texto no la quitó con [NO_PAC_TABLE]). */
export function paciente(c: PdfCert) {
  const i = c.idioma, p = c.paciente, { tablaPac, docValor } = textoCertificado(c), nombre = `${p.nombre} ${p.apellido}`.trim();
  if (!tablaPac) return '';
  const fila = (lbl: string, val: string, alt: boolean, strong = false) => `<tr${alt ? ' class="alt"' : ''}><td class="lbl">${h(lbl)}</td><td>${strong ? `<strong>${val}</strong>` : val}</td></tr>`;
  return `<table class="tbl-pac" cellspacing="0" cellpadding="0"><thead><tr><th colspan="2">${h(sinEmoji(etq('datos_paciente', i)))}</th></tr></thead><tbody>
${fila(etq('nombre_completo', i), h(nombre), false, true)}${docValor ? fila(etq(p.cedula ? 'cedula_identidad' : 'pasaporte', i), h(p.cedula ? cedulaRD(p.cedula) : docValor), true) : ''}
${p.fecha_nacimiento ? fila(etq('fecha_nacimiento', i), dmy(p.fecha_nacimiento), !p.cedula) : ''}${fila(etq('sexo', i), h(etq(p.sexo === 'F' ? 'femenino' : 'masculino', i)), true)}
${c.reposo_dias ? fila(etq('dias_reposo', i), `${c.reposo_dias} ${h(etq('dias', i))}`, false) : ''}${c.fecha_inicio ? fila(etq('periodo', i), `${dmy(c.fecha_inicio)} &mdash; ${dmy(c.fecha_fin)}`, true) : ''}
</tbody></table>`;
}

/** Signos vitales, antropometría e IMC: solo lo que el médico incluyó. */
export function signos(c: PdfCert) {
  const i = c.idioma, sv: [string, string][] = [];
  if (c.sv.incluir) {
    if (c.sv.ta_s) sv.push([etq('ta_abrev', i), `${c.sv.ta_s}/${c.sv.ta_d ?? ''} mmHg`]);
    if (c.sv.fc) sv.push([etq('fc_abrev', i), `${c.sv.fc} ${etq('lpm', i)}`]);
    if (c.sv.resp) sv.push([etq('resp_abrev', i), `${c.sv.resp} ${etq('rpm', i)}`]);
  }
  const kg = Number(c.sv.peso) || 0, cm = Number(c.sv.talla) || 0, v = imc(kg, cm), cls = clasIMC(v, c.paciente.edad ?? 0), tm = cm / 100;
  const peso = c.sv.peso_unidad === 'lbs' && kg > 0 ? r1(kg * 2.20462) : kg;
  const sp = (l: string, val: string, color = '#1e293b', mr = 16) => `<span style="margin-right:${mr}px;white-space:nowrap;"><span style="color:#64748b;font-weight:normal;">${h(l)}</span><span style="color:${color};font-weight:700;margin-left:3px;">${val}</span></span>`;
  return `${sv.length ? `<table class="tbl-sv" cellspacing="0" cellpadding="0"><thead><tr><th>${h(sinEmoji(etq('signos_vitales', i)))}</th></tr></thead><tbody><tr><td style="padding:6px 10px;">
${sv.map(([l, val]) => `<span style="margin-right:18px; white-space:nowrap; font-size:11px;"><span style="color:#64748b; font-weight:normal;">${h(l)}:</span><span style="color:#1e293b; font-weight:700; margin-left:3px;">${h(val)}</span></span>`).join('')}</td></tr></tbody></table>` : ''}
${kg > 0 || cm > 0 ? `<table class="tbl-sv" cellspacing="0" cellpadding="0" style="margin-top:5px;"><thead><tr><th>${h(sinEmoji(etq('antropometria', i)))}</th></tr></thead><tbody><tr><td style="padding:5px 10px;font-size:11px;">
${kg ? sp(etq('peso', i), `${peso} ${c.sv.peso_unidad}`) : ''}${cm ? sp(etq('talla', i), `${cm} cm`) : ''}${v > 0 ? `${sp(etq('imc', i), `${v} kg/m&sup2;`)}<span style="white-space:nowrap;"><span style="color:#64748b;font-weight:normal;">${h(etq('clasif', i))}</span><span style="color:${colorIMC(cls)};font-weight:700;margin-left:3px;">${h(etq(`imc_${cls}`, i))}</span></span>` : ''}
${tm > 0 ? `<div style="font-size:8px;color:#475569;margin-top:3px;">${h(etq('p_max', i))} <strong>${r1(tm * tm * 25)} kg</strong> &nbsp;&middot;&nbsp; ${h(etq('p_min', i))} <strong>${r1(tm * tm * 18.5)} kg</strong></div>` : ''}</td></tr></tbody></table>` : ''}`.trim();
}
