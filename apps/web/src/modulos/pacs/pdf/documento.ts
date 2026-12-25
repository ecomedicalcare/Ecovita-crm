import { LADO_PACS, rutaValidar } from '@ecovita/shared';
import qrcode from 'qrcode-generator';
import type { Bloque, OpcionesDibujo, PdfCtxPacs, PlantillaDoc } from '@ecovita/shared';
import { envolver, envolverDz } from '../../evaluaciones/pdf/hoja';
import { disenoImagenes, piePieza, zonasDiseno } from '../../evaluaciones/pdf/diseno';
import { h, nl } from '../../evaluaciones/pdf/piezas';
import { htmlPdf, tieneTexto } from './htmlPdf';
import { CSS_MAPA, piezaMapa } from './mapa';
import { CSS_ADENDA, piezasAdendas } from './adenda';
import { membreteLogo } from '@/lib/logoDoc';

/**
 * El informe médico en PDF (pacs_pdf_html del CRM): membrete (logo · clínica · N.° y estado) → «INFORME» → aviso de
 * borrador → datos del paciente (3 líneas, colores de la orden de laboratorio) → indicación clínica → secciones numeradas
 * → firma del radiólogo, sello médico y/o institucional y QR de verificación. Carta, márgenes del mPDF, pie con
 * «Página X de Y» y marca de agua BORRADOR / EN CORRECCIÓN / VISTA PREVIA. También la hoja de imágenes (collage).
 */
