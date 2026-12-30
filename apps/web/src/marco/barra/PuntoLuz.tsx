import { useEffect, useRef } from 'react';
import { EVENTO_TELON, telonActivo } from '@/lib/telon';
import { EVENTO_LUZ } from '../entrada';

/**
 * El punto de luz de la marca Ecognia en el menú abierto. Con el menú colapsado el punto está sobre la E; al abrirse
 * (y al entrar al sistema) viaja como un destello fugaz hasta la «i»: sale de la E, recorre un arco con su estela,
 * destella al llegar y queda latiendo suave. Posiciones en unidades del logo (viewBox 0 12 159 46: incluye la cola de la «g»).
 * Con «reducir movimiento» o Movimiento apagado solo aparece en su lugar.
 * Al entrar con el telón puesto, el viaje espera a que el telón termine de abrirse; en el menú, al llegar a la «i» avisa
 * («eco:luz») para que salga el pulso neuronal de entrada (marco/entrada.ts).
 */
const VB = { x: 0, y: 12, w: 159, h: 46 };
const DESDE = { x: 36.5, y: 18.5 };   // donde queda el punto sobre la E
const HASTA = { x: 124.6, y: 19.0 };  // el punto de la «i»
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';

export function PuntoLuz({ abierto }: { abierto: boolean }) {
  const caja = useRef<HTMLSpanElement>(null);
  const antes = useRef<boolean | null>(null);

  useEffect(() => {
    const c = caja.current;
    if (!c) return;
    const primera = antes.current === null;
    const viene = antes.current === false || primera;
    antes.current = abierto;
    // Menú colapsado que se despliega al pasar el puntero: el destello sale también
    const sb = c.closest('.crm-sidebar');
    const alEntrar = () => lanzar(c, false);
    if (!abierto) { sb?.addEventListener('mouseenter', alEntrar); return () => sb?.removeEventListener('mouseenter', alEntrar); }
    if (!viene) return undefined;
    if (primera && telonActivo()) {
      const al = () => lanzar(c, false, true);
      window.addEventListener(EVENTO_TELON, al, { once: true });
      return () => window.removeEventListener(EVENTO_TELON, al);
    }
    lanzar(c, primera, primera);
    return undefined;
  }, [abierto]);

  return (
    <span ref={caja} className="eco-luz" aria-hidden="true">
      <i className="eco-luz__estela" /><i className="eco-luz__destello" /><i className="eco-luz__punto" style={pos(1)} />
    </span>
  );
}

/** Posición en la caja del logo (container units: no depende de cuándo se mida ni del ancho del menú). */
const pos = (f: number, alto = 0.42) => {
  const x = DESDE.x + (HASTA.x - DESDE.x) * f, y = DESDE.y + (HASTA.y - DESDE.y) * f;
  const sube = alto * 100 * 4 * f * (1 - f); // arco por encima de las letras
  return { left: `${((x - VB.x) / VB.w) * 100}cqw`, top: `calc(50cqh + ${((y - (VB.y + VB.h / 2)) / VB.w) * 100}cqw - ${sube}cqh)` };
};

/**
 * Las animaciones del último viaje, para cancelarlas sin `getAnimations()`: esa llamada obliga al navegador a recalcular
 * los estilos de toda la página justo cuando el menú cambia de ancho (en el Dashboard costaba ~90 ms; 28-dic-2026).
 */
const viajes = new WeakMap<HTMLElement, Animation[]>();

function lanzar(c: HTMLElement, primera: boolean, entrada = false) {
  const punto = c.querySelector<HTMLElement>('.eco-luz__punto')!;
  const estela = c.querySelector<HTMLElement>('.eco-luz__estela')!;
  const destello = c.querySelector<HTMLElement>('.eco-luz__destello')!;
  viajes.get(c)?.forEach((x) => x.cancel());
  viajes.delete(c);
  const fin = pos(1);
  punto.style.left = fin.left; punto.style.top = fin.top; destello.style.left = fin.left; destello.style.top = fin.top;
  if (quieto()) { punto.style.opacity = '1'; return; }
  const espera = primera ? 900 : entrada ? 120 : 180; // sin aviso del telón, se espera a que se abra
  const pasos = [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1];
  const ease = 'cubic-bezier(.55, 0, .25, 1)';
  const a1 = punto.animate(pasos.map((f) => ({ ...pos(f), opacity: f === 0 ? 0 : 1, transform: `scale(${f < 1 ? 1.35 - f * 0.35 : 1})`, offset: f })), { duration: 420, delay: espera, easing: ease, fill: 'both' });
  const a2 = estela.animate(pasos.map((f) => ({ ...pos(Math.max(0, f - 0.14)), opacity: f === 0 || f === 1 ? 0 : 0.95 - f * 0.5, offset: f })), { duration: 420, delay: espera, easing: ease, fill: 'both' });
  const a3 = destello.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.7)', offset: 0.35 }, { opacity: 0, transform: 'scale(2.8)' }],
    { duration: 360, delay: espera + 380, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
  viajes.set(c, [a1, a2, a3]);
  // Al entrar al sistema, la llegada a la «i» del menú dispara el pulso neuronal
  if (entrada && c.closest('.crm-sidebar')) window.setTimeout(() => { const r = destello.getBoundingClientRect(); window.dispatchEvent(new CustomEvent(EVENTO_LUZ, { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2 } })); }, espera + 400);
}
