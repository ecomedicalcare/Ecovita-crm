import { useEffect, type RefObject } from 'react';

/**
 * Scroll sin barra nativa = CrmNav.scrollSutil() de crm-nav.js (Ronda 57b / 60b): bordes que se desvanecen
 * (--sg-ft / --sg-fb) y una rayita fina (.crm-nav-thumb) que solo aparece mientras se mueve.
 * `caja` es el contenedor posicionado donde vive la rayita; si se pasa, recibe .crm-scroll-host y el área
 * .crm-scroll-sutil (uso general: modales, paneles). Sin `caja`, se usa el padre (caso del menú lateral).
 */
export function useScrollSutil(scroll: RefObject<HTMLElement | null>, caja?: RefObject<HTMLElement | null>, deps: unknown[] = []) {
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
    host.appendChild(raya);

    let t = 0;
    const medir = () => {
      const top = nav.scrollTop;
      const max = nav.scrollHeight - nav.clientHeight;
      nav.style.setProperty('--sg-ft', top > 2 ? '24px' : '0px');
      nav.style.setProperty('--sg-fb', top < max - 2 ? '24px' : '0px');
      if (max <= 0) {
        raya.classList.remove('is-on');
        return;
      }
      const h = Math.max(28, (nav.clientHeight * nav.clientHeight) / nav.scrollHeight);
      raya.style.height = `${h}px`;
      raya.style.top = `${nav.offsetTop + ((nav.clientHeight - h) * top) / max}px`;
    };
    const alMover = () => {
      medir();
      raya.classList.add('is-on');
      window.clearTimeout(t);
      t = window.setTimeout(() => raya.classList.remove('is-on'), 900);
    };
    const tarde = () => window.setTimeout(medir, 450);
    nav.addEventListener('scroll', alMover, { passive: true });
    nav.addEventListener('transitionend', medir);
    nav.addEventListener('click', tarde);
    window.addEventListener('resize', medir);
    const sb = caja?.current ? null : document.getElementById('crmSidebar');
    sb?.addEventListener('transitionend', medir);
    medir();
    const t2 = window.setTimeout(medir, 600);

    return () => {
      nav.removeEventListener('scroll', alMover);
      nav.removeEventListener('transitionend', medir);
      nav.removeEventListener('click', tarde);
      window.removeEventListener('resize', medir);
      sb?.removeEventListener('transitionend', medir);
      window.clearTimeout(t);
      window.clearTimeout(t2);
      raya.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
