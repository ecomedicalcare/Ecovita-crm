import type { OpcionesDibujo } from '@ecovita/shared';
import { piePieza, zonasDiseno, type Zonas } from './diseno';
import { h } from './piezas';
import { fichaPaciente, membrete, motivoYAntecedentes } from './seccionesA';
import { clinica, estudiosYConclusion } from './seccionesB';
import { firmas } from './seccionesC';
import { estadoDe, nombrePac, type DocEval } from './tipos';

/**
 * El documento de la evaluación: carta (215.9 × 279.4 mm) con los márgenes del mPDF del CRM
 * (11 arriba, 13 a los lados, 17 abajo con el pie), marca de agua BORRADOR / ANULADA / VISTA PREVIA y el pie con el centro,
 * el código, el paciente, «Confidencial» y «Página X de Y». `paginar` reparte el `.flujo` en hojas al abrirse.
 */
export const CARTA: [number, number] = [215.9, 279.4];
export const CSS_EVAL = `
* { box-sizing:border-box; margin:0; padding:0; }
html,body { background:#e5e7eb; }
body { font-family:Arial,Helvetica,sans-serif; font-size:9pt; color:#1e293b; line-height:1.45; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.bar { position:sticky; top:0; z-index:5; display:flex; gap:8px; justify-content:center; padding:10px; background:#0f172a; }
.bar button { font:600 13px system-ui,sans-serif; padding:8px 16px; border-radius:8px; border:0; cursor:pointer; background:#2563eb; color:#fff; }
.bar button[data-accion="cerrar"] { background:#334155; }
.flujo, .hoja { width:215.9mm; }
.flujo { margin:0 auto; background:#fff; padding:11mm 13mm; }
.hoja { position:relative; height:279.4mm; margin:14px auto; background:#fff; box-shadow:0 10px 30px -12px rgba(15,23,42,.35); padding:11mm 13mm 0; overflow:hidden; }
.hoja__c { height:251.4mm; overflow:hidden; position:relative; z-index:1; }
.hoja__pie { position:absolute; left:13mm; right:13mm; bottom:6mm; display:flex; gap:8px; border-top:0.4pt solid #cbd5e1; padding-top:2px; font-size:6.5pt; color:#94a3b8; z-index:1; }
.hoja__pie > span:nth-child(1) { width:38%; } .hoja__pie > span:nth-child(2) { width:36%; text-align:center; } .hoja__pie > span:nth-child(3) { width:26%; text-align:right; }
.hoja[data-marca]::before { content:attr(data-marca); position:absolute; left:50%; top:50%; transform:translate(-50%,-50%) rotate(-45deg); font:bold 92pt Arial,sans-serif; color:#0f172a; opacity:.06; white-space:nowrap; z-index:0; }
table { border-collapse:collapse; } .ev-tb { width:100%; border-collapse:collapse; font-size:8.5pt; }
.ev-c { padding:3px 6px; border-bottom:0.5pt solid #e2e8f0; vertical-align:top; } .ev-l { color:#475569; }
.ev-th td { background:#f1f5f9; color:#334155; font-weight:bold; border-bottom:0; }
.ev-box { border:0.5pt solid #e2e8f0; padding:4px 6px; text-align:center; }
.lbl { font-size:6.5pt; color:#64748b; text-transform:uppercase; letter-spacing:.04em; }
.ev-t { margin:9px 0 4px; padding:3px 8px; background:#eff6ff; border-left:1.6mm solid #2563eb; font-size:8pt; font-weight:bold; color:#1e3a8a; letter-spacing:.04em; }
.ev-sub { font-size:7.5pt; font-weight:bold; color:#1e3a8a; margin:6px 0 2px; }
.ev-tag { font-size:7pt; font-weight:bold; padding:1px 5px; display:inline-block; line-height:1.3; }
.ev-mk { display:inline-block; width:3.4mm; height:3.4mm; border:0.7pt solid; font-size:6pt; line-height:3.2mm; color:#fff; text-align:center; font-weight:bold; }
.ev-nota { font-size:8.5pt; margin-top:3px; } .ev-just { font-size:8.5pt; color:#1f2937; text-align:justify; }
.ev-ul { margin:1px 0 2px 16px; font-size:8.5pt; } .ev-ul li { margin:1px 0; }
.ev-memb { width:100%; border-bottom:2px solid #2563eb; margin-bottom:6px; }
.ev-tit { text-align:center; font-size:12pt; font-weight:bold; letter-spacing:.05em; color:#0f172a; margin:2px 0 1px; }
.ev-tit2 { text-align:center; font-size:9.5pt; font-weight:bold; letter-spacing:.05em; color:#2563eb; margin:0 0 1px; }
.ev-tit3 { text-align:center; font-size:8pt; color:#64748b; font-style:italic; margin-bottom:6px; }
.ev-ficha { background:#eef4fc; background-image:linear-gradient(135deg,#e6effb 0%,#f6f9fe 60%,#fff 100%); border:0.5pt solid #cfe0f5; border-radius:3mm; padding:3mm 4mm 1mm; margin-top:2mm; }
.ev-lin { width:100%; margin:0 0 2.2mm; } .ev-lin__l { white-space:nowrap; width:1%; font-size:7.5pt; color:#64748b; padding:0 1.2mm .5mm 0; vertical-align:bottom; }
.ev-lin__v { border-bottom:0.6pt solid #cbd5e1; font-size:9.5pt; font-weight:bold; color:#1e293b; padding:0 1mm .5mm; vertical-align:bottom; }
.ev-raya { height:1mm; margin:2.5mm 0 1mm; background:linear-gradient(90deg,#2563eb 0%,#60a5fa 100%); border-radius:1px; font-size:1px; line-height:1px; }
.ev-firma { margin-top:12px; } .ev-linea { border-bottom:1.2pt solid #334155; height:1px; margin:1px 0 2px; }
@page { size:215.9mm 279.4mm; margin:0; }
@media print { html,body { background:#fff; } .bar { display:none; } .hoja { margin:0; box-shadow:none; page-break-after:always; break-after:page; } .hoja:last-of-type { page-break-after:auto; break-after:auto; } }
`;

