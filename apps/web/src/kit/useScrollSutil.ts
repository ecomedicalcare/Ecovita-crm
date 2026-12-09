import { trasPintar } from '@/lib/trasPintar';
import { useEffect, type RefObject } from 'react';

/**
 * Scroll sin barra nativa = CrmNav.scrollSutil() de crm-nav.js (Ronda 57b / 60b): bordes que se desvanecen
 * (--sg-ft / --sg-fb) y una rayita fina (.crm-nav-thumb) que solo aparece mientras se mueve.
 * `caja` es el contenedor posicionado donde vive la rayita; si se pasa, recibe .crm-scroll-host y el área
 * .crm-scroll-sutil (uso general: modales, paneles). Sin `caja`, se usa el padre (caso del menú lateral).
 * `fija` (menú lateral, pedido de Carlos): la rayita queda siempre visible mientras haya más contenido y se puede
 * arrastrar con el mouse; sigue flotando encima, así no ocupa espacio ni mueve los íconos.
 */
export function useScrollSutil(
  scroll: RefObject<HTMLElement | null>,
  caja?: RefObject<HTMLElement | null>,
  deps: unknown[] = [],
  { fija = false }: { fija?: boolean } = {},
) {
  useEffect(() => {
    const nav = scroll.current;
    const host = caja?.current ?? nav?.parentElement ?? null;
    if (!nav || !host) return;
    if (caja?.current) {
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.classList.add('crm-scroll-host');
      nav.classList.add('crm-scroll-sutil');
    }
    const raya = document.createElement('span');
    raya.className = 'crm-nav-thumb';
    raya.setAttribute('aria-hidden', 'true');
    if (fija) raya.classList.add('is-fija');
    host.appendChild(raya);

    let t = 0;
    const medir = () => {
      const top = nav.scrollTop;
      const max = nav.scrollHeight - nav.clientHeight;
      nav.style.setProperty('--sg-ft', top > 2 ? '24px' : '0px');
      nav.style.setProperty('--sg-fb', top < max - 2 ? '24px' : '0px');
      raya.classList.toggle('is-sin', max <= 0);
      if (max <= 0) {
        raya.classList.remove('is-on');
        return;
      }
      const h = Math.max(28, (nav.clientHeight * nav.clientHeight) / nav.scrollHeight);
      raya.style.height = `${h}px`;
      raya.style.top = `${nav.offsetTop + ((nav.clientHeight - h) * top) / max}px`;
    };
    // Una medición por cuadro como mucho (plan de rendimiento, 8-dic-2026): leer scrollHeight obliga a recalcular el
    // diseño, y al abrir la app se llamaba muchas veces seguidas mientras se armaba la página.
    let cuadro = 0;
    const pedir = () => { if (!cuadro) cuadro = requestAnimationFrame(() => { cuadro = 0; medir(); }); };
    const alMover = () => {
      pedir();
      raya.classList.add('is-on');
      window.clearTimeout(t);
      t = window.setTimeout(() => raya.classList.remove('is-on'), 900);
    };
    const tarde = () => window.setTimeout(pedir, 450);

    // Arrastrar la rayita con el mouse (o el dedo): mueve el menú en proporción
    let y0 = 0;
    let top0 = 0;
    const arrastrar = (e: PointerEvent) => {
      const max = nav.scrollHeight - nav.clientHeight;
      const recorrido = nav.clientHeight - raya.offsetHeight;
      if (recorrido > 0) nav.scrollTop = top0 + ((e.clientY - y0) * max) / recorrido;
    };
    const soltar = (e: PointerEvent) => {
      raya.classList.remove('is-arrastrando');
      raya.releasePointerCapture?.(e.pointerId);
      raya.removeEventListener('pointermove', arrastrar);
      raya.removeEventListener('pointerup', soltar);
      raya.removeEventListener('pointercancel', soltar);
    };
    const agarrar = (e: PointerEvent) => {
      e.preventDefault();
      y0 = e.clientY;
      top0 = nav.scrollTop;
      raya.classList.add('is-arrastrando');
      raya.setPointerCapture?.(e.pointerId);
      raya.addEventListener('pointermove', arrastrar);
      raya.addEventListener('pointerup', soltar);
      raya.addEventListener('pointercancel', soltar);
    };
    if (fija) raya.addEventListener('pointerdown', agarrar);
    nav.addEventListener('scroll', alMover, { passive: true });
    nav.addEventListener('transitionend', pedir);
    nav.addEventListener('click', tarde);
    window.addEventListener('resize', pedir);
    const sb = caja?.current ? null : document.getElementById('crmSidebar');
    sb?.addEventListener('transitionend', pedir);
    const sinPintar = trasPintar(medir); // la primera medida, después de pintar: no retrasa el título
    const t2 = window.setTimeout(pedir, 600);

    return () => {
      nav.removeEventListener('scroll', alMover);
      nav.removeEventListener('transitionend', pedir);
      nav.removeEventListener('click', tarde);
      window.removeEventListener('resize', pedir);
      sb?.removeEventListener('transitionend', pedir);
      cancelAnimationFrame(cuadro);
      sinPintar();
      window.clearTimeout(t);
      window.clearTimeout(t2);
      raya.removeEventListener('pointerdown', agarrar);
      raya.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
