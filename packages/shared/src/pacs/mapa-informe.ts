import type { CampoPacs } from './campos.js';
import { escaparHtml, htmlCampo } from './hoja.js';
import type { TextosInforme } from './informe.js';
import { estenosisCarotida, estenosisPeriferica, flujoVertebral, gimCarotida, indiceTobilloBrazo, perforantePatologica, reflujoPatologico, type PropuestaMapa } from './mapa-calculos.js';
import { regionMapa, segmentoMapa, type LadoMapa, type RegionMapa, type SegmentoMapa } from './mapa-catalogo.js';
import { siglaMapa } from './mapa-siglas.js';
import { recorridoMapa, type DatosMapa, type HallazgoMapa } from './mapa-datos.js';
import { ESTADO_PUNTO_FAV, PUNTOS_FAV, accesoFav, puntoFav } from './mapa-fistula.js';
import { PUNTOS_DIAMETRO, congestionPelvica, diametroAb, estenosisRenal, estenosisVisceral, hipertensionPortal, mayorDiametro } from './mapa-abdomen.js';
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
  oclusion: 'Oclusión', stent: 'Stent', injerto: 'Injerto', aneurisma: 'Aneurisma', flujo_alterado: 'Flujo alterado',
};
const FLUJO: Record<string, string> = { anterogrado: 'anterógrado', retrogrado: 'retrógrado', bidireccional: 'bidireccional', ausente: 'ausente' };
/** map-5 · en la porta y la esplénica el sentido se dice hacia el hígado. */
const FLUJO_HEP: Record<string, string> = { anterogrado: 'hepatópeto', retrogrado: 'hepatófugo', bidireccional: 'bidireccional', ausente: 'ausente' };
export const flujoDe = (s: Pick<SegmentoMapa, 'region'>, f: string) => (s.region === 'abdomen' ? FLUJO_HEP : FLUJO)[f] ?? f;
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
  // map-5 · abdomen
  if (s.abd === 'porta') return hipertensionPortal({ mm: h.diametro_mm, vel: h.vps, flujo: h.flujo });
  if (s.abd === 'gonadal' && h.diametro_mm != null) return congestionPelvica(h.diametro_mm, h.estado === 'reflujo');
  if (s.abd === 'renal' && (h.estado === 'estenosis' || h.estado === 'placa')) return estenosisRenal({ vps: h.vps, vpsAo: h.vps_ao, ir: h.ir });
  if ((s.abd === 'tc' || s.abd === 'ams') && h.estado === 'estenosis') return estenosisVisceral(s.abd, h.vps);
  if (s.multiple && h.reflujo_s != null && h.diametro_mm != null) return perforantePatologica(h.reflujo_s, h.diametro_mm);
  if (s.sistema === 'venoso' && h.estado === 'reflujo' && h.reflujo_s != null) return reflujoPatologico(s, h.reflujo_s);
  if (s.flujo && s.region === 'cuello' && h.flujo && h.flujo !== 'anterogrado') return flujoVertebral(h.flujo);
  // map-3 · carótida interna por la SRU 2003: la estenosis y la placa siempre llevan placa; la oclusión no pide VPS
  if (s.carotida && (h.estado === 'oclusion' || ((h.estado === 'estenosis' || h.estado === 'placa') && h.vps != null))) {
    const r = estenosisCarotida({ vps: h.vps ?? 0, vdf: h.vdf ?? undefined, vpsAcc: h.vps_acc ?? undefined, placa: true, oclusion: h.estado === 'oclusion' });
    return r.apoyo ? r : { ...r, criterio: `${r.criterio}. El cociente o la VDF no coinciden con este grado: revísalo` };
  }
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
    case 'flujo_alterado': p.push(h.flujo ? `flujo ${flujoDe(s, h.flujo)}` : 'flujo alterado'); break;
    case 'normal': p.push(s.sistema === 'venoso' ? 'permeable y competente' : 'sin alteraciones'); break;
    default: p.push((ESTADO_MAPA[h.estado] ?? h.estado).toLowerCase());
  }
  if (s.multiple && h.altura_cm != null) p.push(`a ${m.campo(h.altura_cm, 'cm', `Altura · ${s.t}`, ['cm', 'mm'])} de la planta`);
  if (h.estado !== 'reflujo' && h.reflujo_s != null) p.push(`reflujo de ${m.campo(h.reflujo_s, 's', `Reflujo · ${s.t}`, ['s', 'ms'])}`);
  if (h.diametro_mm != null) p.push(`diámetro ${mm(h.diametro_mm, 'Diámetro')}`);
  if (h.vps != null) p.push(`VPS ${m.campo(h.vps, 'cm/s', `VPS · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.vps_previa != null) p.push(`VPS previa ${m.campo(h.vps_previa, 'cm/s', `VPS previa · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.vdf != null) p.push(`VDF ${m.campo(h.vdf, 'cm/s', `VDF · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.vps_acc != null) p.push(`VPS de la carótida común ${m.campo(h.vps_acc, 'cm/s', `VPS carótida común · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.vps_ao != null) p.push(`VPS de la aorta ${m.campo(h.vps_ao, 'cm/s', `VPS aorta · ${s.t}`, ['cm/s', 'm/s'])}`);
  if (h.ir != null) p.push(`IR intrarrenal ${escaparHtml(numDo(h.ir))}`);
  if (h.estado !== 'flujo_alterado' && h.flujo) p.push(`flujo ${flujoDe(s, h.flujo)}`);
  if (h.onda) p.push(`onda ${ONDA[h.onda]}`);
  const grado = h.grado?.trim() || (prop && prop.grado !== 'normal' ? prop.texto : '');
  const g = grado ? escaparHtml(grado.charAt(0).toLowerCase() + grado.slice(1)) : '';
  if (g && g.startsWith(p[0] ?? '')) p[0] = g; // «estenosis» + «estenosis del 70 %»: el grado reemplaza al estado
  else if (g) p.push(g);
  if (h.tortuosa) p.push('trayecto tortuoso (várices)');
  if (h.nota?.trim()) p.push(escaparHtml(h.nota.trim()));
  const txt = p.join(', ');
  return `<strong>${escaparHtml(s.t)}</strong>: ${txt.charAt(0).toUpperCase()}${txt.slice(1)}.`;
}

