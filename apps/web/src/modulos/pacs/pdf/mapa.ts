import { conclusionesMapa, filasFav, filasMapa, regionMapa, segmentoMapa, type DatosMapa, type LadoMapa } from '@ecovita/shared';
import { h } from '../../evaluaciones/pdf/piezas';
import { ruta } from '../mapa/dibujo-mi';
import { FIGURAS, transformDe, trazosDe, type FiguraMapa } from '../mapa/figuras';
import { ETIQUETA_MARCA, TRAZO, tipoMarca, type TipoMarca, type TipoTrazo } from '../mapa/marcas';
import { esTortuosa, rotulosMapa, rutaTortuosa } from '../mapa/rotulos';

/**
 * map-2b/map-3 · la pieza «Mapa vascular» de la hoja impresa (maqueta map-0 §4): el dibujo en vector (nítido a cualquier
 * tamaño), la tabla de hallazgos y la leyenda solo con lo que aparece. Cada marca tiene su trazo (guion y grosor), así se
 * lee también en blanco y negro. Colores fijos de impreso: la hoja no usa los temas de la pantalla. La figura es la de la
 * pantalla (`figuras.ts`).
 */
const COLOR: Record<TipoTrazo, string> = { reflujo: '#c81e1e', trombosis: '#1d4ed8', estenosis: '#b45309', oclusion: '#111111', tratada: '#5b6b82', flujo: '#0f766e', otro: '#5b6b82' };
const PIEL = ['#f6f8fb', '#c9d3df'] as const, ART = '#334155', VEN = '#a5b4c8', TENUE = '#5b6b82';
const linea = (d: string, color: string, w: number, guion?: string) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${guion ? ` stroke-dasharray="${guion}"` : ''}/>`;
const arterial = (k: string) => segmentoMapa(k)?.sistema === 'arterial';

function lado(f: FiguraMapa, d: DatosMapa, l: LadoMapa) {
  const tr = trazosDe(f, l);
  if (!Object.keys(tr).length) return '';
  const partes: string[] = f.pielLado && l !== 'U' ? [`<path d="${f.pielLado}" fill="${PIEL[0]}" stroke="${PIEL[1]}" stroke-width="1.5"/>`] : [];
  if (l !== 'U') for (const p of f.fondoVen) partes.push(linea(ruta(p), VEN, 4));
  const camino = (k: string, p: Parameters<typeof ruta>[0]) => (esTortuosa(d, k, l) ? rutaTortuosa(p) : ruta(p));
  for (const [k, t] of Object.entries(tr)) if (!arterial(k)) partes.push(linea(camino(k, t.p), VEN, 4, t.post ? '2 5' : undefined));
  for (const [k, t] of Object.entries(tr)) if (arterial(k)) partes.push(linea(ruta(t.p), ART, 2.6, t.post ? '4 3' : undefined));
  for (const x of d.hallazgos.filter((y) => y.lado === l)) {
    const tipo = tipoMarca(x), t = tr[x.seg];
    if (!tipo) continue;
    if (tipo === 'perforante') {
      if (f.perforante) { const [cx, cy] = f.perforante(x.altura_cm); partes.push(`<circle cx="${cx}" cy="${cy}" r="6" fill="#ffffff" stroke="${COLOR.reflujo}" stroke-width="2.5"/>`); }
      continue;
    }
    if (!t) continue;
    if (tipo === 'placa') { partes.push(...t.p.map(([px, py]) => `<circle cx="${px + 3}" cy="${py}" r="2.4" fill="#111111"/>`)); continue; }
    partes.push(linea(camino(x.seg, t.p), COLOR[tipo], TRAZO[tipo].w, TRAZO[tipo].d));
  }
  const tf = transformDe(f, l);
  return tf ? `<g transform="${tf}">${partes.join('')}</g>` : partes.join('');
}

/** El dibujo de la región en SVG (texto), para la hoja y el correo. Vacío si la región aún no se dibuja. */
export function svgMapa(d: DatosMapa, ancho = '52mm') {
  const f = FIGURAS[d.region];
  if (!f) return '';
  const piel = (f.piel ? `<path d="${f.piel}" fill="${PIEL[0]}" stroke="${PIEL[1]}" stroke-width="1.5"/>` : '')
    + (f.organos ?? []).map((o) => `<path d="${o}" fill="#e7ecf2" stroke="${PIEL[1]}" stroke-width="1"/>`).join('');
  // Carlos (23-dic-2026): la sigla de cada vaso afectado, con una guía fina hasta el vaso cuando va en columna
  const rot = rotulosMapa(f, d).map((r) => (r.guia ? `<path d="M${r.ax.toFixed(1)},${r.ay.toFixed(1)} L${(r.x + (r.anchor === 'start' ? -2 : 2)).toFixed(1)},${(r.y - 4).toFixed(1)}" stroke="#94a3b8" stroke-width="0.8" fill="none"/>` : '')
    + `<text x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" text-anchor="${r.anchor}" font-size="12" font-weight="700" fill="#1e293b" stroke="#ffffff" stroke-width="3" paint-order="stroke">${h(r.t)}</text>`).join('');
  const et = f.etiquetas.map((e) => `<text x="${e.x}" y="${e.y + 2}" text-anchor="middle" font-size="14" font-weight="700" fill="${TENUE}">${e.t}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.vb[0]} ${f.vb[1]}" width="${ancho}" role="img" aria-label="Mapa vascular · ${h(regionMapa(d.region)?.t ?? '')}, vista frontal">${piel}${lado(f, d, 'U')}${lado(f, d, 'D')}${lado(f, d, 'I')}${rot}${et}</svg>`;
}

