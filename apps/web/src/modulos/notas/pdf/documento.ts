import qrcode from 'qrcode-generator';
import { CLAVES_VITALES, VITALES, evaluarVital, peorTa, rutaValidar, type DocNota, type PdfNotas } from '@ecovita/shared';
import { C, h } from '../../evaluaciones/pdf/piezas';
import { envolver } from '../../evaluaciones/pdf/hoja';
import { membreteLogo } from '@/lib/logoDoc';

/**
 * El PDF de la nota (mPDF carta): membrete, «NOTA DE EVOLUCIÓN MÉDICA», ficha del paciente y del
 * médico tratante, signos vitales con interpretación y color, SOAP con su formato, evolución y próximo control
 * destacados, adendas (F2), estudios, firma con fecha y hora (F4), sellos, marca de agua BORRADOR/ANULADA y el pie
 * «Página X de Y». Mismos colores y tamaños que el del CRM.
 */
const CSS = `
.ne-memb { width:100%; border-bottom:2px solid #0891b2; margin-bottom:6px; } .ne-memb td { vertical-align:middle; padding-bottom:6px; }
.ne-tit { text-align:center; font-size:12pt; font-weight:bold; letter-spacing:.05em; color:#0f172a; margin:2px 0 1px; }
.ne-tit2 { text-align:center; font-size:8pt; color:#64748b; font-style:italic; margin-bottom:6px; }
.ne-t { margin:9px 0 4px; padding:3px 8px; background:#ecfeff; border-left:1.6mm solid #0891b2; font-size:8pt; font-weight:bold; color:#155e75; letter-spacing:.04em; }
.obs { border:0.5pt solid #e2e8f0; padding:6px 9px; font-size:9.5pt; color:#1f2937; } .obs p { margin:0 0 4px; } .obs ul, .obs ol { margin:0 0 4px 16px; } .obs ol { list-style:decimal; } .obs ul { list-style:disc; }
.obs h3 { font-size:10pt; margin:5px 0 2px; } .obs blockquote { margin:3px 0 3px 8px; padding-left:6px; border-left:2px solid #94a3b8; color:#475569; } .obs table { width:100%; } .obs td { border:0.5pt solid #94a3b8; padding:2px 5px; }
.ne-chip { display:inline-block; margin-top:4px; padding:2px 10px; font-size:7.5pt; font-weight:bold; letter-spacing:.05em; border:0.5pt solid; }
.ne-vit td { width:25%; border:0.5pt solid #e2e8f0; padding:4px 6px; text-align:center; }
.ne-ad { border:0.5pt dashed #94a3b8; padding:4px 8px; margin-bottom:4px; font-size:9pt; } .ne-ad small { color:#64748b; font-size:7pt; }
`;
const COL: Record<string, string> = { ok: '#047857', aviso: '#b45309', alto: '#b91c1c', critico: '#b91c1c', bajo: '#1d4ed8' };
const FONDO: Record<string, string> = { aviso: '#fffbeb', alto: '#fef2f2', critico: '#fef2f2', bajo: '#eff6ff' };
const fdo = (f: string | null) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '');
const vacio = '<em style="color:#94a3b8">&mdash; Sin contenido &mdash;</em>';
const rico = (x: string) => (x.replace(/<[^>]+>/g, '').trim() ? x : vacio);
const titulo = (n: number, t: string) => `<h5 class="ev-t ne-t">${n}&nbsp;&nbsp;${t}</h5>`;

