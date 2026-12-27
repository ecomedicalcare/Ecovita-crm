import { sinMovimiento } from '@/kit/formato';

/**
 * Salto líquido del rail del menú (ui-marco-1 S4, Carlos 16-dic-2026): el mismo efecto de PestanasGoo
 * (`kit/goo/movimiento.ts › estirar`), pero en vertical. La pastilla se estira del ítem de antes al nuevo, se encoge un
 * poco a lo ancho, se pasa del destino y rebota; dos gotas saltan en arco a los lados. Mismos tiempos (480–760 ms según
 * la distancia) y curvas. Sin movimiento (o sin Web Animations), no anima: la pastilla ya está en su sitio.
 */
export type CajaRail = { top: number; left: number; width: number; height: number };

const vivas = new WeakMap<HTMLElement, Animation[]>();

export function saltarRail(cuerpo: HTMLElement, gotas: HTMLElement[], a: CajaRail, b: CajaRail) {
  vivas.get(cuerpo)?.forEach((x) => x.cancel());
  if (sinMovimiento() || !cuerpo.animate || Math.abs(a.top - b.top) < 2) return;
  // La estela se queda cerca del destino (hasta 3 ítems hacia el de antes): en un menú largo, estirarla de punta a punta
  // tapaba media lista con un bloque de color.
  const largo = b.height * 3;
  const arriba = b.top > a.top ? Math.max(Math.min(a.top, b.top), b.top + b.height - largo) : b.top;
  const abajo = b.top > a.top ? b.top + b.height : Math.min(Math.max(a.top + a.height, b.top + b.height), b.top + largo);
  const dur = Math.min(760, 480 + Math.abs(b.top - a.top) * 0.35);
  const anims = [
    cuerpo.animate(
      [
        { translate: `${a.left}px ${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, offset: 0 },
        { translate: `${b.left + b.width * 0.07}px ${arriba}px`, width: `${b.width * 0.86}px`, height: `${abajo - arriba}px`, offset: 0.46, easing: 'cubic-bezier(.3,1.3,.5,1)' },
        { translate: `${b.left - b.width * 0.025}px ${b.top - b.height * 0.035}px`, width: `${b.width * 1.05}px`, height: `${b.height * 1.07}px`, offset: 0.78 },
        { translate: `${b.left}px ${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, offset: 1 },
      ],
      { duration: dur, easing: 'cubic-bezier(.45,0,.2,1)' },
    ),
  ];
  const d = Math.round(b.height * 0.5);
  const x0 = b.left + b.width / 2 - d / 2;
  const yA = a.top + a.height / 2 - d / 2;
  const yB = b.top + b.height / 2 - d / 2;
  const dir = b.top > a.top ? 1 : -1;
  gotas.slice(0, 2).forEach((el, i) => {
    el.style.width = el.style.height = `${d}px`;
    const bote = (i === 0 ? -1 : 1) * (b.width * (0.18 + i * 0.06));
    const mitad = yA + (yB - yA) * (i === 0 ? 0.55 : 0.72);
    anims.push(
      el.animate(
        [
          { translate: `${x0}px ${yA}px`, scale: '0', opacity: 0, offset: 0 },
          { translate: `${x0}px ${yA + dir * 6}px`, scale: '.9', opacity: 1, offset: 0.14 },
          { translate: `${x0 + bote}px ${mitad}px`, scale: i === 0 ? '1' : '.8', opacity: 1, offset: 0.55 },
          { translate: `${x0}px ${yB}px`, scale: '.55', opacity: 1, offset: 0.9 },
          { translate: `${x0}px ${yB}px`, scale: '0', opacity: 0, offset: 1 },
        ],
        { duration: dur + 80 + i * 60, delay: 40 + i * 70, easing: 'cubic-bezier(.4,0,.25,1)', fill: 'both' },
      ),
    );
  });
  vivas.set(cuerpo, anims);
}
