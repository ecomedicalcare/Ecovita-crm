import type { Disposicion, Item, LibreItem, Receta } from './tipos';
import { marco } from './geometria';

/**
 * Layout libre (RONDA 38b del CRM): cada imagen tiene su recuadro en fracciones de la hoja, así sirve igual para la
 * vista previa y para la lámina final, y para cualquier tamaño u orientación de hoja. Con la proporción bloqueada el
 * recuadro sigue la forma de la imagen (se recalcula el alto con la hoja actual, conservando el centro); con
 * «Proporción libre» la imagen lo cubre recortando lo mínimo y nunca se estira.
 */
export function disponerLibre(r: Receta, ids: number[], ars: number[], W: number, H: number): Disposicion {
  const porId = new Map((r.libre ?? []).map((x) => [x.id, x]));
  const items: Item[] = [];
  ids.forEach((id, i) => {
    const x = porId.get(id); if (!x) return;
    const a = ars[i] ?? 4 / 3, w = x.w * W, h = x.libre ? x.h * H : w / a, cy = (x.y + x.h / 2) * H;
    const caja = { x: x.x * W, y: x.libre ? x.y * H : cy - h / 2, w, h };
    items.push({ i, id, n: i, tipo: 'normal', cubrir: x.libre, f: x.libre ? caja : marco(a, caja, false) });
  });
  items.sort((a, b) => (porId.get(a.id)?.z ?? 0) - (porId.get(b.id)?.z ?? 0));
  return { items };
}

/** Recuadros de una disposición (lo que se ve ahora) para entrar al Layout libre sin que nada se mueva. */
export const desdeDisposicion = (d: Disposicion, W: number, H: number, rellenar: boolean): LibreItem[] =>
  d.items.map((it, z) => ({ id: it.id, x: it.f.x / W, y: it.f.y / H, w: it.f.w / W, h: it.f.h / H, z, libre: rellenar }));

/** Las imágenes nuevas entran al centro (algo corridas para no taparse) y se quitan las que ya no están. */
export function completar(l: LibreItem[], ids: number[], ar: (id: number) => number, W: number, H: number): LibreItem[] {
  const out = l.filter((x) => ids.includes(x.id));
  let z = out.reduce((m, x) => Math.max(m, x.z), -1), n = 0;
  for (const id of ids) {
    if (out.some((x) => x.id === id)) continue;
    const a = ar(id), w = Math.min(0.42, (0.42 * H * a) / W), h = (w * W) / a / H, d = (n++ % 5) * 0.03;
    out.push({ id, x: (1 - w) / 2 + d, y: (1 - h) / 2 + d, w, h, z: ++z, libre: false });
  }
  return out;
}
/** Alto (en fracción) que corresponde a un ancho con la proporción de la imagen en la hoja actual. */
export const altoProp = (w: number, a: number, W: number, H: number) => (w * W) / a / H;