export function documentoNota(d: DocNota, p: PdfNotas) {
  const c = p.centro, n = d.nota, pac = `${d.paciente.nombre} ${d.paciente.apellido}`.trim();
  const est = n.estado === 'finalizado' ? ['#047857', 'FIRMADA'] : n.estado === 'anulado' ? ['#b91c1c', 'ANULADA'] : ['#b45309', 'BORRADOR'];
  const evo = { mejora: ['#047857', '#d1fae5', 'EVOLUCIÓN: MEJORÍA'], empeora: ['#b91c1c', '#fee2e2', 'EVOLUCIÓN: EMPEORA'], estable: ['#b45309', '#fef3c7', 'EVOLUCIÓN: ESTABLE'] }[n.evolucion ?? 'estable'];
  const vit: [string, string, string, { estado: string; texto: string } | null][] = [];
  const v = n.vitales;
  if (v.ta_sistolica != null && v.ta_diastolica != null) vit.push(['Tensión arterial', `${v.ta_sistolica}/${v.ta_diastolica}`, 'mmHg', peorTa(v.ta_sistolica, v.ta_diastolica)]);
  for (const k of CLAVES_VITALES) if (k !== 'ta_sistolica' && k !== 'ta_diastolica' && v[k] != null) vit.push([VITALES[k].label, String(v[k]), VITALES[k].unit, k === 'peso' ? null : evaluarVital(k, v[k])]);
  let k = 0; const num = () => ++k;
  const filasVit = [];
  for (let i = 0; i < vit.length; i += 4) filasVit.push(`<tr>${vit.slice(i, i + 4).map(([l, val, u, e]) => `<td style="background:${e && e.estado !== 'ok' ? FONDO[e.estado] ?? '#fff' : '#fff'}"><span class="lbl">${h(l)}</span><br><strong style="font-size:13pt;color:#0f172a">${h(val)}</strong> <span style="font-size:7pt;color:#64748b">${h(u)}</span><br><span style="font-size:7pt;font-weight:bold;color:${e ? COL[e.estado] ?? '#64748b' : '#64748b'}">${e ? h(e.texto) : '&nbsp;'}</span></td>`).join('')}${'<td></td>'.repeat(Math.max(0, 4 - vit.slice(i, i + 4).length))}</tr>`);
  const lg = membreteLogo(c.logo, 'clinicos');
  const cuerpo = `
${lg.arriba}<table class="ne-memb"><tr>${lg.izq}
<td style="padding-left:10px"><strong style="font-size:11.5pt;color:#0f172a">${h(c.nombre)}${c.comercial ? ` &middot; ${h(c.comercial)}` : ''}</strong><br>${c.slogan ? `<span style="font-size:7.5pt;color:#475569;font-style:italic">${h(c.slogan)}</span><br>` : ''}
<span style="font-size:7pt;color:#475569">${[c.rnc && `RNC: ${h(c.rnc)}`, `Tel: ${h(c.telefono)}`, c.whatsapp && `WhatsApp: ${h(c.whatsapp)}`, c.email && h(c.email), c.web && h(c.web)].filter(Boolean).join(' &middot; ')}</span><br><span style="font-size:7.5pt;color:#475569">${h(c.direccion)}</span></td>
<td style="width:46mm;text-align:right"><span class="lbl">NOTA No.</span><br><strong style="font-size:10pt;color:#0f172a">${h(n.codigo)}</strong><br><span style="font-size:7pt;color:#64748b">Fecha: ${fdo(n.fecha)}${n.hora ? ` &middot; ${h(n.hora)}` : ''}</span><br><strong style="font-size:7.5pt;color:${est[0]}">${est[1]}</strong></td>${lg.der}</tr></table>
<div class="ne-tit">NOTA DE EVOLUCIÓN MÉDICA</div><div class="ne-tit2">${h(c.nombre)} &mdash; Documento Oficial &middot; ${n.origen === 'consulta' ? 'Consulta de Historia clínica' : 'Evaluación'} origen ${h(n.origen_codigo)}</div>
${n.estado === 'anulado' ? `<div style="background:#fee2e2;border:0.5pt solid #fca5a5;padding:4px 9px;font-size:8.5pt;color:#991b1b;margin-bottom:6px"><strong>Nota anulada.</strong> Motivo: ${h(n.motivo_anulacion || 'no especificado')}</div>` : ''}
${fichaPaciente(d)}
${titulo(num(), 'SUBJETIVO &mdash; MOTIVO Y EVOLUCIÓN REFERIDA')}<div class="obs">${rico(n.subjetivo)}</div>
${vit.length ? `${titulo(num(), 'SIGNOS VITALES')}<table class="ne-vit" style="width:100%;page-break-inside:avoid">${filasVit.join('')}</table><div style="font-size:6.5pt;color:#94a3b8;margin-top:2px">Interpretación según rangos de referencia para adultos; el criterio clínico del médico prevalece.</div>` : ''}
${titulo(num(), 'OBJETIVO &mdash; HALLAZGOS DEL EXAMEN')}<div class="obs">${rico(n.objetivo)}</div>
${titulo(num(), 'ANÁLISIS / IMPRESIÓN CLÍNICA')}<div class="obs">${rico(n.analisis)}</div>
${n.evolucion ? `<span class="ne-chip" style="background:${evo[1]};color:${evo[0]};border-color:${evo[0]}">${evo[2]}</span>` : ''}
${titulo(num(), 'PLAN / INDICACIONES')}<div class="obs">${rico(n.plan)}</div>
${n.proximo_control ? `<span class="ne-chip" style="background:#ecfeff;color:#155e75;border-color:#67e8f9;font-size:8.5pt">Próximo control: ${fdo(n.proximo_control)}</span>` : ''}
${n.adendas.length ? `${titulo(num(), `ADENDAS (${n.adendas.length})`)}${n.adendas.map((a) => `<div class="ne-ad"><small>${fdo(a.fecha)} ${h(a.fecha.slice(11))} &middot; ${h(a.autor)} &middot; Motivo: ${h(a.motivo)}</small><br>${h(a.texto).replace(/\n/g, '<br>')}</div>`).join('')}` : ''}
${d.estudios.length ? `${titulo(num(), `ESTUDIOS Y DOCUMENTOS (${d.estudios.length})`)}<table class="ev-tb"><tr class="ev-th"><td class="ev-c" style="width:24%">Categoría</td><td class="ev-c">Archivo</td></tr>${d.estudios.map((x) => `<tr><td class="ev-c">${h(x.categoria.replace(/_/g, ' '))}</td><td class="ev-c">${h(x.nombre)}</td></tr>`).join('')}</table>` : ''}
${bloqueMedico(d, p)}`;
  const pie: [string, string] = [`${h(c.nombre)}${c.rnc ? ` &middot; RNC ${h(c.rnc)}` : ''}${c.telefono ? ` &middot; ${h(c.telefono)}` : ''}`, `${h(n.codigo)} &middot; ${h(pac)}`];
  return envolver(`Nota de evolución — ${pac}`, cuerpo, pie, n.estado === 'anulado' ? 'ANULADO' : n.estado === 'borrador' ? 'BORRADOR' : '', CSS);
}

