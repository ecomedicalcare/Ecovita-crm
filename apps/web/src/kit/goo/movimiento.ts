import { sinMovimiento } from '../formato';

/**
 * Geometría y animaciones de las pestañas líquidas: traducción directa de CK.Goo (crm-kit.js):
 * posicionar la pastilla, la gota que «busca» la pestaña bajo el mouse, el estirado con rebote y gotas,
 * y el revelado circular del panel nuevo. Mismos tiempos, curvas y proporciones que el CRM.
 */
export type Caja = { x: number; w: number; y: number; h: number };

export interface Piezas {
  bar: HTMLElement;
  nav: HTMLElement;
  layer: HTMLElement;
  pill: HTMLElement;
  drops: HTMLElement[];
  /** `url(#id)` del filtro: se pone solo mientras la pastilla o la gota se mueven (en todos los equipos). */
  filtro?: string;
}

/**
 * Versión táctil (Carlos, 27-dic-2026: «mejorarlo, no quitarlo»): el mismo efecto líquido, más corto y más liviano.
 * El filtro solo trabaja mientras la pastilla viaja (quieta se ve igual sin él), una sola gota y el panel entra con un
 * fundido corto en vez del recorte circular. Antes el toque tardaba 272–776 ms en asentarse; ahora ~300–420 ms.
 */
export const tactil = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * Filtro solo en movimiento, también con mouse (Carlos, 28-dic-2026: «el Dashboard se siente pesado»). Un filtro SVG
 * puesto todo el tiempo lo vuelve a calcular el navegador en CADA cuadro que pinta la pantalla (la red neuronal del
 * fondo, el punto «en vivo», la esfera de Eco): con las 3 barras de pestañas del Dashboard el reposo bajaba a 43–48
 * cuadros por segundo. Quieta, la pastilla se ve igual sin él; se enciende al estirarse o al asomarse la gota.
 */
const RESTO_GOTA_MS = 400;

