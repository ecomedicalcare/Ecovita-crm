import type { CampoPacs } from './campos.js';
import { escaparHtml, htmlCampo } from './hoja.js';
import type { TextosInforme } from './informe.js';
import { estenosisPeriferica, indiceTobilloBrazo, perforantePatologica, reflujoPatologico, type PropuestaMapa } from './mapa-calculos.js';
import { regionMapa, segmentoMapa, type LadoMapa, type RegionMapa, type SegmentoMapa } from './mapa-catalogo.js';
import { recorridoMapa, type DatosMapa, type HallazgoMapa } from './mapa-datos.js';
import type { UnidadPacs } from './unidades.js';

/**
 * map-2a (plan-informe-pacs §5): el mapa pasa al informe. «Pasar al informe» escribe un bloque «Mapa vascular» en los
 * hallazgos (por lado y por etapa) y en la impresión diagnóstica; las medidas van como campos llenos de la hoja (se
 * corrigen y cambian de unidad como cualquier campo). Volver a pasarlo reemplaza solo ese bloque: lo demás que escribió
 * el médico queda igual. Lo que no tiene hallazgo se informa como normal.
 */
export const ESTADO_MAPA: Record<string, string> = {
  normal: 'Normal', reflujo: 'Reflujo', trombosis_aguda: 'Trombosis aguda', trombosis_cronica: 'Cambios postrombóticos',
  recanalizada: 'Recanalizada', tratada: 'Tratada', no_evaluable: 'No evaluable', placa: 'Placa', estenosis: 'Estenosis',
  oclusion: 'Oclusión', stent: 'Stent', injerto: 'Injerto', aneurisma: 'Aneurisma',
};
const TRATAMIENTO: Record<string, string> = { ablacion: 'ablación', cirugia: 'cirugía', escleroterapia: 'escleroterapia' };
const ONDA: Record<string, string> = { trifasica: 'trifásica', bifasica: 'bifásica', monofasica: 'monofásica' };
const PLACA: Record<string, string> = { calcificada: 'calcificada', fibrosa: 'fibrosa', mixta: 'mixta', blanda: 'blanda', ulcerada: 'ulcerada' };
export const TITULO_MAPA = 'Mapa vascular';

/** Nombre del lado en el informe, según la región. */
export function nombreLado(region: RegionMapa, lado: LadoMapa): string {
  if (lado === 'U') return 'Vasos únicos';
  const l = lado === 'D' ? 'derecho' : 'izquierdo';
  return region === 'mi' ? `Miembro inferior ${l}` : region === 'ms' ? `Miembro superior ${l}` : `Lado ${l}`;
}

/** Lo que propone el sistema para un hallazgo (el médico puede cambiarlo con `grado`). */
export function propuestaHallazgo(h: HallazgoMapa): PropuestaMapa<string> | null {
  const s = segmentoMapa(h.seg);
  if (!s) return null;
  if (s.multiple && h.reflujo_s != null && h.diametro_mm != null) return perforantePatologica(h.reflujo_s, h.diametro_mm);
  if (s.sistema === 'venoso' && h.estado === 'reflujo' && h.reflujo_s != null) return reflujoPatologico(s, h.reflujo_s);
  if (s.sistema === 'arterial' && h.estado === 'estenosis' && h.vps && h.vps_previa) return estenosisPeriferica(h.vps, h.vps_previa);
  return null;
}

/** ¿Es un hallazgo que cuenta en la conclusión? (lo normal y lo no significativo, no). */
export function hallazgoRelevante(h: HallazgoMapa): boolean {
  if (h.estado === 'normal') return false;
  const p = propuestaHallazgo(h);
  return !(p && !h.grado && p.grado === 'normal');
}

class Medidas {
  private n = 0;
  constructor(private pre: string) {}
  campo(v: number, u: UnidadPacs, et: string, permitidas: UnidadPacs[]): string {
    const c: CampoPacs = { id: `${this.pre}${(this.n++).toString(36)}`, t: 'numero', et, u: permitidas, un: u, v, dec: 2 };
    return htmlCampo(c);
  }
}