const VARICES = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="9" viewBox="0 0 28 12" style="vertical-align:middle"><path d="M2,6 Q5,1 8,6 T14,6 T20,6 T26,6" fill="none" stroke="${VEN}" stroke-width="2.4" stroke-linecap="round"/></svg>`;

function muestra(t: TipoMarca) {
  const s = (x: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="9" viewBox="0 0 28 12" style="vertical-align:middle">${x}</svg>`;
  if (t === 'perforante') return s(`<circle cx="14" cy="6" r="4.5" fill="#fff" stroke="${COLOR.reflujo}" stroke-width="2"/>`);
  if (t === 'placa') return s('<circle cx="9" cy="6" r="2.4" fill="#111"/><circle cx="17" cy="6" r="2.4" fill="#111"/>');
  return s(linea('M3,6 H25', COLOR[t], TRAZO[t].w * 0.8, TRAZO[t].d));
}

/** La pieza completa: dibujo a la izquierda; tabla, leyenda y criterios a la derecha. Null si la región aún no se dibuja. */
export function piezaMapa(d: DatosMapa): string | null {
  if (!FIGURAS[d.region]) return null; // las regiones que aún no se dibujan salen solo en el texto
  const filas = filasMapa(d), tipos = [...new Set(d.hallazgos.map(tipoMarca).filter((t): t is TipoMarca => !!t))];
  const lado = (l: string) => l; // map-5: también en el abdomen (renal, ilíacas, gonadal) se dice el lado
  const tabla = filas.length
    ? `<table class="px-mapa-t"><tr><th>Lado</th><th>Segmento</th><th>Hallazgo</th></tr>${filas.map((f) => `<tr><td>${h(lado(f.lado))}</td><td>${f.sigla ? `<b>${h(f.sigla)}</b> ` : ''}${h(f.segmento)}</td><td>${h(f.hallazgo)}</td></tr>`).join('')}</table>`
    : '<p class="vacio">Sin hallazgos marcados: todos los segmentos se informan como normales.</p>';
  const fv = d.fistula ? filasFav(d.fav) : null, acc = fv?.acceso ?? {};
  const fistula = fv && (fv.filas.length || acc.D || acc.I)
    ? `<table class="px-mapa-t px-mapa-f"><tr><th>Mapeo para fístula</th><th>Derecho</th><th>Izquierdo</th></tr>${fv.filas.map((f) => `<tr><td>${h(f.punto)}</td><td>${h(f.D)}</td><td>${h(f.I)}</td></tr>`).join('')}`
      + `<tr><td><b>Acceso propuesto</b></td><td>${h(acc.D ?? '')}</td><td>${h(acc.I ?? '')}</td></tr></table><p class="px-mapa-c">Medidas en mm: diámetro / con torniquete / profundidad.</p>` : '';
  const items = [...tipos.map((t) => `${muestra(t)}&nbsp;${ETIQUETA_MARCA[t]}`), ...(d.hallazgos.some((x) => x.tortuosa) ? [`${VARICES}&nbsp;Várices (trayecto tortuoso)`] : [])];
  const leyenda = items.length ? `<p class="px-mapa-l">${items.join('&nbsp;&nbsp;&nbsp;')}</p>` : '';
  // Carlos (23-dic-2026): la conclusión del mapa va aquí, tenue; la impresión diagnóstica la escribe el médico
  const concl = conclusionesMapa(d).map((c) => `${c.titulo ? `<b>${h(c.titulo)}:</b> ` : ''}${h(c.texto)}`).join('<br>');
  const sistemas = d.sistemas.length === 2 ? 'arterial y venoso' : d.sistemas[0] === 'venoso' ? 'venoso' : 'arterial';
  return `<table class="px-mapa"><tr><td class="px-mapa-d">${svgMapa(d)}</td><td><p class="px-mapa-s">${h(regionMapa(d.region)?.t ?? '')} · ${sistemas}</p>${tabla}${fistula}${leyenda}<p class="px-mapa-k"><span>Conclusión del mapa</span><br>${concl}</p>`
    + `<p class="px-mapa-c">${CRITERIOS[d.region] ?? ''}</p></td></tr></table>`;
}

