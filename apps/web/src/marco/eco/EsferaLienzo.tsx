import { useEffect, useRef } from 'react';
import { sinMovimiento } from './escena';
import { Esfera } from './esfera';
import { DE_ORBE } from './vuelo';
import { leerTraje } from './traje';

/** En un icono basta con 30 cuadros por segundo. */
const CADA_MS = 32;
/**
 * eco-17 (Carlos, 28-dic-2026: «que el icono sea igual en todos lados») · La misma esfera de la pantalla de Eco y de los recorridos,
 * dentro de un icono `.eco-orbe`, a su tamaño. Descansa cuando no se ve. `quieta`: una muestra que no se mueve; `clave` cambia cuando cambia lo que enseña.
 */
export function EsferaLienzo({ quieta = false, clave }: { quieta?: boolean; clave?: string }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = lienzo.current, ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const parada = () => quieta || sinMovimiento(), e = new Esfera(ctx, parada, leerTraje(cv)), d = Math.min(3, Math.max(2, devicePixelRatio || 1));
    // El brillo se apaga antes del borde del lienzo (1 / DE_ORBE ≈ 1,16 radios): así no queda un disco detrás del icono
    e.halo = 1.1;
    let ve = true, lado = 0, raf = 0, antes = 0, leido = 0, traje = leerTraje(cv), pintado = '';
    const cuadro = (t: number) => {
      raf = requestAnimationFrame(cuadro);
      if (!ve || t - antes < (e.quieto() && pintado ? 500 : CADA_MS) || document.hidden || !lado || ('ecoFuera' in document.documentElement.dataset && cv.closest('.eco-boton'))) return;
      antes = t;
      if (t - leido > 1000) { leido = t; traje = leerTraje(cv); e.vestir(traje); }
      // Quieta se pinta una vez, y otra si cambia de traje o de tamaño
      const como = e.quieto() ? JSON.stringify([lado, traje]) : '';
      if (como && como === pintado) return;
      pintado = como;
      const l = { x: lado / 2, y: lado / 2, r: (lado / 2) * DE_ORBE };
      ctx.clearRect(0, 0, lado, lado);
      e.ir(l, true);
      e.cuadro(t);
    };
    const ro = new ResizeObserver(() => {
      lado = cv.clientWidth; pintado = '';
      cv.width = cv.height = lado * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    });
    ro.observe(cv);
    const io = new IntersectionObserver(([x]) => { ve = !!x?.isIntersecting; });
    io.observe(cv);
    raf = requestAnimationFrame(cuadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [quieta, clave]);
  return <canvas ref={lienzo} data-eco-red="" className="absolute inset-0 size-full rounded-full" />;
}
