import { useRef, useState } from 'react';
import { dims } from '../motor/lamina';
import { hojaIn } from '../motor/hoja';
import type { LibreItem } from '../motor/tipos';
import type { Collage } from '../useCollage';
import { caja, fijar, type Hoja } from './calc';

/**
 * Estado del Layout libre que comparten la capa y la barra: selección (varias con Mayús), cuadrícula, deshacer /
 * rehacer (50 pasos) y la hoja en mm (para mostrar posición y tamaño). Cada cambio pasa por `aplicar`, que guarda el
 * paso anterior en el historial.
 */
const PASOS = 50;
export function useLibre(c: Collage) {
  const [sel, setSel] = useState<number[]>([]), [cuadricula, setCuadricula] = useState(false), [, setVuelta] = useState(0);
  const hist = useRef<LibreItem[][]>([]), futuro = useRef<LibreItem[][]>([]);
  const { W, H } = dims(c.r), hoja: Hoja = { W, H, ar: c.ar }, [inW, inH] = hojaIn(c.r), mm = { W: inW * 25.4, H: inH * 25.4 };
  const l = c.r.libre ?? [];
  const guardar = () => { hist.current = [...hist.current.slice(-(PASOS - 1)), l.map((x) => ({ ...x }))]; futuro.current = []; setVuelta((v) => v + 1); };
  const aplicar = (fn: (l: LibreItem[]) => LibreItem[], conHist = true) => { if (conHist) guardar(); c.ponerLibre(fn(l).map((x) => fijar(x, hoja))); };
  const deshacer = () => { const p = hist.current.pop(); if (!p) return; futuro.current.push(l.map((x) => ({ ...x }))); c.ponerLibre(p); setVuelta((v) => v + 1); };
  const rehacer = () => { const p = futuro.current.pop(); if (!p) return; hist.current.push(l.map((x) => ({ ...x }))); c.ponerLibre(p); setVuelta((v) => v + 1); };
  const cajaDe = (id: number) => { const x = l.find((y) => y.id === id); return x ? caja(x, hoja) : null; };
  return { l, sel, setSel, cuadricula, setCuadricula, hoja, mm, aplicar, guardar, deshacer, rehacer, puedeDeshacer: hist.current.length > 0, puedeRehacer: futuro.current.length > 0, cajaDe };
}
export type Libre = ReturnType<typeof useLibre>;
