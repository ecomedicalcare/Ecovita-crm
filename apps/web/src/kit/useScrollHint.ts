import { trasPintar } from '@/lib/trasPintar';
import { useEffect, useRef, type RefObject } from 'react';
import { sinMovimiento } from './formato';

/**
 * Indicador de scroll horizontal = CrmModern.scrollHint(scroller, host) del CRM:
 * bordes que se desvanecen con flechas (.crm-sh), la rueda del mouse desplaza en horizontal,
 * `revelar(el)` centra una pestaña y hay un «empujoncito» de 28 px una sola vez por sesión.
 * Crea los mismos nodos que el CRM dentro de `host` (por eso es imperativo).
 */
const FLECHA = (d: string) =>
  `<svg class="crm-ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

export interface PistaScroll {
  actualizar: () => void;
  revelar: (el: HTMLElement | null | undefined) => void;
}

export function useScrollHint(
  scrollerRef: RefObject<HTMLElement | null>,
  hostRef: RefObject<HTMLElement | null>,
  opts: { empujon?: boolean } = {},
) {
  const pista = useRef<PistaScroll | null>(null);

  useEffect(() => {
    const sc = scrollerRef.current;
    const host = hostRef.current;
    if (!sc || !host) return;
    host.classList.add('crm-sh-host');

    const lado = (cls: string, path: string, etiqueta: string, dir: number) => {
      const d = document.createElement('div');
      d.className = `crm-sh ${cls}`;
      d.setAttribute('aria-hidden', 'true');
      d.innerHTML = `<button type="button" class="crm-sh__b" tabindex="-1" aria-label="${etiqueta}">${FLECHA(path)}</button>`;
      d.querySelector('button')!.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        sc.scrollBy({ left: dir * Math.max(160, sc.clientWidth * 0.7), behavior: sinMovimiento() ? 'auto' : 'smooth' });
      });
      host.appendChild(d);
      return d;
    };
    const izq = lado('crm-sh--l', 'm15 18-6-6 6-6', 'Ver pestañas anteriores', -1);
    const der = lado('crm-sh--r', 'm9 18 6-6-6-6', 'Ver más pestañas', 1);

    let raf = 0;
    const actualizar = () => {
      raf = 0;
      const max = sc.scrollWidth - sc.clientWidth;
      const x = sc.scrollLeft;
      host.classList.toggle('has-l', max > 4 && x > 4);
      host.classList.toggle('has-r', max > 4 && x < max - 4);
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(actualizar);
    };
    const rueda = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = sc.scrollWidth - sc.clientWidth;
      if (max <= 4) return;
      const x = sc.scrollLeft;
      const va = e.deltaY > 0;
      if ((va && x >= max - 1) || (!va && x <= 0)) return;
      e.preventDefault();
      sc.scrollLeft += e.deltaY;
    };

    sc.addEventListener('scroll', pedir, { passive: true });
    sc.addEventListener('wheel', rueda, { passive: false });
    window.addEventListener('resize', pedir);
    const ro = new ResizeObserver(pedir);
    ro.observe(sc);
    if (sc.firstElementChild) ro.observe(sc.firstElementChild);

    pista.current = {
      actualizar,
      revelar: (el) => {
        if (!el) return;
        const c = el.offsetLeft - (sc.clientWidth - el.offsetWidth) / 2;
        sc.scrollTo({ left: Math.max(0, c), behavior: sinMovimiento() ? 'auto' : 'smooth' });
      },
    };

    // Empujoncito único por sesión: enseña que la barra se mueve
    let tEmpujon = 0;
    let sinEmpujon = () => {};
    if (!sinMovimiento() && opts.empujon !== false) {
      let vio = false;
      try {
        vio = sessionStorage.getItem('crmShNudge') === '1';
      } catch {
        // sin sessionStorage
      }
      // Las medidas, después de pintar (plan de rendimiento): leerlas al montar retrasaba el título
      if (!vio) sinEmpujon = trasPintar(() => {
        if (sc.scrollWidth - sc.clientWidth <= 24 || sc.scrollLeft > 0) return;
        try {
          sessionStorage.setItem('crmShNudge', '1');
        } catch {
          // sin sessionStorage
        }
        tEmpujon = window.setTimeout(() => {
          const ini = sc.scrollLeft;
          let t0: number | null = null;
          const paso = (t: number) => {
            t0 ??= t;
            const k = Math.min(1, (t - t0) / 900);
            sc.scrollLeft = ini + 28 * Math.sin(Math.PI * k);
            if (k < 1) requestAnimationFrame(paso);
            else sc.scrollLeft = ini;
          };
          requestAnimationFrame(paso);
        }, 900);
      });
    }
    const sinPintar = trasPintar(actualizar);

    return () => {
      window.clearTimeout(tEmpujon);
      sinEmpujon();
      sinPintar();
      sc.removeEventListener('scroll', pedir);
      sc.removeEventListener('wheel', rueda);
      window.removeEventListener('resize', pedir);
      ro.disconnect();
      izq.remove();
      der.remove();
      host.classList.remove('crm-sh-host', 'has-l', 'has-r');
      pista.current = null;
    };
  }, [scrollerRef, hostRef, opts.empujon]);

  return pista;
}
