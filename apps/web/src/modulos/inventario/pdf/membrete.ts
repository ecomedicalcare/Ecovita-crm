import type { CentroInv } from '@ecovita/shared';
import { h } from '../../evaluaciones/pdf/piezas';

/** Membrete y estilos de los PDF del Inventario: el mismo de Evaluación médica y Notas, con el violeta del módulo. */
export const AC = '#7c3aed';
export const CSS_INV = `
.iv-memb { width:100%; border-bottom:2px solid ${AC}; margin-bottom:6px; } .iv-memb td { vertical-align:middle; padding-bottom:6px; }
.iv-tit { text-align:center; font-size:12pt; font-weight:bold; letter-spacing:.05em; color:#0f172a; margin:2px 0 1px; }
.iv-tit2 { text-align:center; font-size:8pt; color:#64748b; margin-bottom:6px; }
.ev-t.iv-t { background:#f5f3ff; border-left-color:${AC}; color:#5b21b6; }
.iv-kpi { width:100%; margin:2px 0 6px; } .iv-kpi td { border:0.5pt solid #e2e8f0; padding:4px 8px; }
.iv-kpi b { display:block; font-size:12pt; color:#0f172a; margin-top:1px; }
.ev-tb .r { text-align:right; white-space:nowrap; } .ev-tb .c { text-align:center; } .ev-tb small { color:#64748b; font-size:7pt; }
.ev-tb tr.tot td { font-weight:bold; background:#f8fafc; border-top:0.8pt solid #94a3b8; }
.iv-est { font-size:7pt; font-weight:bold; }
.iv-bar { height:2.4mm; background:#ede9fe; } .iv-bar i { display:block; height:100%; background:${AC}; }
.iv-caja { border:0.5pt solid #cbd5e1; height:5mm; }
.iv-firmas { width:100%; margin-top:14mm; page-break-inside:avoid; } .iv-firmas td { width:50%; padding:0 6mm; text-align:center; vertical-align:bottom; font-size:8pt; }
.iv-firmas img { max-height:20mm; max-width:60mm; display:block; margin:0 auto -2mm; }
.iv-nota { font-size:7pt; color:#94a3b8; margin-top:3px; }
`;
export function membrete(c: CentroInv, derecha: string) {
  return `<table class="iv-memb"><tr><td style="width:72px">${c.logo ? `<img src="${c.logo}" style="max-height:50px;max-width:70px">` : ''}</td>
<td style="padding-left:10px"><strong style="font-size:11.5pt;color:#0f172a">${h(c.nombre)}${c.comercial ? ` &middot; ${h(c.comercial)}` : ''}</strong><br>${c.slogan ? `<span style="font-size:7.5pt;color:#475569;font-style:italic">${h(c.slogan)}</span><br>` : ''}
<span style="font-size:7pt;color:#475569">${[c.rnc && `RNC: ${h(c.rnc)}`, c.telefono && `Tel: ${h(c.telefono)}`, c.email && h(c.email), c.web && h(c.web)].filter(Boolean).join(' &middot; ')}</span>${c.direccion ? `<br><span style="font-size:7.5pt;color:#475569">${h(c.direccion)}</span>` : ''}</td>
<td style="width:52mm;text-align:right">${derecha}</td></tr></table>`;
}
export const pieInv = (c: CentroInv) => `${h(c.nombre)}${c.rnc ? ` &middot; RNC ${h(c.rnc)}` : ''}${c.telefono ? ` &middot; ${h(c.telefono)}` : ''}`;
export const fdo = (f: string | null | undefined) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '—');
export const fh = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const num = (n: number) => n.toLocaleString('es-DO', { maximumFractionDigits: 2 });
export const dop = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const kpis = (xs: [string, string, string?][]) => `<table class="iv-kpi"><tr>${xs.map(([l, v, c]) => `<td><span class="lbl">${h(l)}</span><b${c ? ` style="color:${c}"` : ''}>${v}</b></td>`).join('')}</tr></table>`;
