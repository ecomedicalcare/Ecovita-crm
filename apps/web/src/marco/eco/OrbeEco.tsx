import { useEffect, useRef } from 'react';
import { sinMovimiento } from './escena';
import { Esfera, type ModoEsfera } from './esfera';

const LADO = 40;
/** La esfera chica que acompaña un recorrido: la misma de la pantalla de Eco, se mueve mientras habla. */
export function OrbeEco({ modo }: { modo: ModoEsfera }) {
  const lienzo = useRef<HTMLCanvasElement>(null), esfera = useRef<Esfera | null>(null);
  useEffect(() => {
    const cv = lienzo.current, ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const d = Math.min(2, devicePixelRatio || 1), e = new Esfera(ctx, sinMovimiento);
    cv.width = cv.height = LADO * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    e.ir({ x: LADO / 2, y: LADO / 2, r: 13 }, true);
    esfera.current = e;
    let raf = requestAnimationFrame(function cuadro(t) {
      ctx.clearRect(0, 0, LADO, LADO);
      e.cuadro(t);
      if (!sinMovimiento()) raf = requestAnimationFrame(cuadro);
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => { if (esfera.current) esfera.current.modo = modo; }, [modo]);
  return <canvas ref={lienzo} aria-hidden="true" className="size-10 flex-none rounded-full" />;
}