const CRITERIOS: Partial<Record<DatosMapa['region'], string>> = {
  mi: 'Criterios: reflujo venoso según SVS/AVF; estenosis periférica por cociente de VPS.',
  cuello: 'Criterios: estenosis de la carótida interna según la SRU (2003); grosor íntima-media según ESH/ESC y Mannheim.',
  ms: 'Criterios: estenosis por cociente de VPS; mapeo para fístula según KDOQI 2019.',
  abdomen: 'Criterios: aorta según SVS 2018; renal por VPS y cociente renal/aorta; mesentéricas según Moneta.',
};

export const CSS_MAPA = `.px-mapa { width:100%; break-inside:avoid; margin-top:2mm; } .px-mapa > tbody > tr > td, .px-mapa > tr > td { vertical-align:top; padding:0; }
.px-mapa-d { width:56mm; text-align:center; } .px-mapa-s { margin:0 0 2mm; font-size:8.5pt; color:#475569; }
.px-mapa-t { width:100%; font-size:8.5pt; } .px-mapa-t th { background:#f1f5f9; text-align:left; font-weight:bold; padding:2px 4px; } .px-mapa-t td { border-bottom:0.5pt solid #e2e8f0; padding:2px 4px; }
.px-mapa-f { margin-top:3mm; } .px-mapa-l { margin:3mm 0 0; font-size:8pt; color:#334155; } .px-mapa-c { margin:2mm 0 0; font-size:7.5pt; color:#64748b; }
.px-mapa-k { margin:3mm 0 0; padding-left:2.5mm; border-left:0.6mm solid #cbd5e1; font-size:8pt; line-height:1.45; color:#475569; } .px-mapa-k span { font-size:7pt; letter-spacing:.04em; text-transform:uppercase; color:#64748b; }`;

