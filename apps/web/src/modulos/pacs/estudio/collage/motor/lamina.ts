import type { Disposicion, Item, Receta } from './tipos';
import { CELDA0 } from './tipos';
import { capacidad, hojaIn } from './hoja';
import { disponer } from './estilos';
import { dibujar, type Fuente } from './dibujar';
import { aArchivo, crearFuente, kNativo, tamanoFinal } from './calidad';

/**
 * Una lámina del collage: disposición + dibujo. La vista previa y la lámina final usan la MISMA geometría (lado
 * largo de diseño = 1000 puntos); solo cambia la escala. Las páginas se arman con la capacidad por hoja del estilo.
 */
export const BASE = 1000;
export type Imgs = Map<number, HTMLImageElement | ImageBitmap>;
export interface Info { numero: string; modalidad: string; tipo: string; nombres: Map<number, string>; fechas: Map<number, string>; lado?: string; dias?: Map<number, string> }
/** pl-pacs2: el rótulo de una imagen (número, lado del estudio y fecha, lo que esté encendido). */
export const rotulo = (r: Receta, info: Info) => (it: Item, n: number) =>
  [r.numerar ? String(n) : '', r.rotLado ? info.lado ?? '' : '', r.rotFecha ? (info.dias ?? info.fechas).get(it.id) ?? '' : ''].filter(Boolean).join(' · ');

export function dims(r: Receta, lado = BASE): { W: number; H: number } {
  const [w, h] = hojaIn(r), a = w / h;
  return a >= 1 ? { W: lado, H: Math.round(lado / a) } : { W: Math.round(lado * a), H: lado };
}
export const paginas = (r: Receta, ids: number[]) => { const cap = capacidad(r.estilo, r); return Array.from({ length: Math.max(1, Math.ceil(ids.length / cap)) }, (_, p) => ids.slice(p * cap, p * cap + cap)); };
const ar = (img: { width: number; height: number }, rot: number) => { const a = img.width && img.height ? img.width / img.height : 4 / 3; return rot % 180 ? 1 / a : a; };

/** Textos de la hoja de contacto y de la pila (N.º, nombre, modalidad, fecha). */
export function textos(r: Receta, info: Info, desde: number) {
  return (it: Item) => {
    const c = r.contacto, l1: string[] = [], l2: string[] = [];
    if (r.estilo !== 'contacto') { const nm = info.nombres.get(it.id); return [`${it.n + 1 + desde}${nm ? ` · ${nm}` : ''}`]; }
    if (c.num) l1.push(String(it.n + 1 + desde));
    if (c.nombre && info.nombres.get(it.id)) l1.push(info.nombres.get(it.id)!);
    if (c.modalidad && info.modalidad) l2.push(info.modalidad);
    if (c.fecha && info.fechas.get(it.id)) l2.push(info.fechas.get(it.id)!);
    return [l1.join(' · '), l2.join(' · ')].filter(Boolean);
  };
}

export function disposicion(r: Receta, ids: number[], imgs: Imgs, W: number, H: number, info: Info, desde: number): Disposicion {
  const presentes = ids.filter((id) => imgs.has(id));
  const ars = presentes.map((id) => ar(imgs.get(id)!, (r.celdas[String(id)] ?? CELDA0).rot));
  const lineas = r.estilo === 'contacto' && presentes.length ? textos(r, info, desde)({ i: 0, id: presentes[0]!, n: 0, f: { x: 0, y: 0, w: 0, h: 0 }, tipo: 'contacto', cubrir: false }).length : 0;
  return disponer({ ids: presentes, ars, W, H, k: Math.max(W, H) / BASE, r, lineas });
}

/** Dibuja la página en un canvas al tamaño dado (vista previa). Devuelve la disposición (la usa la capa interactiva). */
export function pintar(cv: HTMLCanvasElement, r: Receta, ids: number[], imgs: Imgs, info: Info, desde: number, lado: number, fuente: Fuente): Disposicion {
  const { W, H } = dims(r, lado);
  cv.width = W; cv.height = H;
  const d = disposicion(r, ids, imgs, W, H, info, desde);
  dibujar({ ctx: cv.getContext('2d')!, W, H, k: Math.max(W, H) / BASE, r, imgs, fuente, textos: textos(r, info, desde), rotulo: rotulo(r, info), cabecera: cabecera(r, info, d.items.length) }, d, desde);
  return d;
}
const cabecera = (r: Receta, info: Info, n: number): [string, string, string] =>
  [`Hoja de contacto · ${info.numero}`, [r.contacto.modalidad ? info.modalidad : '', info.tipo].filter(Boolean).join(' · '), `${new Date().toLocaleDateString('es-DO')} · ${n} imágenes`];

/** Lámina final de una página: tamaño por la calidad elegida (nativa por defecto) y reescalado de alta calidad. */
export async function exportar(r: Receta, ids: number[], imgs: Imgs, info: Info, desde: number): Promise<{ blob: Blob; W: number; H: number }> {
  const b = dims(r), base = disposicion(r, ids, imgs, b.W, b.H, info, desde);
  const kB = Math.max(b.W, b.H) / BASE, kN = kNativo(base, imgs as Map<number, HTMLImageElement>, r, kB);
  const { W, H } = tamanoFinal(r, hojaIn(r), b.W, b.H, kN, kB);
  const cv = document.createElement('canvas'), fuente = crearFuente(ids.length * 2 + 4);
  cv.width = W; cv.height = H;
  const d = disposicion(r, ids, imgs, W, H, info, desde);
  dibujar({ ctx: cv.getContext('2d')!, W, H, k: Math.max(W, H) / BASE, r, imgs, fuente, textos: textos(r, info, desde), rotulo: rotulo(r, info), cabecera: cabecera(r, info, d.items.length) }, d, desde);
  const blob = await aArchivo(cv);
  fuente.vaciar(); cv.width = cv.height = 0;
  return { blob, W, H };
}
