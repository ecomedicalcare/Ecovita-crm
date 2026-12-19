import type { OpcionesDibujo, PdfDoc, PlantillaDoc } from '@ecovita/shared';
import { urlArchivo, urlLogoPublico } from '@/lib/archivos';
import { paginarDocumento } from '@/kit/documento/paginar';
import { PAPEL, e, partesCuerpo } from '../pdf/cuerpo';
import { partesPie } from '../pdf/hoja';
import { alPapel, datosReceta, disenoReceta } from './base';
export { PIEZAS_RECETA, alPapel, datosReceta, disenoReceta } from './base';

/**
 * doc-3 (Carlos, 18-dic-2026): recetas, órdenes, referimientos e indicaciones con el motor de bloques. Un diseño común
 * para todos los tipos; cada tipo conserva su color, su símbolo y su título. Las piezas son las MISMAS de la hoja de
 * siempre (pdf/cuerpo.ts y pdf/hoja.ts), así el diseño de siempre se ve igual; el diseño decide dónde va cada una.
 * El papel lo manda «Reglas y papel» (carta, media carta o A5), no el diseño.
 */
const CSS_RECETA = `.hoja{font-family:'DejaVu Sans',Arial,Helvetica,sans-serif}
.hoja .agua{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:0}
.hoja .anulada{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%) rotate(-30deg);font-size:80px;font-weight:900;color:rgba(220,38,38,.14);letter-spacing:8px;pointer-events:none}
.doc-enc,.doc-cuerpo,.doc-pie{position:relative;z-index:1}.doc-pie{padding-top:6mm}
.doc-cols:has(>div>.doc-sis--firmas){align-items:end;gap:0}.doc-sis--qr{text-align:center}`;

export const logoDe = (d: PdfDoc, publico = false) => (d.cfg.logo && d.centro.logo ? (publico ? urlLogoPublico(d.centro.logo) : urlArchivo(d.centro.logo)) : null);

export function opcionesReceta(d: PdfDoc, vacio: OpcionesDibujo['vacio'] = 'blanco', publico = false): OpcionesDibujo {
  const logo = logoDe(d, publico), c = partesCuerpo(d, logo), pie = partesPie(d, PAPEL[d.cfg.formato][1]);
  const img = (r: string | null | undefined) => urlArchivo(r) ?? undefined;
  return {
    datos: datosReceta(d), vacio, titulo: `${d.T.titulo} ${d.numero}`, css: CSS_RECETA, aviso: c.aviso || undefined,
    piezas: { medico: c.medico, paciente: c.paciente, items: c.items, vigencia: c.vigencia, firmas: pie.firmas, qr: pie.qr, banda: pie.banda },
    imagenes: { logo: logo ?? undefined, firma: d.cfg.firma ? img(d.medico.firma) : undefined, sello: d.cfg.sello ? img(d.medico.sello) : undefined },
  };
}

/** La marca de agua y el «ANULADA» cruzado en cada hoja, como la hoja de siempre. */
export function marcas(html: string, d: PdfDoc, publico = false) {
  const logo = logoDe(d, publico), k = PAPEL[d.cfg.formato][1];
  const extra = `${logo && d.cfg.marca_agua ? `<img class="agua" src="${e(logo)}" alt="" style="width:${Math.round(120 * k)}mm;opacity:${d.cfg.marca_alpha}">` : ''}${d.estado === 'anulada' ? '<div class="anulada">ANULADA</div>' : ''}`;
  return extra ? html.replace(/(<section class="hoja"[^>]*>)/g, `$1${extra}`) : html;
}

/** Un documento con su diseño (el guardado, el que se pasa o el de siempre), repartido en las hojas que hagan falta. */
export async function dibujarReceta(d: PdfDoc, publico = false, diseno?: PlantillaDoc, vacio: OpcionesDibujo['vacio'] = 'blanco') {
  const r = await paginarDocumento(alPapel(diseno ?? d.diseno ?? disenoReceta(), d.cfg.formato), opcionesReceta(d, vacio, publico));
  return { ...r, html: marcas(r.html, d, publico) };
}
