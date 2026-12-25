import type { PdfDl } from '@ecovita/shared';
import qrcode from 'qrcode-generator';
import { urlArchivo } from '@/lib/archivos';
import { membreteLogo } from '@/lib/logoDoc';
import { MARGEN, PAPEL, estilo } from './estilo';

/**
 * El documento firmado con el diseño de documentos_legales_pdf.php (ronda 40b): membrete, título, banda revocado/anulado,
 * ficha en dos cajas, cuerpo congelado, declaración expresa, otorgamiento y firmas, verificación con QR, nota legal,
 * pie en cada página y marca de agua. Mismo HTML para la vista imprimible y para el archivo (pdf/bytes.ts).
 */
const h = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const hora = (f: string) => { const x = Number(f.slice(11, 13)); return `${String(x % 12 || 12).padStart(2, '0')}:${f.slice(14, 16)} ${x < 12 ? 'am' : 'pm'}`; };
const img = (ruta: string | null | undefined, est: string) => { const u = ruta ? urlArchivo(ruta) : null; return u ? `<img src="${h(u)}" style="${est}" alt="">` : ''; };
const NADA = '<span style="color:#94a3b8;font-weight:normal">&mdash;</span>';
const lbl = (t: string) => `<span style="font-size:6.3pt;color:#64748b;text-transform:uppercase;letter-spacing:.05em">${t}</span><br>`;
const LINEA = '<div style="width:86%;margin:1px auto 3px;border-top:1.1pt solid #1e293b"></div>';
const CELDA = 'vertical-align:top;text-align:center;padding:6px 6px 8px;border:.5pt solid #e2e8f0;background:#fff';
export const piePagina = (d: PdfDl) => [
  `${d.clinica.nombre}${d.clinica.rnc ? ` · RNC ${d.clinica.rnc}` : ''}${d.clinica.telefono ? ` · ${d.clinica.telefono}` : ''}`, `${d.codigo} · Verif. ${d.huella}`] as const;
export const marcaDeAgua = (d: PdfDl) => (d.estado === 'anulado' ? 'ANULADO' : d.estado === 'revocado' ? 'REVOCADO' : '');

function firma(C: string, rol: string, im: string, nombre: string, datos: string[], tono = '') {
  return `<div style="font-size:6.3pt;font-weight:bold;letter-spacing:.08em;color:${tono || C};text-transform:uppercase;margin-bottom:2px">${rol}</div>
<div style="height:17mm;display:flex;align-items:flex-end;justify-content:center">${im || '&nbsp;'}</div>${LINEA}
<div style="font-size:8.6pt;font-weight:bold;color:#0f172a">${nombre ? h(nombre) : '&nbsp;'}</div>
${datos.filter(Boolean).map((x) => `<div style="font-size:6.9pt;color:#475569;line-height:1.35">${x}</div>`).join('')}`;
}

/** doc-4b: las piezas de la hoja, en su orden de siempre; cada una con su salto de línea, para que unidas den lo mismo. */
export const PIEZAS_DL = ['membrete', 'titulo', 'aviso', 'fichas', 'texto', 'declaracion', 'otorga', 'firmas', 'verificacion', 'legal'] as const;
export type PiezaDl = (typeof PIEZAS_DL)[number];

/** Cuerpo de UNA hoja (sin <html>), con su marca de agua: la hoja de siempre. */
export function hojaDl(d: PdfDl) {
  const { marca, partes } = piezasDl(d);
  return `<div class="hoja">${marca ? `<div class="marca"><span>${marca}</span></div>` : ''}\n${PIEZAS_DL.map((k) => partes[k]).join('')}</div>`;
}

