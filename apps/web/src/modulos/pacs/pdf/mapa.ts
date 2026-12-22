import { filasMapa, regionMapa, type DatosMapa } from '@ecovita/shared';
import { h } from '../../evaluaciones/pdf/piezas';
import { FONDO_VEN_MI, PIEL_MI, TRAZOS_MI, puntoPerforante, ruta } from '../mapa/dibujo-mi';
import { ETIQUETA_MARCA, TRAZO, tipoMarca, type TipoMarca, type TipoTrazo } from '../mapa/marcas';

/**
 * map-2b · la pieza «Mapa vascular» de la hoja impresa (maqueta map-0 §4): el dibujo en vector (nítido a cualquier
 * tamaño), la tabla de hallazgos y la leyenda solo con lo que aparece. Cada marca tiene su trazo (guion y grosor), así se
 * lee también en blanco y negro. Colores fijos de impreso: la hoja no usa los temas de la pantalla.
 */
const COLOR: Record<TipoTrazo, string> = { reflujo: '#c81e1e', trombosis: '#1d4ed8', estenosis: '#b45309', oclusion: '#111111', tratada: '#5b6b82', otro: '#5b6b82' };
const PIEL = ['#f6f8fb', '#c9d3df'] as const, ART = '#334155', VEN = '#a5b4c8', TENUE = '#5b6b82';
const linea = (d: string, color: string, w: number, guion?: string) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${guion ? ` stroke-dasharray="${guion}"` : ''}/>`;

function pierna(d: DatosMapa, lado: 'D' | 'I') {
  const art = (k: string) => k.startsWith('mi-a'), partes: string[] = [`<path d="${PIEL_MI}" fill="${PIEL[0]}" stroke="${PIEL[1]}" stroke-width="1.5"/>`];
  for (const p of FONDO_VEN_MI) partes.push(linea(ruta(p), VEN, 4));
  for (const [k, t] of Object.entries(TRAZOS_MI)) if (!art(k)) partes.push(linea(ruta(t.p), VEN, 4, t.post ? '2 5' : undefined));
  for (const [k, t] of Object.entries(TRAZOS_MI)) if (art(k)) partes.push(linea(ruta(t.p), ART, 2.6));
  for (const x of d.hallazgos.filter((y) => y.lado === lado)) {
    const tipo = tipoMarca(x), t = TRAZOS_MI[x.seg];
    if (!tipo) continue;
    if (tipo === 'perforante') { const [cx, cy] = puntoPerforante(x.altura_cm); partes.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#ffffff" stroke="${COLOR.reflujo}" stroke-width="2.5"/>`); continue; }
    if (!t) continue;
    if (tipo === 'placa') { partes.push(...t.p.map(([px, py]) => `<circle cx="${px + 3}" cy="${py}" r="2.4" fill="#111111"/>`)); continue; }
    partes.push(linea(ruta(t.p), COLOR[tipo], TRAZO[tipo].w, TRAZO[tipo].d));
  }
  return `<g transform="${lado === 'D' ? 'translate(-10,0)' : 'translate(370,0) scale(-1,1)'}">${partes.join('')}</g>`;
}

/** El dibujo de miembros inferiores en SVG (texto), para la hoja y el correo. */
export function svgMapa(d: DatosMapa, ancho = '52mm') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 600" width="${ancho}" role="img" aria-label="Mapa vascular de ambas piernas, vista frontal">${pierna(d, 'D')}${pierna(d, 'I')}`
    + `<text x="70" y="592" text-anchor="middle" font-size="14" font-weight="700" fill="${TENUE}">Derecho</text><text x="290" y="592" text-anchor="middle" font-size="14" font-weight="700" fill="${TENUE}">Izquierdo</text></svg>`;
}

function muestra(t: TipoMarca) {
  const s = (x: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="9" viewBox="0 0 28 12" style="vertical-align:middle">${x}</svg>`;
  if (t === 'perforante') return s(`<circle cx="14" cy="6" r="4.5" fill="#fff" stroke="${COLOR.reflujo}" stroke-width="2"/>`);
  if (t === 'placa') return s('<circle cx="9" cy="6" r="2.4" fill="#111"/><circle cx="17" cy="6" r="2.4" fill="#111"/>');
  return s(linea('M3,6 H25', COLOR[t], TRAZO[t].w * 0.8, TRAZO[t].d));
}

/** La pieza completa: dibujo a la izquierda; tabla, leyenda y criterios a la derecha. Null si la región aún no se dibuja. */
export function piezaMapa(d: DatosMapa): string | null {
  if (d.region !== 'mi') return null; // esta ronda dibuja miembros inferiores; las demás regiones salen solo en el texto
  const filas = filasMapa(d), tipos = [...new Set(d.hallazgos.map(tipoMarca).filter((t): t is TipoMarca => !!t))];
  const lado = (l: string) => (l ? (regionMapa(d.region)?.porLado ? l : '') : '');
  const tabla = filas.length
    ? `<table class="px-mapa-t"><tr><th>Lado</th><th>Segmento</th><th>Hallazgo</th></tr>${filas.map((f) => `<tr><td>${h(lado(f.lado))}</td><td>${h(f.segmento)}</td><td>${h(f.hallazgo)}</td></tr>`).join('')}</table>`
    : '<p class="vacio">Sin hallazgos marcados: todos los segmentos se informan como normales.</p>';
  const leyenda = tipos.length ? `<p class="px-mapa-l">${tipos.map((t) => `${muestra(t)}&nbsp;${ETIQUETA_MARCA[t]}`).join('&nbsp;&nbsp;&nbsp;')}</p>` : '';
  const sistemas = d.sistemas.length === 2 ? 'arterial y venoso' : d.sistemas[0] === 'venoso' ? 'venoso' : 'arterial';
  return `<table class="px-mapa"><tr><td class="px-mapa-d">${svgMapa(d)}</td><td><p class="px-mapa-s">${h(regionMapa(d.region)?.t ?? '')} · ${sistemas}</p>${tabla}${leyenda}`
    + '<p class="px-mapa-c">Criterios: reflujo venoso según SVS/AVF; estenosis periférica por cociente de VPS.</p></td></tr></table>';
}

export const CSS_MAPA = `.px-mapa { width:100%; break-inside:avoid; margin-top:2mm; } .px-mapa > tbody > tr > td, .px-mapa > tr > td { vertical-align:top; padding:0; }
.px-mapa-d { width:56mm; text-align:center; } .px-mapa-s { margin:0 0 2mm; font-size:8.5pt; color:#475569; }
.px-mapa-t { width:100%; font-size:8.5pt; } .px-mapa-t th { background:#f1f5f9; text-align:left; font-weight:bold; padding:2px 4px; } .px-mapa-t td { border-bottom:0.5pt solid #e2e8f0; padding:2px 4px; }
.px-mapa-l { margin:3mm 0 0; font-size:8pt; color:#334155; } .px-mapa-c { margin:2mm 0 0; font-size:7.5pt; color:#64748b; }`;

