import { imprimirDoc } from '../../../agenda/imprimir';
import { hojaIn } from './motor/hoja';
import type { Receta } from './motor/tipos';

/**
 * Imprime una lámina (la recién hecha o un collage guardado): solo la imagen, sin membrete, URL ni fecha del navegador
 * (@page con margen 0), en la hoja y orientación del collage. Sin receta (collages viejos) la orientación sale de la imagen.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function imprimirLamina(url: string, r: Pick<Receta, 'formato' | 'orientacion' | 'personalizado'> | null, ancho = 0, alto = 0) {
  let w = 8.5, h = 11;
  if (r) [w, h] = hojaIn(r);
  else if (ancho > alto) [w, h] = [11, 8.5];
  imprimirDoc(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Collage</title><style>@page{size:${w}in ${h}in;margin:0}
html,body{margin:0;padding:0;background:#fff}.hoja{width:${w}in;height:${h}in;box-sizing:border-box;padding:.2in;display:flex;align-items:center;justify-content:center;overflow:hidden}
.hoja img{max-width:100%;max-height:100%;object-fit:contain;display:block}</style></head><body><div class="hoja"><img alt="Collage" src="${esc(url)}"></div></body></html>`);
}
