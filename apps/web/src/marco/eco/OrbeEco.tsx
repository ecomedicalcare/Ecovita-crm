import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { sinMovimiento } from './escena';
import { Esfera, type ModoEsfera } from './esfera';
import { leerTraje } from './traje';

/** Lado del lienzo y radio de la esfera, en px. El de la muestra sobra por arriba y por abajo: así las ondas de la voz no se cortan a los lados. */
const MEDIDAS = { chica: [40, 13, 'size-10 rounded-full'], muestra: [384, 72, '-my-16 size-96'] } as const;
/**
 * La esfera fuera de la pantalla de Eco: la que acompaña un recorrido y la muestra de Configuraciones. Se mueve mientras habla.
 * `traje` cambia cuando cambia lo elegido, para volver a vestirla.
 */
export function OrbeEco({ modo, medida = 'chica', traje }: { modo: ModoEsfera; medida?: keyof typeof MEDIDAS; traje?: string }) {
  const lienzo = useRef<HTMLCanvasElement>(null), esfera = useRef<Esfera | null>(null), pintar = useRef<() => void>(() => undefined);
  const [lado, radio, clase] = MEDIDAS[medida];
  useEffect(() => {
    const cv = lienzo.current, ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const d = Math.min(2, devicePixelRatio || 1), e = new Esfera(ctx, sinMovimiento, leerTraje(cv));
    cv.width = cv.height = lado * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    esfera.current = e;
    let raf = 0;
    const cuadro = (t: number) => {
      ctx.clearRect(0, 0, lado, lado);
      e.cuadro(t);
      if (!e.quieto()) raf = requestAnimationFrame(cuadro);
    };
    pintar.current = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(cuadro); };
    pintar.current();
    return () => { cancelAnimationFrame(raf); esfera.current = null; };
  }, [lado]);
  useEffect(() => {
    const e = esfera.current, t = lienzo.current && leerTraje(lienzo.current);
    if (!e || !t) return;
    e.vestir(t);
    // La que acompaña un recorrido no cabe más grande
    e.ir({ x: lado / 2, y: lado / 2, r: medida === 'chica' ? radio : radio * t.tam }, true);
    pintar.current();
  }, [traje, lado, radio, medida]);
  useEffect(() => { if (esfera.current) esfera.current.modo = modo; pintar.current(); }, [modo]);
  return <canvas ref={lienzo} aria-hidden="true" className={cn('flex-none', clase)} />;
}
