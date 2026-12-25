/**
 * doc-2: varias hojas solas. El navegador dibuja el documento, mide dónde termina cada bloque del cuerpo y aquí se
 * decide dónde abrir hoja nueva (con el mismo encabezado y pie). Es puro para poder probarlo sin navegador.
 */
import type { Bloque, PiezaSistema, PlantillaDoc } from './documento-bloques.js';

/** Lo medido de una hoja: el alto útil del cuerpo y, por bloque, su posición en el cuerpo y dónde empieza y termina. */
export type MedidaHoja = { alto: number; bloques: { i: number; arriba: number; abajo: number }[] };

/** Posiciones del cuerpo antes de las que hay que abrir hoja. Un bloque más alto que la hoja se queda solo en la suya. */
export function cortesPorMedida(hojas: MedidaHoja[], holgura = 0.5): number[] {
  const cortes: number[] = [];
  for (const h of hojas) {
    let base = 0, enHoja = 0;
    for (const b of h.bloques) {
      if (enHoja > 0 && b.abajo - base > h.alto + holgura) { cortes.push(b.i); base = b.arriba; enHoja = 0; }
      enHoja++;
    }
  }
  return cortes;
}

/** Pone un «Salto de página» antes de cada posición de `cortes`. */
export function insertarCortes(pl: PlantillaDoc, cortes: number[]): PlantillaDoc {
  if (!cortes.length) return pl;
  const set = new Set(cortes), cuerpo: Bloque[] = [];
  pl.cuerpo.forEach((b, i) => { if (set.has(i) && i > 0) cuerpo.push({ tipo: 'salto' }); cuerpo.push(b); });
  return { ...pl, cuerpo };
}

/** Una pieza del cuerpo que llega en partes (un texto largo, línea por línea) se vuelve un bloque por parte. */
export function expandirPiezas(pl: PlantillaDoc, piezas: Partial<Record<PiezaSistema, string | string[]>> = {}): PlantillaDoc {
  const cuerpo = pl.cuerpo.flatMap((b): Bloque[] => {
    const v = b.tipo === 'sistema' && b.parte === undefined ? piezas[b.pieza] : undefined;
    return b.tipo === 'sistema' && Array.isArray(v) && v.length > 1 ? v.map((_, parte) => ({ tipo: 'sistema', pieza: b.pieza, parte })) : [b];
  });
  return cuerpo.length === pl.cuerpo.length ? pl : { ...pl, cuerpo };
}