export function piezasDl(d: PdfDl) {
  const C = d.cfg.color || '#0891b2', cl = d.clinica, f = d.fecha, es_rep = d.firmante.tipo === 'representante';
  const est = ({ firmado: ['FIRMADO', '#047857'], pendiente: ['PENDIENTE', '#b45309'], anulado: ['ANULADO', '#b91c1c'], revocado: ['REVOCADO', '#7c3aed'] } as const)[d.estado] ?? ['', '#475569'];
  const fechaLarga = `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}`, hf = hora(f);
  const med = d.medico, medTit = med?.sexo === 'F' ? 'Dra.' : 'Dr.', medLineas = [med?.especialidad ? h(med.especialidad) : '', med?.cmd ? `CMD ${h(med.cmd)}` : ''].filter(Boolean);
  const sexo = d.paciente.sexo === 'M' ? 'Masculino' : d.paciente.sexo === 'F' ? 'Femenino' : '—';
  const fnac = d.paciente.fnac && !d.paciente.fnac.startsWith('0000') ? dmy(d.paciente.fnac) : '';
  const lectura = d.lectura_seg ? `${Math.floor(d.lectura_seg / 60) ? `${Math.floor(d.lectura_seg / 60)} min ` : ''}${d.lectura_seg % 60} s` : '';
  const modalidad = d.modo_firma === 'paciente'
    ? `Le&iacute;do y firmado por ${es_rep ? 'el representante' : 'el paciente'} en pantalla completa${d.cfg.lectura && lectura ? ` &middot; lectura de ${h(lectura)}` : ''}`
    : 'Firmado en el pad con asistencia del personal';
  const tes = d.cfg.testigo !== 'oculto' && d.testigo ? d.testigo : null;
  const trae = /Identificaci(o|ó|&oacute;)n\s+del\s+Paciente/i.test(d.snapshot.replace(/<[^>]+>/g, ' ') + ' ' + d.snapshot);
  const sello = cl.sello, colSello = Math.min(40, Math.max(26, Math.ceil(((sello.mm + 10) / 190) * 100))), lado = sello.mostrar ? Math.floor((100 - colSello) / 2) : 50;
  const selloImg = !sello.mostrar ? '' : sello.ruta ? img(sello.ruta, `width:${sello.mm}mm`) : `<div style="width:${sello.mm}mm;height:${sello.mm}mm;border:1px dashed #cbd5e1;border-radius:50%;margin:auto"></div>`;
  let banda = '';
  if (d.estado === 'revocado' && d.revocado) banda = `<div style="background:#f5f3ff;border:.5pt solid #c4b5fd;padding:5px 9px;font-size:8.5pt;color:#5b21b6;margin-bottom:7px"><b>Consentimiento revocado</b> el ${dmy(d.revocado.fecha)}. ${d.revocado.motivo ? `Motivo: ${h(d.revocado.motivo)}. ` : ''}El documento se conserva como constancia, pero ya no autoriza el procedimiento.</div>`;
  else if (d.estado === 'anulado') banda = `<div style="background:#fef2f2;border:.5pt solid #fca5a5;padding:5px 9px;font-size:8.5pt;color:#991b1b;margin-bottom:7px"><b>Documento anulado.</b> No tiene validez.${d.anulado_motivo ? ` Motivo: ${h(d.anulado_motivo)}.` : ''}</div>`;
  let qr = '';
  if (d.cfg.qr) { const q = qrcode(0, 'M'); q.addData(d.verificar_url); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }).replace('<svg ', '<svg style="width:21mm;height:21mm;display:block;margin:auto" '); }
  const contacto = [cl.rnc && `RNC: ${h(cl.rnc)}`, cl.telefono && `Tel: ${h(cl.telefono)}`, cl.whatsapp && `WhatsApp: ${h(cl.whatsapp)}`, cl.email && h(cl.email), cl.web && h(cl.web)].filter(Boolean).join(' &middot; ');
  const firmaPac = d.firma_pac ? `<img src="${d.firma_pac}" style="max-height:15mm;max-width:58mm" alt="">` : '';
  const otorga = es_rep && d.firmante.nombre
    ? firma(C, `Representante legal${d.firmante.parentesco ? ` &middot; ${h(d.firmante.parentesco)}` : ''}`, firmaPac, d.firmante.nombre,
      [d.firmante.cedula ? `C&eacute;dula ${h(d.firmante.cedula)}` : '', `En representaci&oacute;n de <b>${h(d.paciente.nombre)}</b>`, `${dmy(f)} &middot; ${hf}`])
    : firma(C, 'El paciente', firmaPac, d.firmado_como || d.paciente.nombre, [d.paciente.cedula ? `C&eacute;dula ${h(d.paciente.cedula)}` : '', `${dmy(f)} &middot; ${hf}`]);
  const ma = marcaDeAgua(d);
  const lg = membreteLogo(cl.logo ? urlArchivo(cl.logo) : null, 'legales');
  const partes: Record<PiezaDl, string> = {
    membrete: `${lg.arriba}<table style="width:100%;border-bottom:2px solid ${C};margin-bottom:6px"><tr>${lg.izq}
<td style="vertical-align:middle;padding:0 0 6px 10px"><strong style="font-size:11.5pt;color:#0f172a">${h(cl.nombre)}${cl.comercial ? ` &middot; ${h(cl.comercial)}` : ''}</strong><br>
${cl.eslogan ? `<span style="font-size:7.5pt;color:#475569;font-style:italic">${h(cl.eslogan)}</span><br>` : ''}<span style="font-size:7pt;color:#475569">${contacto}</span><br>
<span style="font-size:7.5pt;color:#475569">${h(cl.direccion)}</span></td>
<td style="width:48mm;vertical-align:middle;text-align:right;padding:0 0 6px 6px"><span style="font-size:6.5pt;color:#64748b">DOCUMENTO No.</span><br>
<strong style="font-size:10.5pt;color:#0f172a;letter-spacing:.03em">${h(d.codigo)}</strong><br><span style="font-size:7pt;color:#64748b">Firmado: ${dmy(f)} &middot; ${hf}</span><br>
<strong style="font-size:7.5pt;color:${est[1]};letter-spacing:.06em">${est[0]}</strong></td>${lg.der}</tr></table>
`,
    titulo: `<div style="text-align:center;font-size:12.5pt;font-weight:bold;letter-spacing:.05em;color:#0f172a;margin:4px 0 1px">${h(d.tipo_doc.toLocaleUpperCase('es'))}</div>
${d.descripcion.trim() ? `<div style="text-align:center;font-size:9pt;font-weight:bold;color:${C};margin:0 0 1px">${h(d.descripcion)}</div>` : ''}
<div style="text-align:center;font-size:8pt;color:#64748b;font-style:italic;margin-bottom:7px">${h(cl.nombre)} &mdash; Documento oficial${d.procedimiento ? ` &middot; ${h(d.procedimiento)}` : ''}</div>
`,
    aviso: `${banda}
`,
    fichas: `<table style="width:100%;margin-bottom:4px"><tr>
${trae ? '' : `<td style="width:52%;vertical-align:top;padding-right:3mm"><table class="ficha" style="width:100%;border:.5pt solid #cbd5e1">
<tr><td colspan="2" style="background:${C};color:#fff;font-size:7.5pt;font-weight:bold;letter-spacing:.06em;padding:3px 8px">DATOS DEL PACIENTE</td></tr>
<tr><td colspan="2">${lbl('Nombre completo')}<strong style="font-size:10.5pt;color:#0f172a">${h(d.paciente.nombre || '—')}</strong></td></tr>
<tr><td style="width:50%">${lbl('C&eacute;dula / Pasaporte')}<strong>${d.paciente.cedula ? h(d.paciente.cedula) : NADA}</strong></td>
<td>${lbl('Edad &middot; sexo')}<strong>${d.paciente.edad == null ? '—' : `${d.paciente.edad} a&ntilde;os`} &middot; ${sexo}</strong></td></tr>
<tr><td colspan="2">${lbl('Fecha de nacimiento')}<strong>${fnac || NADA}</strong></td></tr></table></td>`}
<td style="vertical-align:top"><table class="ficha" style="width:100%;border:.5pt solid #cbd5e1">
<tr><td colspan="2" style="background:#0f172a;color:#fff;font-size:7.5pt;font-weight:bold;letter-spacing:.06em;padding:3px 8px">DATOS DEL DOCUMENTO</td></tr>
<tr><td colspan="2">${lbl('Procedimiento o estudio')}<strong style="font-size:9.5pt">${d.procedimiento ? h(d.procedimiento) : '<span style="font-weight:normal;color:#94a3b8">No aplica</span>'}</strong></td></tr>
<tr><td colspan="2">${lbl('M&eacute;dico que realiza')}<strong>${med?.nombre ? h(`${medTit} ${med.nombre}`) : '<span style="font-weight:normal;color:#94a3b8">No asignado</span>'}</strong>${medLineas.length ? `<br><span style="font-size:7.5pt;color:#475569">${medLineas.join(' &middot; ')}</span>` : ''}</td></tr>
<tr><td style="width:50%">${lbl('Fecha y hora de firma')}<strong>${dmy(f)} &middot; ${hf}</strong></td>
<td>${lbl('Firm&oacute;')}<strong>${es_rep ? 'Representante legal' : 'El paciente'}</strong>${tes ? '<span style="font-size:7.5pt;color:#475569"> + testigo</span>' : ''}</td></tr>
<tr><td colspan="2">${lbl('Modalidad')}<span style="font-size:8.2pt;color:#0f172a">${modalidad}</span></td></tr></table></td></tr></table>
`,
    texto: `<div class="doc-pdf-body">${d.snapshot}</div>
`,
    declaracion: `${d.puntos_ok.length ? `<div class="sec">DECLARACI&Oacute;N EXPRESA</div><div style="font-size:8.3pt;color:#334155;margin-bottom:3px">${es_rep ? 'El representante legal' : 'El paciente'} confirm&oacute; uno por uno, antes de firmar, que:</div>
<table style="width:100%;border:.5pt solid #a7f3d0;background:#f0fdf4">${d.puntos_ok.map((p, i) => `<tr><td style="width:7mm;padding:3px 0 3px 7px;vertical-align:top;color:#047857;font-weight:bold;font-size:9pt">&#10003;</td>
<td style="padding:3px 8px 3px 2px;font-size:8.4pt;color:#064e3b;${i ? 'border-top:.5pt solid #d1fae5' : ''}">${h(p)}</td></tr>`).join('')}</table>` : ''}
`,
    otorga: `<div class="sec">OTORGAMIENTO Y FIRMAS</div>
<div style="font-size:8.4pt;color:#334155;text-align:justify;margin-bottom:5px">En fe de lo anterior, y habiendo le&iacute;do y comprendido el contenido de este documento, firman en la fecha <b>${fechaLarga}</b>, a las <b>${hf}</b>.</div>
<table class="junto" style="width:100%"><tr><td colspan="${tes ? 2 : 1}" style="font-size:6.8pt;font-weight:bold;color:#64748b;letter-spacing:.08em;padding:0 0 3px">QUIEN OTORGA EL CONSENTIMIENTO</td></tr>
<tr><td style="${CELDA};width:${tes ? 50 : 100}%">${tes ? otorga : `<div style="width:56%;margin:auto">${otorga}</div>`}</td>
${tes ? `<td style="${CELDA};width:50%;border-left:0">${firma(C, 'Testigo', tes.firma ? `<img src="${tes.firma}" style="max-height:15mm;max-width:58mm" alt="">` : '', tes.nombre, [tes.cedula ? `C&eacute;dula ${h(tes.cedula)}` : '', 'Presenci&oacute; la lectura y la firma'], '#475569')}</td>` : ''}</tr></table>
`,
    firmas: `<table class="junto" style="width:100%;margin-top:6px"><tr><td colspan="${sello.mostrar ? 3 : 2}" style="font-size:6.8pt;font-weight:bold;color:#64748b;letter-spacing:.08em;padding:0 0 3px">POR LA INSTITUCI&Oacute;N</td></tr>
<tr><td style="${CELDA};width:${lado}%">${firma(C, 'M&eacute;dico que realiza el procedimiento', img(med?.firma, 'max-height:15mm;max-width:56mm'), med?.nombre ? `${medTit} ${med.nombre}` : '', med?.nombre ? medLineas : ['<span style="color:#94a3b8">No asignado</span>'])}</td>
<td style="${CELDA};width:${lado}%;border-left:0">${firma(C, h(cl.director.cargo || 'Director médico'), img(cl.director.firma, 'max-height:15mm;max-width:56mm'), cl.director.nombre, [cl.director.cmd ? `CMD ${h(cl.director.cmd)}` : '', h(cl.nombre)])}</td>
${sello.mostrar ? `<td style="width:${colSello}%;text-align:center;vertical-align:middle;padding:4px 2px;border:.5pt solid #e2e8f0;border-left:0"><div style="font-size:6.3pt;font-weight:bold;letter-spacing:.08em;color:#64748b;margin-bottom:2px">SELLO</div>${selloImg}</td>` : ''}</tr></table>
`,
    verificacion: `<table class="junto" style="width:100%;margin-top:9px;border:.5pt solid #cbd5e1;background:#f8fafc"><tr>
${qr ? `<td style="width:25mm;text-align:center;vertical-align:middle;padding:5px 4px">${qr}</td>` : ''}
<td style="vertical-align:middle;padding:6px 9px;font-size:7.2pt;color:#475569"><strong style="color:#0f172a;font-size:8pt">Firma electr&oacute;nica registrada</strong><br>
${dmy(f)} &middot; ${hf}${d.cfg.ip && d.ip ? ` &middot; IP ${h(d.ip)}` : ''} &middot; ${modalidad}<br>
${qr ? 'Escanee el c&oacute;digo QR para comprobar que este documento es aut&eacute;ntico y no fue modificado.' : `Verifique este documento en ${h(d.verificar_url.split('?')[0])} con su c&oacute;digo.`}
${d.cfg.huella && d.hash ? `<br><span style="font-size:5.8pt;color:#94a3b8;font-family:'Courier New',monospace;word-break:break-all">SHA-256 ${h(d.hash)}</span>` : ''}</td>
<td style="width:44mm;text-align:center;vertical-align:middle;padding:6px 8px;border-left:.5pt solid #e2e8f0"><span style="font-size:6.2pt;color:#64748b;letter-spacing:.06em">C&Oacute;DIGO DE VERIFICACI&Oacute;N</span><br>
<strong style="font-size:11pt;color:${C};letter-spacing:.12em">${h(d.huella)}</strong><br><span style="font-size:7pt;color:#0f172a">${h(d.codigo)}</span></td></tr></table>
`,
    legal: `${d.cfg.pie.trim() ? `<div style="margin-top:7px;border-top:.5pt solid #cbd5e1;padding-top:4px;font-size:6.8pt;color:#64748b;text-align:justify"><strong>${h(cl.nombre)}</strong> &mdash; ${h(d.cfg.pie.trim()).replace(/\n/g, '<br>')}</div>` : ''}
`,
  };
  return { marca: ma, partes };
}