function frase(h: HallazgoMapa, s: SegmentoMapa, m: Medidas): string {
  const p: string[] = [];
  const prop = propuestaHallazgo(h);
  const mm = (v: number | null | undefined, que: string) => (v == null ? '' : m.campo(v, 'mm', `${que} · ${s.t}`, ['mm', 'cm']));
  switch (h.estado) {
    case 'reflujo': p.push(h.reflujo_s == null ? 'reflujo' : `reflujo de ${m.campo(h.reflujo_s, 's', `Reflujo · ${s.t}`, ['s', 'ms'])}`); break;
    case 'trombosis_aguda': p.push(`trombosis aguda${h.extension ? (h.extension === 'total' ? ' oclusiva' : ' parcial') : ''}`); break;
    case 'tratada': p.push(`tratada${h.tratamiento ? ` (${TRATAMIENTO[h.tratamiento]})` : ''}`); break;
    case 'placa': p.push(`placa${h.placa ? ` ${PLACA[h.placa]}` : ''}`); break;
    case 'normal': p.push(s.sistema === 'venoso' ? 'permeable y competente' : 'sin alteraciones'); break;
    default: p.push((ESTADO_MAPA[h.estado] ?? h.estado).toLowerCase());
  }
  if (s.multiple && h.altura_cm != null) p.push(`a ${m.campo(h.altura_cm, 'cm', `Altura · ${s.t}`, ['cm', 'mm'])} de la planta`);
  if (h.estado !== 'reflujo' && h.reflujo_s != null) p.push(`reflujo de ${m.campo(h.reflujo_s, 's', `Reflujo · ${s.t}`, ['s', 'ms'])}`);
  if (h.diametro_mm != null) p.push(`diámetro ${mm(h.diametro_mm, 'Diámetro')}`);
  if (h.vps != null) p.push(`VPS ${m.campo(h.vps, 'cm/s', `VPS · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.vps_previa != null) p.push(`VPS previa ${m.campo(h.vps_previa, 'cm/s', `VPS previa · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.onda) p.push(`onda ${ONDA[h.onda]}`);
  const grado = h.grado?.trim() || (prop && prop.grado !== 'normal' ? prop.texto : '');
  if (grado && grado.toLowerCase() !== p[0]) p.push(escaparHtml(grado.charAt(0).toLowerCase() + grado.slice(1)));
  if (h.nota?.trim()) p.push(escaparHtml(h.nota.trim()));
  const txt = p.join(', ');
  return `<strong>${escaparHtml(s.t)}</strong>: ${txt.charAt(0).toUpperCase()}${txt.slice(1)}.`;
}

const NORMAL_ETAPA: Record<string, string> = { venoso: 'Permeables, compresibles y competentes, sin trombosis ni reflujo patológico.', arterial: 'Permeables, con onda trifásica y sin estenosis hemodinámicamente significativas.' };

/** Texto del ITB de un lado, si hay presiones. */
export function itbDeLado(d: DatosMapa, lado: 'D' | 'I') {
  const i = d.itb ?? {};
  return indiceTobilloBrazo(lado === 'D' ? [i.tpD, i.pediaD] : [i.tpI, i.pediaI], [i.braquialD, i.braquialI]);
}

/** map-2b · una fila de la tabla del mapa en la hoja impresa: lado (D, I o vacío), segmento y el hallazgo en texto llano. */
export interface FilaMapa { lado: string; segmento: string; hallazgo: string }
const num = (v: number) => v.toLocaleString('es-DO', { maximumFractionDigits: 2 });
export function filasMapa(d: DatosMapa): FilaMapa[] {
  return d.hallazgos.filter(hallazgoRelevante).map((h) => {
    const s = segmentoMapa(h.seg), p = [ESTADO_MAPA[h.estado] ?? h.estado], prop = propuestaHallazgo(h);
    if (h.reflujo_s != null) { if (h.estado === 'reflujo') p[0] = `Reflujo ${num(h.reflujo_s)} s`; else p.push(`reflujo ${num(h.reflujo_s)} s`); }
    if (s?.multiple && h.altura_cm != null) p.push(`a ${num(h.altura_cm)} cm`);
    if (h.diametro_mm != null) p.push(`Ø ${num(h.diametro_mm)} mm`);
    if (h.vps != null) p.push(`VPS ${num(h.vps)} cm/s`);
    // la propuesta solo suma cuando gradúa (estenosis); en el reflujo y la perforante repetiría la medida
    const grado = h.grado?.trim() || (prop && prop.grado !== 'normal' && h.estado !== 'reflujo' && !s?.multiple ? prop.texto : '');
    if (grado && !p[0]!.toLowerCase().startsWith(grado.toLowerCase())) p.push(grado);
    return { lado: h.lado === 'U' ? '' : h.lado, segmento: s?.t ?? h.seg, hallazgo: p.join(' · ') };
  });
}