const NORMAL_ETAPA: Record<string, string> = { venoso: 'Permeables, compresibles y competentes, sin trombosis ni reflujo patológico.', arterial: 'Permeables, con onda trifásica y sin estenosis hemodinámicamente significativas.',
  'cu-car': 'Carótidas común, interna y externa y bulbo permeables, sin placas ni estenosis, con flujo de características normales.',
  'cu-ver': 'Vertebral permeable con flujo anterógrado; subclavia permeable con onda trifásica.',
  'cu-v': 'Yugular interna y subclavia permeables y compresibles, con flujo fásico y sin trombosis.',
  'ab-ao': 'Aorta y ramas viscerales permeables, sin estenosis significativas.', 'ab-ren': 'Arteria renal permeable, sin estenosis significativa.',
  'ab-il': 'Ilíacas permeables, sin estenosis significativas.', 'ab-po': 'Porta y esplénica permeables con flujo hepatópeto; hepáticas permeables con onda trifásica.',
  'ab-vc': 'Permeables, sin trombosis.', 'ab-pe': 'Sin dilatación ni reflujo.' };

/** Texto del ITB de un lado, si hay presiones. */
export function itbDeLado(d: DatosMapa, lado: 'D' | 'I') {
  const i = d.itb ?? {};
  return indiceTobilloBrazo(lado === 'D' ? [i.tpD, i.pediaD] : [i.tpI, i.pediaI], [i.braquialD, i.braquialI]);
}

const numDo = (v: number) => v.toLocaleString('es-DO', { maximumFractionDigits: 2 });
/** Lo que entra a la impresión de un lado si el médico no escribe su conclusión: hallazgos relevantes, ITB y GIM alterados. */
export function resumenDeLado(d: DatosMapa, lado: LadoMapa): string[] {
  const xs = d.hallazgos.filter((x) => x.lado === lado && hallazgoRelevante(x))
    .map((x) => `${segmentoMapa(x.seg)?.t}: ${(x.grado?.trim() || propuestaHallazgo(x)?.texto || ESTADO_MAPA[x.estado] || x.estado).toLowerCase()}`);
  if (lado === 'U') return [...xs, ...diametrosAlterados(d).map((x) => `${x.t}: ${x.r.texto.charAt(0).toLowerCase()}${x.r.texto.slice(1)} (${numDo(x.r.cm)} cm)`)];
  const r = itbDeLado(d, lado), g = gimCarotida(d.gim?.[lado]);
  if (r && r.grado !== 'normal') xs.push(r.texto);
  if (g && g.grado !== 'normal') xs.push(`${g.texto} (${numDo(g.mm)} mm)`);
  const a = d.fistula ? accesoFav(d.fav?.[lado]) : null;
  if (a) xs.push(`Mapeo para fístula: ${a.texto.charAt(0).toLowerCase()}${a.texto.slice(1)}`);
  return xs;
}

/** map-5 · los diámetros medidos con su grado (todos, o solo los que no son normales). */
export function diametrosAb(d: DatosMapa, todos = true) {
  return PUNTOS_DIAMETRO.map((p) => ({ ...p, r: diametroAb(p.vaso, mayorDiametro(d.diam?.[p.k])) }))
    .filter((x): x is typeof x & { r: NonNullable<typeof x.r> } => !!x.r && (todos || x.r.grado !== 'normal'));
}
const diametrosAlterados = (d: DatosMapa) => diametrosAb(d, false);

