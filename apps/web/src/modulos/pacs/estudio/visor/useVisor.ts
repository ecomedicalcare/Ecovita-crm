import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Cuentas del visor (PacsVisor de pacs.js · RONDA 26): zoom = 1 es «imagen completa en el visor» (amplía hasta 4× las
 * pequeñas y reduce las grandes), zoom hacia un punto (rueda, pellizco, doble clic), arrastre que no deja perder la
 * imagen, 1:1, brillo/contraste/invertir y medir en píxeles de la imagen original. Se reajusta al cambiar el tamaño.
 */
export interface Estado { zoom: number; tx: number; ty: number; bri: number; con: number; inv: boolean }
const E0: Estado = { zoom: 1, tx: 0, ty: 0, bri: 100, con: 100, inv: false };
export type Punto = { x: number; y: number };

export function useVisor(stage: React.RefObject<HTMLDivElement | null>, nat: { w: number; h: number }) {
  const [e, setE] = useState<Estado>(E0);
  const ref = useRef(e); ref.current = e;
  const dims = useCallback(() => ({ W: stage.current?.clientWidth ?? 0, H: stage.current?.clientHeight ?? 0, w: nat.w, h: nat.h }), [stage, nat.w, nat.h]);
  const fit = useCallback((d = dims()) => (!d.w || !d.h || !d.W || !d.H ? 1 : Math.min(d.W / d.w, d.H / d.h, 4)), [dims]);
  const escala = useCallback((z = ref.current.zoom) => fit() * z, [fit]);
  /** Que la imagen no se pierda: si cabe se centra; si no, no deja bordes de más. */
  const limitar = useCallback((x: Estado, centrar = false): Estado => {
    const d = dims(), s = fit(d) * x.zoom, iw = d.w * s, ih = d.h * s;
    return { ...x, tx: centrar || iw <= d.W ? (d.W - iw) / 2 : Math.min(0, Math.max(d.W - iw, x.tx)), ty: centrar || ih <= d.H ? (d.H - ih) / 2 : Math.min(0, Math.max(d.H - ih, x.ty)) };
  }, [dims, fit]);
  const ajustar = useCallback(() => setE((x) => limitar({ ...x, zoom: 1 }, true)), [limitar]);
  const zoomA = useCallback((z: number, c?: Punto) => setE((x) => {
    const d = dims(); if (!d.w) return x;
    const p = c ?? { x: d.W / 2, y: d.H / 2 }, f = fit(d), s0 = f * x.zoom;
    const zoom = Math.min(Math.max(z, 0.5), Math.max(8 / f, 1.5)), s1 = f * zoom;
    return limitar({ ...x, zoom, tx: p.x - ((p.x - x.tx) * s1) / s0, ty: p.y - ((p.y - x.ty) * s1) / s0 });
  }), [dims, fit, limitar]);
  const mover = useCallback((tx: number, ty: number) => setE((x) => limitar({ ...x, tx, ty })), [limitar]);
  const filtro = useCallback((c: Partial<Pick<Estado, 'bri' | 'con' | 'inv'>>) => setE((x) => ({ ...x, ...c })), []);
  const restablecer = useCallback(() => setE(limitar(E0, true)), [limitar]);
  // Imagen nueva o cambio de tamaño del visor: se reacomoda sola
  useEffect(() => { setE(limitar(E0, true)); }, [nat.w, nat.h]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const st = stage.current; if (!st || !window.ResizeObserver) return;
    const ro = new ResizeObserver(() => setE((x) => limitar(x, Math.abs(x.zoom - 1) < 0.001)));
    ro.observe(st); return () => ro.disconnect();
  }, [stage, limitar]);
  /** De un punto del visor a píxeles de la imagen original (para medir). */
  const aImagen = (p: Punto): Punto => { const s = escala(); return { x: (p.x - ref.current.tx) / s, y: (p.y - ref.current.ty) / s }; };
  const aVisor = (p: Punto): Punto => { const s = escala(); return { x: ref.current.tx + p.x * s, y: ref.current.ty + p.y * s }; };
  return { e, escala, fit, ajustar, zoomA, mover, filtro, restablecer, aImagen, aVisor, ajustada: Math.abs(e.zoom - 1) < 0.001 };
}