export function crearMovimiento({ bar, nav, layer, pill, drops, filtro }: Piezas) {
  const toque = tactil();
  const hoverDrop = drops[2] ?? null;
  let animando = false;
  let anim: Animation[] | null = null;
  const plano = () => bar.classList.contains('is-plain');
  let asomada = false, relojFiltro = 0;
  const encender = () => { window.clearTimeout(relojFiltro); if (filtro) layer.style.filter = filtro; };
  const apagar = (ms = 0) => {
    window.clearTimeout(relojFiltro);
    relojFiltro = window.setTimeout(() => { if (!animando && !asomada) layer.style.filter = ''; }, ms);
  };

  const caja = (t: HTMLElement): Caja => {
    const n = nav.getBoundingClientRect();
    const r = t.getBoundingClientRect();
    // Dentro de un modal que entra con zoom, la caja sale escalada y la pastilla quedaba más corta que la pestaña
    // (Personalizar, Carlos 12-dic-2026): se lleva a la medida real con la escala del momento
    const s = nav.offsetWidth ? n.width / nav.offsetWidth || 1 : 1;
    return { x: (r.left - n.left) / s + nav.scrollLeft, w: r.width / s, y: (r.top - n.top) / s + nav.scrollTop, h: r.height / s };
  };

  const posicionar = (t: HTMLElement | null | undefined) => {
    if (!t || !t.offsetWidth) return;
    // Se suelta primero (0) y luego se mide: si no, la capa se medía a sí misma y no se encogía (RONDA 18 del CRM)
    layer.style.width = '0px';
    layer.style.width = `${nav.scrollWidth}px`;
    layer.style.height = `${nav.clientHeight}px`;
    if (animando) return;
    const c = caja(t);
    pill.style.width = `${c.w}px`;
    pill.style.height = `${c.h}px`;
    pill.style.transform = `translate(${c.x}px, ${c.y}px)`;
    drops.forEach((d) => (d.style.width = d.style.height = `${Math.round(c.h * 0.5)}px`));
    bar.style.setProperty('--goo-act', getComputedStyle(t).getPropertyValue('--tc') || '');
  };

  const centrar = (t: HTMLElement) => {
    if (nav.scrollWidth <= nav.clientWidth) return;
    const c = caja(t);
    nav.scrollTo({ left: Math.max(0, c.x - (nav.clientWidth - c.w) / 2), behavior: sinMovimiento() ? 'auto' : 'smooth' });
  };

  /** Gota que se asoma hacia la pestaña bajo el mouse o con foco. */
  const buscar = (t: HTMLElement, a: HTMLElement | null | undefined) => {
    if (sinMovimiento() || animando || !hoverDrop || !a || t === a || plano()) return;
    const c = caja(t);
    const A = caja(a);
    const d = Math.round(c.h * 0.5);
    const der = c.x > A.x;
    asomada = true;
    encender();
    hoverDrop.style.transition = 'none';
    hoverDrop.style.opacity = '1';
    hoverDrop.style.transform = `translate(${der ? A.x + A.w - d : A.x}px, ${c.y + (c.h - d) / 2}px) scale(.7)`;
    void hoverDrop.offsetWidth;
    hoverDrop.style.transition = 'transform .45s cubic-bezier(.22,1.4,.36,1), opacity .2s';
    const dist = Math.min(Math.abs(c.x + c.w / 2 - (A.x + A.w / 2)), A.w * 0.5 + 70);
    const x1 = der ? A.x + A.w - d + Math.min(dist - A.w / 2, 46) : A.x - Math.min(dist - A.w / 2, 46);
    hoverDrop.style.transform = `translate(${x1}px, ${c.y + (c.h - d) / 2}px) scale(.9)`;
  };

  const soltar = (a: HTMLElement | null | undefined) => {
    if (!hoverDrop || !a) return;
    const c = caja(a);
    const d = Math.round(c.h * 0.5);
    hoverDrop.style.transition = 'transform .35s cubic-bezier(.4,0,.2,1), opacity .25s';
    hoverDrop.style.transform = `translate(${c.x + c.w / 2 - d / 2}px, ${c.y + (c.h - d) / 2}px) scale(.2)`;
    hoverDrop.style.opacity = '0';
    asomada = false;
    apagar(RESTO_GOTA_MS);
  };

  /** Estira la pastilla de `a` a `b` con rebote y dos gotas que saltan. */
  const estirar = (a: Caja, b: Caja, alTerminar: () => void) => {
    if (sinMovimiento() || plano() || !pill.animate) {
      alTerminar();
      return;
    }
    animando = true;
    // Sin sus avisos: el «cancel» llega después y apagaba el estado (y el filtro) de la animación nueva
    anim?.forEach((x) => { x.onfinish = x.oncancel = null; x.cancel(); });
    const izq = Math.min(a.x, b.x);
    const der = Math.max(a.x + a.w, b.x + b.w);
    const dir = b.x > a.x ? 1 : -1;
    const yy = b.y;
    // Con mouse y con el dedo, el mismo tope corto (mov-7, MOT-7): el efecto líquido se conserva, sin hacer esperar
    const dur = Math.min(toque ? 420 : 380, 280 + Math.abs(b.x - a.x) * 0.2);
    encender();
    pill.style.width = `${b.w}px`;
    pill.style.height = `${b.h}px`;
    pill.style.transform = `translate(${b.x}px, ${yy}px)`;
    const cuerpo = pill.animate(
      [
        { width: `${a.w}px`, height: `${a.h}px`, transform: `translate(${a.x}px, ${yy}px)`, offset: 0 },
        { width: `${der - izq}px`, height: `${a.h * 0.86}px`, transform: `translate(${izq}px, ${yy + a.h * 0.07}px)`, offset: 0.46, easing: 'cubic-bezier(.3,1.3,.5,1)' },
        { width: `${b.w * 1.05}px`, height: `${b.h * 1.07}px`, transform: `translate(${b.x - b.w * 0.025}px, ${yy - b.h * 0.035}px)`, offset: 0.78 },
        { width: `${b.w}px`, height: `${b.h}px`, transform: `translate(${b.x}px, ${yy}px)`, offset: 1 },
      ],
      { duration: dur, easing: 'cubic-bezier(.45,0,.2,1)' },
    );
    const d = Math.round(b.h * 0.5);
    const cA = a.x + a.w / 2 - d / 2;
    const cB = b.x + b.w / 2 - d / 2;
    const gotas = drops.slice(0, toque ? 1 : 2).map((el, i) => {
      const y0 = yy + (b.h - d) / 2;
      const bote = (i === 0 ? -1 : 1) * (b.h * (0.36 + i * 0.08));
      const mitad = cA + (cB - cA) * (i === 0 ? 0.55 : 0.72);
      return el.animate(
        [
          { transform: `translate(${cA}px, ${y0}px) scale(0)`, opacity: 0, offset: 0 },
          { transform: `translate(${cA + dir * 6}px, ${y0}px) scale(.9)`, opacity: 1, offset: 0.14 },
          { transform: `translate(${mitad}px, ${y0 + bote}px) scale(${i === 0 ? 1 : 0.8})`, opacity: 1, offset: 0.55 },
          { transform: `translate(${cB}px, ${y0}px) scale(.55)`, opacity: 1, offset: 0.9 },
          { transform: `translate(${cB}px, ${y0}px) scale(0)`, opacity: 0, offset: 1 },
        ],
        { duration: dur + 80 + i * 60, delay: 40 + i * 70, easing: 'cubic-bezier(.4,0,.25,1)', fill: 'both' },
      );
    });
    anim = [cuerpo, ...gotas];
    const fin = () => {
      animando = false;
      apagar();
    };
    cuerpo.onfinish = () => {
      fin();
      gotas.forEach((x) => x.cancel());
      alTerminar();
    };
    cuerpo.oncancel = fin;
  };

  /** Revelado circular del panel nuevo desde la pestaña elegida; el viejo se desvanece en 140 ms. */
  const revelar = (viejo: HTMLElement | null, nuevo: HTMLElement | null, cH: Caja) => {
    if (!nuevo) return;
    nuevo.hidden = false;
    nuevo.classList.add('is-active');
    const quitar = () => {
      if (viejo && viejo !== nuevo) {
        viejo.hidden = true;
        viejo.classList.remove('is-active');
        viejo.style.opacity = '';
      }
    };
    if (sinMovimiento() || !nuevo.animate) return quitar();
    if (toque) {
      quitar();
      nuevo.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' });
      return;
    }
    const cp = nuevo.getBoundingClientRect();
    const n = nav.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((n.left - nav.scrollLeft + cH.x + cH.w / 2 - cp.left) / Math.max(1, cp.width)) * 100));
    if (viejo && viejo !== nuevo) {
      const fade = viejo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
      fade.onfinish = () => {
        quitar();
        fade.cancel();
      };
    } else quitar();
    nuevo.animate(
      [
        { clipPath: `circle(0% at ${pct}% 0%)`, opacity: 0.2, transform: 'translateY(10px)' },
        { clipPath: `circle(150% at ${pct}% 0%)`, opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' },
    ).onfinish = () => {
      nuevo.style.clipPath = '';
    };
  };

  return { caja, posicionar, centrar, buscar, soltar, estirar, revelar, animando: () => animando };
}