/** map-2b · una fila de la tabla del mapa en la hoja impresa: lado (D, I o vacío), segmento y el hallazgo en texto llano. */
export interface FilaMapa { lado: string; segmento: string; hallazgo: string; /** Sigla del vaso (la del dibujo). */ sigla?: string }
const num = numDo;
export function filasMapa(d: DatosMapa): FilaMapa[] {
  const filas = d.hallazgos.filter((h) => hallazgoRelevante(h) || h.tortuosa).map((h): FilaMapa => {
    const s = segmentoMapa(h.seg), p = [ESTADO_MAPA[h.estado] ?? h.estado], prop = propuestaHallazgo(h);
    if (h.reflujo_s != null) { if (h.estado === 'reflujo') p[0] = `Reflujo ${num(h.reflujo_s)} s`; else p.push(`reflujo ${num(h.reflujo_s)} s`); }
    if (s?.multiple && h.altura_cm != null) p.push(`a ${num(h.altura_cm)} cm`);
    if (h.diametro_mm != null) p.push(`Ø ${num(h.diametro_mm)} mm`);
    if (h.vps != null) p.push(`VPS ${num(h.vps)} cm/s`);
    if (h.vdf != null) p.push(`VDF ${num(h.vdf)} cm/s`);
    if (h.ir != null) p.push(`IR ${num(h.ir)}`);
    if (h.flujo && h.flujo !== 'anterogrado' && s) p[0] = `Flujo ${flujoDe(s, h.flujo)}`;
    // la propuesta solo suma cuando gradúa (estenosis); en el reflujo y la perforante repetiría la medida
    const grado = h.grado?.trim() || (prop && prop.grado !== 'normal' && (h.estado !== 'reflujo' || s?.abd === 'gonadal') && !s?.multiple ? prop.texto : '');
    if (grado && grado.toLowerCase().startsWith(p[0]!.toLowerCase())) p[0] = grado;
    else if (grado && !p[0]!.toLowerCase().startsWith(grado.toLowerCase())) p.push(grado);
    if (h.tortuosa) p.push('várices');
    return { lado: h.lado === 'U' ? '' : h.lado, segmento: s?.t ?? h.seg, hallazgo: p.join(' · '), sigla: siglaMapa(h.seg) };
  });
  for (const lado of ['D', 'I'] as const) {
    const g = gimCarotida(d.gim?.[lado]);
    if (g && g.grado !== 'normal') filas.push({ lado, segmento: 'Carótida común · GIM', hallazgo: `${num(g.mm)} mm · ${g.texto.toLowerCase()}` });
  }
  for (const x of diametrosAlterados(d)) filas.push({ lado: '', segmento: x.t, hallazgo: `Ø ${num(x.r.cm)} cm · ${x.r.texto.toLowerCase()}` });
  return filas;
}

/** map-4 · el mapeo para fístula de un lado: los puntos medidos como campos, hiperemia, Allen y el acceso propuesto. */
function bloqueFav(d: DatosMapa, lado: 'D' | 'I', titulo: string, m: Medidas): string[] {
  const l = d.fav?.[lado], nom = nombreLado(d.region, lado).toLowerCase();
  const medidos = PUNTOS_FAV.filter((pt) => puntoFav(pt.k, l?.puntos?.[pt.k]) !== 'sin_medir');
  if (!l || !medidos.length) return [];
  const mmC = (v: number, et: string) => m.campo(v, 'mm', et, ['mm', 'cm']);
  const li = medidos.map((pt) => {
    const x = l.puntos[pt.k]!, ps: string[] = [];
    if (x.d != null) ps.push(`diámetro ${mmC(x.d, `${pt.t} · diámetro`)}`);
    if (x.dt != null) ps.push(`con torniquete ${mmC(x.dt, `${pt.t} · con torniquete`)}`);
    if (x.prof != null) ps.push(`a ${mmC(x.prof, `${pt.t} · profundidad`)} de la piel`);
    return `<li><strong>${escaparHtml(pt.t)}</strong>: ${ps.join(', ')} (${ESTADO_PUNTO_FAV[puntoFav(pt.k, x)].toLowerCase()}).</li>`;
  });
  const dom = d.dominante ? (d.dominante === lado ? ' (brazo dominante)' : ' (brazo no dominante)') : '';
  const out = [`<p><em>${escaparHtml(titulo)}${dom}:</em></p><ul>${li.join('')}</ul>`];
  const extra: string[] = [];
  if (l.hiperemia) extra.push(l.hiperemia === 'si' ? 'hiperemia reactiva de la radial presente' : 'sin hiperemia reactiva de la radial');
  if (l.allen) extra.push(`prueba de Allen ${l.allen}`);
  if (extra.length) out.push(`<p>${escaparHtml(extra.join('; ').replace(/^./, (c) => c.toUpperCase()))}.</p>`);
  const a = accesoFav(l);
  if (a) out.push(`<p><strong>Acceso propuesto en el ${escaparHtml(nom.replace('miembro superior ', 'brazo '))}:</strong> ${escaparHtml(a.texto)}.</p>`);
  return out;
}