/** En el celular la hoja entra completa, con «Cerrar» a la vista; sin esto se abría cortada. No cambia lo impreso. */
const vista = () => {
  const w = typeof screen === 'undefined' ? 880 : screen.width;
  return `<meta name="viewport" content="width=880${w < 880 ? `, initial-scale=${(w / 880).toFixed(3)}` : ''}">`;
};

/** El esqueleto común: barra (Imprimir / Cerrar, conectada por activarDoc: sin JS en línea por la CSP), flujo y pie. */
export function envolver(titulo: string, cuerpo: string, pie: [string, string], marca: string, css = '') {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">${vista()}<title>${h(titulo)}</title><style>${CSS_EVAL}${css}</style></head><body>
<div class="bar"><button type="button" data-accion="imprimir">Imprimir o guardar como PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>
<div class="flujo"${marca ? ` data-marca="${h(marca)}"` : ''}><template><span>${pie[0]}</span><span>${pie[1]}</span><span class="pg"></span></template>
${cuerpo}</div></body></html>`;
}

/** doc-4a: la hoja con el diseño de bloques: el encabezado y el pie se repiten en cada hoja que arme `paginar`. */
export function envolverDz(titulo: string, z: Zonas, marca: string, css = '') {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">${vista()}<title>${h(titulo)}</title><style>${CSS_EVAL}${css}${z.css}</style></head><body>
<div class="bar"><button type="button" data-accion="imprimir">Imprimir o guardar como PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>
<div class="flujo dz"${marca ? ` data-marca="${h(marca)}"` : ''}><template data-enc>${z.enc}</template><template data-pie>${z.pie}</template>
${z.cuerpo}</div></body></html>`;
}

export const pieCentro = (d: DocEval) => { const c = d.ctx.centro; return `${h(c.nombre)}${c.rnc ? ` &middot; RNC ${h(c.rnc)}` : ''}${c.telefono ? ` &middot; ${h(c.telefono)}` : ''}`; };

/** Las piezas de la evaluación (las de siempre); `texto` va en partes para que `paginar` las reparta. */
export function piezasEval(d: DocEval) {
  let k = 0;
  const n = () => ++k;
  const texto = [motivoYAntecedentes(d, n), clinica(d, n), estudiosYConclusion(d, n)];
  const pie = [pieCentro(d), `${h(d.f.codigo || 'NUEVA')} &middot; ${h(nombrePac(d))} &middot; Confidencial`] as [string, string];
  return { membrete: membrete(d), paciente: fichaPaciente(d), texto, firmas: firmas(d, n), pie };
}
const marcaEval = (d: DocEval) => { const est = estadoDe(d); return d.previa ? 'VISTA PREVIA' : est === 'anulado' ? 'ANULADA' : est === 'borrador' ? 'BORRADOR' : ''; };

/** Los Datos que puede llevar el diseño de la evaluación. */
export function datosEval(d: DocEval): Record<string, string> {
  const p = d.f.paciente, m = d.ctx.medico, c = d.ctx.centro;
  return {
    'paciente.nombre': nombrePac(d), 'paciente.cedula': p.cedula || p.pasaporte, 'paciente.edad': p.edad != null ? `${p.edad} años` : '',
    'paciente.sexo': ({ M: 'Masculino', F: 'Femenino' } as Record<string, string>)[p.sexo] ?? '', 'medico.nombre': m ? `${m.titulo} ${m.nombre}` : '',
    'medico.especialidad': m?.especialidad ?? '', 'medico.exequatur': m?.exequatur ?? '', 'documento.numero': d.f.codigo || 'NUEVA', 'documento.tipo': 'Evaluación médica',
    'documento.fecha': d.ctx.creado.slice(0, 10).split('-').reverse().join('/'), 'clinica.nombre': c.nombre, 'clinica.rnc': c.rnc, 'clinica.direccion': c.direccion, 'clinica.telefono': c.telefono,
  };
}
export function opcionesEval(d: DocEval, vacio: OpcionesDibujo['vacio'] = 'blanco'): OpcionesDibujo {
  const pz = piezasEval(d), c = d.ctx.centro, m = d.ctx.medico;
  return { datos: datosEval(d), vacio, titulo: `Evaluación médica — ${nombrePac(d)}`,
    piezas: { membrete: pz.membrete, paciente: pz.paciente, texto: pz.texto, firmas: pz.firmas, pie: piePieza(...pz.pie) },
    imagenes: { logo: c.logo ?? undefined, firma: m?.firma ?? undefined, sello: m?.sello ?? undefined } };
}

/** El expediente completo de la evaluación: con el diseño guardado (doc-4a) o la hoja de siempre. */
export function documentoEval(d: DocEval, diseno = d.ctx.diseno, vacio: OpcionesDibujo['vacio'] = 'blanco') {
  const titulo = `Evaluación médica — ${nombrePac(d)}`;
  if (diseno) return envolverDz(titulo, zonasDiseno(diseno, opcionesEval(d, vacio)), marcaEval(d));
  const pz = piezasEval(d);
  return envolver(titulo, [pz.membrete, pz.paciente, ...pz.texto, pz.firmas].join('\n'), pz.pie, marcaEval(d));
}