export interface DocPacs { ctx: PdfCtxPacs; previa: boolean; imagen?: { url: string; ancho: number; alto: number } }
const C = '#0e7490', LAB = '#0284c7';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = (f: string) => new Date(`${f.replace(' ', 'T').slice(0, 16)}:00`);
const dmy = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
const larga = (d: Date) => `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
const hora = (d: Date) => { const x = d.getHours() % 12 || 12; return `${String(x).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`; };
/** Títulos «TAC DE CRÁNEO» → «Tac De Cráneo» (pacs_titulo_estudio). */
const tituloEst = (t: string) => (t && t === t.toLocaleUpperCase('es') ? t.toLocaleLowerCase('es').replace(/(^|\s)\p{L}/gu, (m) => m.toLocaleUpperCase('es')) : t);
export const urlVerificar = (t: string) => `${location.origin}${rutaValidar('pacs', t)}`;
function qrSvg(texto: string) { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); }

const CSS = `body { font-size:9.5pt; line-height:1.5; }
.ev-t { background:#ecfeff; border-left-color:${C}; color:#164e63; margin:10px 0 5px; }
.px-memb { width:100%; border-bottom:2px solid ${C}; margin-bottom:6px; }
.txt { font-size:9.5pt; color:#1f2937; line-height:1.55; } .txt p { margin:0; } .txt ul, .txt ol { margin:2px 0 5px 0; padding-left:7mm; } .txt li { margin:0 0 2px; }
.txt table { margin:4px 0 6px; } .txt th { background:#f1f5f9; font-weight:bold; text-align:left; } .txt blockquote { margin:3px 0; padding:2px 8px; border-left:1mm solid #cbd5e1; color:#475569; }
.txt sup, .txt sub { font-size:66%; } .conclu { font-size:10pt; font-weight:bold; color:#0f172a; } .vacio { color:#94a3b8; font-style:italic; }
.px-firma { width:100%; margin-top:15mm; break-inside:avoid; }
.px-est { text-align:center; font-size:10.5pt; font-weight:bold; color:${C}; margin:0 0 3mm; line-height:1.3; } .px-firma td { padding:4px; vertical-align:bottom; }
.ev-ficha { margin-top:2mm; } .ev-raya { background:linear-gradient(90deg,${LAB} 0%,#60a5fa 100%); margin:2.5mm 0; }
${CSS_MAPA}
${CSS_ADENDA}`;

function membrete(d: DocPacs, est: [string, string] | null) {
  const c = d.ctx.centro, e = d.ctx.estudio, linea = [c.rnc && `RNC: ${h(c.rnc)}`, c.telefono && `Tel: ${h(c.telefono)}`, c.whatsapp && `WhatsApp: ${h(c.whatsapp)}`, c.email && h(c.email), c.web && h(c.web)].filter(Boolean).join(' &middot; ');
  const lg = membreteLogo(c.logo, 'clinicos');
  return `${lg.arriba}<table class="px-memb"><tr>${lg.izq}
<td style="vertical-align:middle;padding:0 0 6px 10px"><strong style="font-size:11.5pt;color:#0f172a">${h(c.nombre)}${c.comercial ? ` &middot; ${h(c.comercial)}` : ''}</strong><br>
${c.slogan ? `<span style="font-size:7pt;color:#1e293b">${h(c.slogan)}</span><br>` : ''}<span style="font-size:7pt;color:#1e293b">${linea}</span><br><span style="font-size:7.5pt;color:#1e293b">${h(c.direccion)}</span></td>
<td style="width:50mm;vertical-align:middle;text-align:right;padding:0 0 6px 6px"><span style="font-size:6.5pt;color:#334155">ESTUDIO No.</span><br><strong style="font-size:10pt;color:#0f172a">${h(e.numero)}</strong><br>
<span style="font-size:7pt;color:#334155">Fecha: ${dmy(fecha(e.fecha))}</span>${est ? `<br><strong style="font-size:7.5pt;color:${est[1]}">${h(est[0])}</strong>` : ''}</td>${lg.der}</tr></table>`;
}
const lin = (pares: [string, string, number, boolean?][]) => `<table class="ev-lin"><tr>${pares.map(([l, v, w, crudo], i) =>
  `${i ? '<td style="width:3mm"></td>' : ''}<td class="ev-lin__l">${l}</td><td class="ev-lin__v" style="width:${w}%">${crudo ? v : v ? h(v) : '&mdash;'}</td>`).join('')}</tr></table>`;

/** Carlos (23-dic-2026): el estudio solicitado va debajo del título, a todo el ancho, para que un nombre largo no
 *  ensanche ni desplace la rejilla de datos del paciente. */
const tituloDoc = (d: DocPacs, t: string) => { const est = tituloEst(d.ctx.estudio.tipo).trim();
  return `<div class="ev-tit">${t}</div>${est ? `<div class="px-est">${h(est)}</div>` : ''}`; };

/** Región y lado (pacs-m1) en una línea; sin ninguno de los dos, no hay línea. */
const regionLado = (r: string, l: PdfCtxPacs['estudio']['lado']) => (!r && !l ? '' : lin([
  ...(r ? [['Región anatómica:', r, l ? 58 : 80] as [string, string, number]] : []), ...(l ? [['Lado:', LADO_PACS[l].l, 20] as [string, string, number]] : [])]));

function ficha(d: DocPacs, vig: string, vencido: boolean) {
  const p = d.ctx.paciente, e = d.ctx.estudio, sx = p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '—';
  const prio = e.urgente ? '<span style="color:#b91c1c">URGENTE</span>' : h((e.prioridad || 'normal').replace(/^./, (x) => x.toUpperCase()));
  return `<div class="ev-ficha"><table style="width:100%;margin-bottom:2.4mm"><tr><td style="font-size:7.5pt;font-weight:bold;letter-spacing:1px;color:${LAB};text-transform:uppercase">Datos del paciente</td>
<td style="text-align:right;font-size:7.5pt">${vig ? `<strong style="color:${vencido ? '#b91c1c' : '#047857'}">${h(vig)}</strong>` : ''}</td></tr></table>
${lin([['Paciente:', `${p.nombre} ${p.apellido}`.trim(), 58], ['Edad:', p.edad != null ? `${p.edad} años` : '', 14], ['Sexo:', sx, 16]])}
${lin([[`${h(p.doc_lbl)}:`, p.doc, 22], ['Seguro:', p.seguro, 34], ['Fecha:', larga(fecha(e.fecha)), 26]])}
${lin([['Modalidad:', e.modalidad, 14], ['Prioridad:', prio, 14, true], ['Solicitante:', e.solicitante, 44]])}
${regionLado(e.region.trim(), e.lado)}
</div><div class="ev-raya">&nbsp;</div>`;
}

/** Firma del radiólogo, sellos y QR por separado (doc-4a: el diseño los pone donde quiera). */
function firmaPartes(d: DocPacs, firmado: Date | null) {
  const { cfg, medico: m, centro } = d.ctx, fin = d.ctx.informe?.estado === 'final', ver = fin || d.previa;
  const mm = cfg.sello_tipo === 'ambos' ? Math.min(cfg.sello_mm, 32) : cfg.sello_mm;
  const sellos = [['medico', 'ambos'].includes(cfg.sello_tipo) && m?.sello, ['clinico', 'ambos'].includes(cfg.sello_tipo) && centro.sello].filter(Boolean) as string[];
  const firmaImg = ver && cfg.firma && m?.firma ? `<img src="${m.firma}" alt="" style="width:${cfg.firma_w}mm;height:${cfg.firma_h}mm;object-fit:contain;object-position:left bottom"><br>` : `<div style="height:${cfg.firma_h}mm"></div>`;
  const qr = d.ctx.qr && !d.previa ? `<div style="width:24mm;height:24mm;margin:0 auto">${qrSvg(urlVerificar(d.ctx.qr))}</div><span style="font-size:6.5pt;color:#64748b">Escanee para verificar este informe</span>`
    : d.previa ? `<div style="width:24mm;height:24mm;margin:0 auto;border:0.5pt dashed #94a3b8;display:flex;align-items:center;justify-content:center;font-size:6.5pt;color:#94a3b8;text-align:center">QR de<br>verificación</div><span style="font-size:6.5pt;color:#64748b">Escanee para verificar este informe</span>`
    : '<div style="border:0.5pt dashed #cbd5e1;padding:6mm 2mm;font-size:7pt;color:#94a3b8">El código QR aparece al firmar el informe</div>';
  const firma = `${firmaImg}<div style="width:82%;border-bottom:1.2pt solid #1e293b;height:1px"></div>
<strong style="font-size:10pt;color:#0f172a">${m ? `${h(m.titulo)} ${h(m.nombre)}` : 'Radiólogo firmante'}</strong>${m?.especialidad ? `<br><span style="font-size:8pt">${h(m.especialidad)}</span>` : ''}
<br><span style="font-size:8pt">${[m?.exequatur && `Exequátur: ${h(m.exequatur)}`, m?.cmd && `CMD: ${h(m.cmd)}`].filter(Boolean).join(' &nbsp;|&nbsp; ')}</span>
${d.previa ? '<br><span style="font-size:7.5pt;color:#b45309">Sin firmar &middot; vista previa</span>' : firmado ? `<br><span style="font-size:7.5pt;color:#047857">Firmado el ${dmy(firmado)} ${hora(firmado)}</span>` : ''}`;
  return { firma, sellos: ver ? sellos.map((x) => `<img src="${x}" alt="" style="width:${mm}mm">`).join('&nbsp;&nbsp;') : '', qr };
}
const firma = (f: ReturnType<typeof firmaPartes>) => `<table class="px-firma"><tr><td colspan="3" style="height:3mm;padding:0"></td></tr><tr>
<td style="width:40%;text-align:left">${f.firma}</td>
<td style="width:36%;text-align:center">${f.sellos}</td>
<td style="width:24%;text-align:center">${f.qr}</td></tr></table>`;

/** Las piezas del informe (las de siempre); las secciones van en partes para que `paginar` las reparta. */
export function piezasPacs(d: DocPacs) {
  const x = d.ctx, inf = x.informe, fin = inf?.estado === 'final';
  const est: [string, string] | null = d.previa ? ['VISTA PREVIA', '#b45309'] : fin ? ['INFORME FINAL', '#047857']
    : inf?.estado === 'corregido' ? [`EN CORRECCIÓN · v${inf.version}`, '#b45309'] : inf ? ['BORRADOR', '#b45309'] : ['SIN INFORME', '#64748b'];
  const firmado = d.previa ? new Date() : fin && inf?.firmado ? fecha(inf.firmado) : null;
  let vig = '', vencido = false;
  if (firmado) { const v = new Date(firmado); v.setMonth(v.getMonth() + x.cfg.vigencia_meses); vencido = !d.previa && v.getTime() < Date.now(); vig = `Vigente hasta el ${dmy(v)}${vencido ? ' (vencido)' : ''}`; }
  let n = 0;
  const mapa = x.mapa ? piezaMapa(x.mapa.datos) : null; // map-2b: el dibujo y la tabla del mapa, después de los hallazgos
  const sec = (t: string, html: string, clase = '') => `<h5 class="ev-t">${++n}&nbsp;&nbsp;${t}</h5><div class="txt${clase}">${tieneTexto(html) ? htmlPdf(html) : '<span class="vacio">&mdash; Sin datos &mdash;</span>'}</div>`;
  const texto = !inf ? ['<div style="text-align:center;padding:14mm 0;color:#64748b;font-style:italic">Este estudio todavía no tiene informe médico.</div>']
    : [sec('TÉCNICA', inf.tecnica), sec('HALLAZGOS', inf.hallazgos), ...(mapa ? [`<h5 class="ev-t">${++n}&nbsp;&nbsp;MAPA VASCULAR</h5>${mapa}`] : []), sec('IMPRESIÓN DIAGNÓSTICA', inf.conclusion, ' conclu'), ...(tieneTexto(inf.recomendaciones) ? [sec('RECOMENDACIONES', inf.recomendaciones)] : [])];
  const f = inf ? firmaPartes(d, firmado) : null, c = x.centro, pac = `${x.paciente.nombre} ${x.paciente.apellido}`.trim();
  return {
    membrete: membrete(d, est), titulo: tituloDoc(d, 'INFORME'),
    estado: inf && !fin && !d.previa ? `<table style="width:100%;margin-bottom:6px"><tr><td style="background:#fffbeb;border:0.5pt solid #fcd34d;padding:4px 9px;font-size:8.5pt;color:#92400e"><strong>${inf.estado === 'corregido' ? 'Informe en corrección' : 'Borrador'}:</strong> este informe todavía no está firmado y no es válido como documento final.</td></tr></table>` : '',
    paciente: ficha(d, vig, vencido),
    indicacion: x.estudio.indicacion.trim() ? `<table style="width:100%;margin-top:5px"><tr><td style="border:0.5pt dashed #94a3b8;padding:4px 8px;font-size:8.5pt;color:#334155"><span class="lbl">Indicación clínica</span><br>${nl(x.estudio.indicacion)}</td></tr></table>` : '',
    texto, f, firma: f ? firma(f) : '',
    pie: [`${h(c.nombre)}${c.rnc ? ` &middot; RNC ${h(c.rnc)}` : ''}${c.telefono ? ` &middot; ${h(c.telefono)}` : ''}`, `${h(x.estudio.numero)} &middot; ${h(pac)} &middot; Confidencial`] as [string, string],
    marca: d.previa ? 'VISTA PREVIA' : inf && !fin ? (inf.estado === 'corregido' ? 'EN CORRECCIÓN' : 'BORRADOR') : '',
  };
}

/** doc-4a: la firma en su columna y el QR en la otra. Carlos (23-dic-2026): sin línea entre la impresión y la firma. */
const CSS_DZ = `.doc-cols:has(.px-firma){margin-top:15mm;padding-top:3mm;break-inside:avoid}
.px-firma--dz td{padding:4px;vertical-align:bottom}.doc-cols .px-firma--dz{border:0;margin:0}.doc-sis--qr{text-align:center;padding:4px}`;

/** Los Datos que puede llevar el diseño del informe. */
export function datosPacs(d: DocPacs): Record<string, string> {
  const p = d.ctx.paciente, m = d.ctx.medico, c = d.ctx.centro, e = d.ctx.estudio;
  return {
    'paciente.nombre': `${p.nombre} ${p.apellido}`.trim(), 'paciente.cedula': p.doc, 'paciente.edad': p.edad != null ? `${p.edad} años` : '',
    'paciente.sexo': ({ M: 'Masculino', F: 'Femenino' } as Record<string, string>)[p.sexo] ?? '', 'medico.nombre': m ? `${m.titulo} ${m.nombre}` : '',
    'medico.especialidad': m?.especialidad ?? '', 'medico.exequatur': m?.exequatur ?? '', 'documento.numero': e.numero, 'documento.tipo': tituloEst(e.tipo) || 'Informe médico',
    'documento.fecha': larga(fecha(e.fecha)), 'clinica.nombre': c.nombre, 'clinica.rnc': c.rnc, 'clinica.direccion': c.direccion, 'clinica.telefono': c.telefono,
  };
}
export function opcionesPacs(d: DocPacs, vacio: OpcionesDibujo['vacio'] = 'blanco'): OpcionesDibujo {
  const p = piezasPacs(d), f = p.f;
  return { datos: datosPacs(d), vacio, titulo: `Informe médico — ${d.ctx.estudio.numero}`,
    piezas: { membrete: p.membrete, titulo: p.titulo, estado: p.estado, paciente: p.paciente, indicacion: p.indicacion, texto: p.texto,
      // pacs-m2: las adendas van en la zona de firmas, debajo de la firma del informe (como en la hoja de siempre)
      firmas: (f ? `<table class="px-firma px-firma--dz"><tr><td style="width:53%;text-align:left">${f.firma}</td><td style="width:47%;text-align:center">${f.sellos}</td></tr></table>` : '') + piezasAdendas(d.ctx).join(''),
      qr: f ? f.qr : '', pie: piePieza(...p.pie) },
    imagenes: { logo: d.ctx.centro.logo ?? undefined, firma: d.ctx.medico?.firma ?? undefined, sello: d.ctx.medico?.sello ?? undefined } };
}

/** pl-pacs2: la hoja de imágenes con su diseño (membrete, título, ficha y pie son piezas; el collage es la pieza «imagenes»). */
function opcionesImagenes(d: DocPacs, im: NonNullable<DocPacs['imagen']>, vacio: OpcionesDibujo['vacio']): OpcionesDibujo {
  const x = d.ctx, c = x.centro, pac = `${x.paciente.nombre} ${x.paciente.apellido}`.trim();
  return { datos: datosPacs(d), vacio, titulo: `Imágenes — ${x.estudio.numero}`,
    piezas: { membrete: membrete(d, null), titulo: tituloDoc(d, 'IMÁGENES DEL ESTUDIO'), paciente: ficha(d, '', false),
      imagenes: `<div style="text-align:center"><img src="${im.url}" alt="" class="px-col"></div>`, // solo la imagen; el título es su propia pieza
      pie: piePieza(`${h(c.nombre)}${c.rnc ? ` &middot; RNC ${h(c.rnc)}` : ''}${c.telefono ? ` &middot; ${h(c.telefono)}` : ''}`, `${h(x.estudio.numero)} &middot; ${h(pac)} &middot; Confidencial`) },
    imagenes: { logo: c.logo ?? undefined } };
}
/** Alto aproximado (mm) de cada pieza de la hoja de imágenes al tamaño de siempre; la ficha con lado lleva 4 filas. */
const ALTO_PIEZA: Record<string, number> = { membrete: 30, titulo: 15, paciente: 40, imagenes: 2, estado: 10 };
/** Lo que ocupan las piezas y bloques del diseño sobre el collage (mm), con el «Tamaño» de cada pieza: así el collage
 *  usa el resto de la hoja y no se pasa a otra cuando una pieza crece o se agrega un bloque. */
function ocupaImagenes(pl: PlantillaDoc) {
  const m = pl.pagina.margenes, est = pl.estilos ?? {}, r = est.imagenes?.relleno, b = est.imagenes?.borde?.grosor ?? 0;
  const bloque = (x: Bloque): number => x.tipo === 'sistema' ? (ALTO_PIEZA[x.pieza] ?? 8) * ((est[x.pieza]?.tamano ?? 100) / 100)
    + (est[x.pieza]?.relleno ? est[x.pieza]!.relleno!.sup + est[x.pieza]!.relleno!.inf : 0)
    : x.tipo === 'espacio' ? x.alto : x.tipo === 'salto' ? 0 : x.tipo === 'linea' ? 3 : 8;
  const piezas = [...pl.encabezado, ...pl.cuerpo].reduce((s, x) => s + bloque(x), 0);
  const alto = m.sup + Math.max(m.inf, pl.pagina.altoPie) + 6 + pl.pagina.altoEncabezado + piezas + (r ? r.sup + r.inf : 0) + b * 2;
  return { alto, ancho: m.izq + m.der + (r ? r.izq + r.der : 0) + b * 2 };
}

/* Carlos (22-dic-2026): sin diseño encendido, la hoja de imágenes también es solo el collage (el de siempre). */
export function documentoPacs(d: DocPacs, diseno = d.imagen ? d.ctx.diseno_imagenes ?? disenoImagenes() : d.ctx.diseno, vacio: OpcionesDibujo['vacio'] = 'blanco') {
  const x = d.ctx, titulo = `${d.imagen ? 'Imágenes' : 'Informe médico'} — ${x.estudio.numero}`;
  if (diseno && !d.imagen) return envolverDz(titulo, zonasDiseno(diseno, opcionesPacs(d, vacio)), piezasPacs(d).marca, CSS + CSS_DZ);
  if (d.imagen) {
    const dz = diseno ?? disenoImagenes(), o = ocupaImagenes(dz), pl = { ...dz, pagina: { ...dz.pagina, orientacion: horizontal(d.imagen) ? 'horizontal' as const : 'vertical' as const } };
    return envolverDz(titulo, zonasDiseno(pl, opcionesImagenes(d, d.imagen, vacio)), d.previa ? 'VISTA PREVIA' : '', CSS + cssImagenes(d.imagen, o.alto, o.ancho));
  }
  const p = piezasPacs(d);
  return envolver(titulo, [p.membrete, p.titulo, p.estado, p.paciente, p.indicacion, ...p.texto, p.firma, ...piezasAdendas(x)].filter(Boolean).join('\n'), p.pie, p.marca, CSS);
}

/** Hoja de imágenes: horizontal si el collage es apaisado; la imagen ocupa lo que dejan membrete, ficha y pie. */
export const horizontal = (im: { ancho: number; alto: number }) => im.ancho > im.alto;
function cssImagenes(im: { ancho: number; alto: number }, ocupado: number, lados: number) {
  const [W, H] = horizontal(im) ? [279.4, 215.9] : [215.9, 279.4], maxW = W - lados, maxH = Math.max(40, H - ocupado), r = im.ancho / Math.max(1, im.alto);
  let w = maxW, alto = w / r; if (alto > maxH) { alto = maxH; w = alto * r; }
  return `.flujo, .hoja { width:${W}mm; } .hoja { height:${H}mm; } .hoja__c { height:${H - 28}mm; } @page { size:${W}mm ${H}mm; margin:0; }
.px-col { width:${w.toFixed(1)}mm; height:${alto.toFixed(1)}mm; object-fit:contain; border:0.5pt solid #cbd5e1; }`;
}