/** Carlos (23-dic-2026): la conclusión de cada lado en texto llano (la escrita o el resumen), para el mapa de la hoja. */
export function conclusionesMapa(d: DatosMapa): { lado: LadoMapa; titulo: string; texto: string }[] {
  const porLado = !!regionMapa(d.region)?.porLado, lados = [...new Set(recorridoMapa(d.region, d.sistemas, !!d.fistula).map((p) => p.lado))];
  return lados.map((lado) => {
    const escrito = d.conclusion[lado]?.trim(), auto = resumenDeLado(d, lado);
    return { lado, titulo: porLado || lado !== 'U' ? nombreLado(d.region, lado) : '', texto: escrito || (auto.length ? `${auto.join('; ')}.` : 'Sin alteraciones.') };
  });
}

/** Los dos bloques «Mapa vascular»: hallazgos (por lado y etapa) e impresión (la conclusión de cada lado o un resumen). */
export function informeDeMapa(d: DatosMapa): { hallazgos: string; conclusion: string } {
  const m = new Medidas('mv'), pasos = recorridoMapa(d.region, d.sistemas, !!d.fistula), porLado = !!regionMapa(d.region)?.porLado;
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
      if (p.etapa.endsWith('-dia')) {
        const xs = diametrosAb(d).map((x) => `<li><strong>${escaparHtml(x.t)}</strong>: ${m.campo(x.r.cm, 'cm', `Diámetro · ${x.t}`, ['cm', 'mm'])}${x.r.grado === 'normal' ? '' : `, ${escaparHtml(x.r.texto.toLowerCase())}`}.</li>`);
        if (xs.length) h.push(`<p><em>${escaparHtml(p.t)} (mayor medido):</em></p><ul>${xs.join('')}</ul>`);
        continue;
      }
      if (p.etapa.endsWith('-fav')) { if (lado !== 'U') h.push(...bloqueFav(d, lado, p.t, m)); continue; }
      if (p.etapa.endsWith('-gim')) {
        const g = lado === 'U' ? null : gimCarotida(d.gim?.[lado]);
        if (g) h.push(`<p><em>${escaparHtml(p.t)}</em> de la carótida común: ${m.campo(g.mm, 'mm', `GIM · ${nombreLado(d.region, lado)}`, ['mm', 'cm'])}, ${escaparHtml(g.texto.charAt(0).toLowerCase() + g.texto.slice(1))}.</p>`);
        continue;
      }
      const hs = d.hallazgos.filter((x) => x.lado === lado && p.segmentos.includes(x.seg) && x.estado !== 'normal');
      const sistema = segmentoMapa(p.segmentos[0] ?? '')?.sistema ?? 'venoso';
      if (!hs.length) { h.push(`<p><em>${escaparHtml(p.t)}:</em> ${NORMAL_ETAPA[p.etapa] ?? NORMAL_ETAPA[sistema]}</p>`); continue; }
      h.push(`<p><em>${escaparHtml(p.t)}:</em></p><ul>${hs.map((x) => `<li>${frase(x, segmentoMapa(x.seg)!, m)}</li>`).join('')}</ul>`);
      const resto = p.segmentos.filter((k) => !hs.some((x) => x.seg === k)).length;
      if (resto && !segmentoMapa(p.segmentos[0] ?? '')?.multiple) h.push(`<p>Resto de los segmentos de la etapa sin alteraciones.</p>`);
    }
  }
  for (const x of conclusionesMapa(d)) c.push(x.titulo ? `<p><strong>${x.titulo}:</strong> ${escaparHtml(x.texto)}</p>` : `<p>${escaparHtml(x.texto)}</p>`);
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

/** Quita el bloque de una sección (deja lo demás como estaba). */
export function quitarBloque(html: string): string {
  return (html ?? '').trim().replace(BLOQUE, '').trim();
}

/**
 * «Pasar al informe»: el bloque del mapa va solo a los hallazgos. Carlos (23-dic-2026): la impresión diagnóstica la
 * decide el médico; la conclusión del mapa sale tenue junto al dibujo de la hoja. Si un pase anterior la había escrito
 * en la impresión, ese bloque se quita (lo demás que escribió el médico queda igual).
 */
export function ponerMapaEnInforme(t: TextosInforme, d: DatosMapa): TextosInforme {
  return { ...t, hallazgos: ponerBloque(t.hallazgos, informeDeMapa(d).hallazgos), conclusion: quitarBloque(t.conclusion) };
}