const css = (s: string) => `"${s.replace(/["\\]/g, '\\$&')}"`;
/** Página completa (vista imprimible). Con `archivo` se omiten la barra y las reglas de impresión. */
export function documentoDl(d: PdfDl, archivo = false) {
  const [ancho, alto] = PAPEL[d.cfg.papel] ?? PAPEL.Letter, [izq, centro] = piePagina(d);
  const pie = `font:6.5pt Arial,sans-serif;color:#94a3b8;border-top:.4pt solid #cbd5e1;padding-top:2px;vertical-align:top`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${h(d.tipo_doc)} — ${h(d.paciente.nombre)}</title>
<style>${estilo(d.cfg.color || '#0891b2')}
.hoja{width:${ancho}mm;min-height:${alto}mm}
@page{size:${ancho}mm ${alto}mm;margin:${MARGEN.arriba}mm ${MARGEN.lado}mm ${MARGEN.abajo}mm;
@bottom-left{content:${css(izq)};${pie};text-align:left}@bottom-center{content:${css(centro)};${pie};text-align:center}
@bottom-right{content:"Página " counter(page) " de " counter(pages);${pie};text-align:right}}</style></head><body>
${archivo ? '' : '<div class="bar"><button type="button" data-accion="imprimir">Imprimir / Guardar PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>'}
${hojaDl(d)}</body></html>`;
}