/** Una línea «Etiqueta: valor» subrayada (la de la ficha de Evaluación médica). */
const linea = (pares: [string, string, number][]) => `<table class="ev-lin"><tr>${pares.map(([l, val, w], i) =>
  `${i ? '<td style="width:3mm"></td>' : ''}<td class="ev-lin__l">${l}</td><td class="ev-lin__v" style="width:${w}%">${val ? h(val) : '&mdash;'}</td>`).join('')}</tr></table>`;

/** Ficha «Datos del paciente», igual a la de Evaluación médica (fichaPaciente): fondo, líneas subrayadas y la raya. */
function fichaPaciente(d: DocNota) {
  const p = d.paciente, n = d.nota, dir = p.direccion.trim();
  const origen = `${n.origen === 'consulta' ? 'Consulta de Historia clínica' : 'Evaluación'} ${n.origen_codigo}`;
  return `<div class="ev-ficha"><table class="ev-tb" style="margin-bottom:2.4mm"><tr>
<td style="font-size:7.5pt;font-weight:bold;letter-spacing:1px;color:${C};text-transform:uppercase">Datos del paciente</td>
<td style="text-align:right;font-size:7.5pt;color:#334155"><span style="color:#64748b">Origen:</span> <strong style="color:#0f172a">${h(origen)}</strong></td></tr></table>
${linea([['Paciente:', `${p.nombre} ${p.apellido}`.trim(), 58], ['Edad:', p.edad, 14], ['Sexo:', p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '', 16]])}
${linea([['C&eacute;dula / Pasaporte:', p.documento, 22], ['Fecha de nacimiento:', fdo(p.nacimiento), 18], ['Tel&eacute;fono:', p.telefono, 20]])}
${dir ? linea([['Direcci&oacute;n:', dir, 86]]) : ''}</div><div class="ev-raya">&nbsp;</div>`;
}

