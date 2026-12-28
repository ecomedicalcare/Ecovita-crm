import { useEffect, useRef } from 'react';
import { sinMovimiento } from './escena';
import { Espigas } from './espigas';
import { leerTraje, type Traje } from './traje';

/** Cuánto sale de la esfera, en radios. */
const ALCANCE = 2.6;
/**
 * eco-16 (Carlos, 28-dic-2026: «que las ondas se activen siempre en el icono fijo cuando muestra un mensaje») · Las puntas y los ecos de
 * la voz, alrededor de su botón mientras su mensaje está a la vista. Sigue a la esfera, que flota, y no estorba los toques.
 * Sin movimiento, no sale.
 */
export function OndasBoton({ boton }: { boton: () => HTMLElement | undefined }) {
  const lienzo = useRef<HTMLCanvasElement>(null), de = useRef(boton);
  de.current = boton;
  useEffect(() => {
    const cv = lienzo.current, ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    let espigas = new Espigas();
    const d = Math.min(2, devicePixelRatio || 1);
    let raf = 0, antes = 0, lado = 0, seg = 0, traje: Traje = leerTraje(cv), leido = 0;
    const cuadro = (t: number) => {
      raf = requestAnimationFrame(cuadro);
      const r = de.current()?.querySelector('.eco-orbe')?.getBoundingClientRect(), dt = Math.min(0.05, (t - antes) / 1000);
      antes = t;
      if (t - leido > 1000) { leido = t; traje = leerTraje(cv); }
      // Se puede aquietar con el mensaje a la vista: se limpia y no guarda ecos
      if (!r?.width || !traje.mov || sinMovimiento()) { espigas = new Espigas(); return ctx.clearRect(0, 0, lado, lado); }
      const R = r.width / 2, L = Math.ceil(R * ALCANCE * 2);
      if (L !== lado) { lado = L; cv.width = cv.height = L * d; ctx.setTransform(d, 0, 0, d, 0, 0); cv.style.width = cv.style.height = `${L}px`; }
      cv.style.translate = `${r.left + R - L / 2}px ${r.top + R - L / 2}px`;
      ctx.clearRect(0, 0, L, L);
      seg += dt * traje.mov;
      espigas.oir(true, seg);
      // Sobre la página clara, los tonos hondos: los de luz no se verían
      const [a, b] = document.documentElement.dataset.theme === 'dark' ? [traje.luz, traje.luz2] : [traje.hondo, traje.hondo2];
      espigas.pintar(ctx, L / 2, L / 2, R, t, dt * traje.mov, (alfa) => {
        const g = ctx.createLinearGradient(L / 2 - R, L / 2 - R, L / 2 + R, L / 2 + R);
        g.addColorStop(0, `rgba(${a.join(',')},${alfa})`); g.addColorStop(1, `rgba(${b.join(',')},${alfa})`);
        return g;
      }, true);
    };
    raf = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={lienzo} data-eco-ondas="" aria-hidden="true" className="eco-ondas pointer-events-none fixed top-0 left-0 print:hidden" />;
}