/** Los dos bloques «Mapa vascular»: hallazgos (por lado y etapa) e impresión (la conclusión de cada lado o un resumen). */
export function informeDeMapa(d: DatosMapa): { hallazgos: string; conclusion: string } {
  const m = new Medidas('mv'), pasos = recorridoMapa(d.region, d.sistemas), porLado = !!regionMapa(d.region)?.porLado;
  const lados = [...new Set(pasos.map((p) => p.lado))];
  const h: string[] = [`<h3>${TITULO_MAPA}</h3>`], c: string[] = [`<h3>${TITULO_MAPA}</h3>`];
  for (const lado of lados) {
    if (porLado || lado !== 'U') h.push(`<p><strong>${nombreLado(d.region, lado)}</strong></p>`);
    for (const p of pasos.filter((x) => x.lado === lado && x.etapa !== 'conclusion')) {
      if (p.etapa.endsWith('-itb')) {
        const r = lado === 'U' ? null : itbDeLado(d, lado);
        if (r) h.push(`<p><em>${escaparHtml(p.t)}:</em> ${escaparHtml(r.texto)}.</p>`);
        continue;
      }
      const hs = d.hallazgos.filter((x) => x.lado === lado && p.segmentos.includes(x.seg) && x.estado !== 'normal');
      const sistema = segmentoMapa(p.segmentos[0] ?? '')?.sistema ?? 'venoso';
      if (!hs.length) { h.push(`<p><em>${escaparHtml(p.t)}:</em> ${NORMAL_ETAPA[sistema]}</p>`); continue; }
      h.push(`<p><em>${escaparHtml(p.t)}:</em></p><ul>${hs.map((x) => `<li>${frase(x, segmentoMapa(x.seg)!, m)}</li>`).join('')}</ul>`);
      const resto = p.segmentos.filter((k) => !hs.some((x) => x.seg === k)).length;
      if (resto && !segmentoMapa(p.segmentos[0] ?? '')?.multiple) h.push(`<p>Resto de los segmentos de la etapa sin alteraciones.</p>`);
    }
    const escrito = d.conclusion[lado]?.trim();
    const auto = d.hallazgos.filter((x) => x.lado === lado && hallazgoRelevante(x))
      .map((x) => `${segmentoMapa(x.seg)!.t}: ${(x.grado?.trim() || propuestaHallazgo(x)?.texto || ESTADO_MAPA[x.estado] || x.estado).toLowerCase()}`);
    const r = lado === 'U' ? null : itbDeLado(d, lado);
    if (r && r.grado !== 'normal') auto.push(r.texto);
    const texto = escrito ? escaparHtml(escrito) : auto.length ? escaparHtml(auto.join('; ')) + '.' : 'Sin alteraciones.';
    c.push(porLado || lado !== 'U' ? `<p><strong>${nombreLado(d.region, lado)}:</strong> ${texto}</p>` : `<p>${texto}</p>`);
  }
  return { hallazgos: h.join(''), conclusion: c.join('') };
}

/** Bloque «Mapa vascular» ya escrito en una sección: desde su título hasta el próximo título o el final. */
const BLOQUE = new RegExp(`<h3[^>]*>\\s*${TITULO_MAPA}\\s*</h3>[\\s\\S]*?(?=<h[1-4]\\b|$)`, 'i');

/** Pone (o reemplaza) el bloque en una sección: al final si no estaba, en su lugar si ya estaba. */
export function ponerBloque(html: string, bloque: string): string {
  const actual = (html ?? '').trim();
  if (BLOQUE.test(actual)) return actual.replace(BLOQUE, bloque);
  return actual && actual !== '<p></p>' ? `${actual}${bloque}` : bloque;
}

/** «Pasar al informe»: los textos del informe con el bloque del mapa en hallazgos e impresión. */
export function ponerMapaEnInforme(t: TextosInforme, d: DatosMapa): TextosInforme {
  const b = informeDeMapa(d);
  return { ...t, hallazgos: ponerBloque(t.hallazgos, b.hallazgos), conclusion: ponerBloque(t.conclusion, b.conclusion) };
}