/** fcu-6: QR de validación (/validar/NE-…), el mismo motor que recetas, certificados y evaluaciones; solo en la nota firmada. */
function qrNota(token: string) {
  const q = qrcode(0, 'M'); q.addData(`${location.origin}${rutaValidar('nota', token)}`); q.make();
  return `${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace('<svg ', '<svg style="width:22mm;height:22mm;display:inline-block" ')}<div style="font-size:6.5pt;color:#64748b">Escanee para validar</div>`;
}

/** La firma del médico tratante, igual al bloque del médico evaluador de Evaluación médica (sello debajo o al lado). */
function bloqueMedico(d: DocNota, p: PdfNotas) {
  const m = d.medico, c = p.cfg, centro = p.centro, n = d.nota;
  const verFirma = c.firma && !!m?.firma, verSello = c.sello && !!m?.sello, lado = c.sello_pos === 'lado';
  const tam = m?.sello_forma === 'rectangular' ? `width:${c.sello_w}mm;height:${c.sello_h}mm` : `width:${c.sello_mm}mm;height:${c.sello_mm}mm`;
  const sello = verSello ? `<img src="${m!.sello}" style="${tam};object-fit:contain" alt="">` : '';
  return `<table class="ev-tb ev-firma" style="border-top:1.5px solid ${C};page-break-inside:avoid"><tr>
<td style="width:${lado ? 50 : 68}%;vertical-align:bottom;text-align:left;padding:4px"><span class="lbl">M&eacute;dico tratante</span><br>
${verFirma ? `<img src="${m!.firma}" style="width:${c.firma_w}mm;height:${c.firma_h}mm;object-fit:contain" alt=""><br>` : `<div style="height:${c.firma_h}mm">&nbsp;</div>`}
<div class="ev-linea" style="width:70%"></div>
<strong style="font-size:10pt;color:#0f172a">${m ? h(`${m.titulo} ${m.nombre}`) : h(n.redacto || '—')}</strong><br>
${m?.especialidad ? `<span style="font-size:8pt;color:#334155">${h(m.especialidad)}</span><br>` : ''}
<span style="font-size:8pt;color:#334155">${m?.exequatur ? `Exequ&aacute;tur No.: ${h(m.exequatur)}` : ''}${m?.exequatur && m.cmd ? ' &nbsp;|&nbsp; ' : ''}${m?.cmd ? `CMD: ${h(m.cmd)}` : ''}</span><br>
<span style="font-size:8pt;color:#334155">Fecha de la nota: ${fdo(n.fecha)}${n.hora ? ` ${h(n.hora)}` : ''}${n.firmado_en ? ` &middot; Firmada el ${fdo(n.firmado_en)} a las ${h(n.firmado_en.slice(11))}` : ''}</span>${sello && !lado ? `<br><span style="display:inline-block;margin-top:2mm">${sello}</span>` : ''}</td>
${lado ? `<td style="width:22%;vertical-align:bottom;text-align:center;padding:4px">${sello}</td>` : ''}
<td style="width:${lado ? 28 : 32}%;vertical-align:bottom;text-align:center;padding:4px">${centro.sello ? `<img src="${centro.sello}" style="width:${centro.sello_mm}mm;height:${centro.sello_mm}mm;object-fit:contain" alt="">` : ''}</td>
${d.qr ? `<td style="width:28mm;vertical-align:bottom;text-align:center;padding:4px">${qrNota(d.qr)}</td>` : ''}</tr></table>`;
}
