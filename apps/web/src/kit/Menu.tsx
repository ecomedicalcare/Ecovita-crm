import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { haciaCentro } from './popCentro';
import { createPortal } from 'react-dom';
import { Icono } from './Icono';

/**
 * Menú contextual ⋯ = CK.menu(btn, items) del CRM (.ck-menu):
 *   abrirMenu(botón, [{ txt, ico, fn }, '-', { txt, ico, href, target }, { txt, ico, fn, danger: true }])
 * Se coloca junto al botón sin salirse de la pantalla, acompaña al scroll, se cierra al hacer clic fuera
 * o con Esc (devolviendo el foco al botón), ↑ ↓ recorren las opciones. <MenuContextual /> va una vez en la app.
 */
export type ItemMenu = '-' | null | false | undefined | { txt: string; ico?: string; fn?: () => void; href?: string; target?: string; danger?: boolean };

let abrir: ((btn: HTMLElement, items: ItemMenu[]) => void) | null = null;
export const abrirMenu = (btn: HTMLElement, items: ItemMenu[]) => abrir?.(btn, items);

/** Enlace a una pantalla de la app (empieza con «/» y sin pestaña nueva): navega sin recargar (el menú vive fuera del router). */
function interno(e: React.MouseEvent, href: string, target?: string) {
  if (target || !href.startsWith('/') || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  window.history.pushState({}, '', href);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function MenuContextual() {
  const [estado, setEstado] = useState<{ btn: HTMLElement; items: Exclude<ItemMenu, null | false | undefined>[] } | null>(null);
  // El botón que abre el menú dice que abre uno y si está abierto (WCAG 4.1.2)
  useEffect(() => {
    if (!estado) return;
    const b = estado.btn;
    b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'true');
    return () => b.setAttribute('aria-expanded', 'false');
  }, [estado]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    abrir = (btn, items) => setEstado({ btn, items: items.filter(Boolean) as Exclude<ItemMenu, null | false | undefined>[] });
    return () => void (abrir = null);
  }, []);

  const cerrar = (devolverFoco = false) => {
    if (devolverFoco) estado?.btn.focus();
    setEstado(null);
  };

  const colocar = () => {
    const m = ref.current;
    if (!m || !estado) return;
    const r = estado.btn.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || !estado.btn.isConnected) return setEstado(null);
    const mw = m.offsetWidth;
    const mh = m.offsetHeight;
    const { x, y, origen } = haciaCentro(r, mw, mh, 6); // abre hacia el centro de la pantalla, nunca hacia el menú lateral
    m.style.left = `${x}px`;
    m.style.top = `${y}px`;
    m.style.transformOrigin = origen;
  };

  useLayoutEffect(() => {
    if (!estado) return;
    colocar();
    ref.current?.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
    const fuera = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node) && !estado.btn.contains(e.target as Node)) setEstado(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (e.stopPropagation(), cerrar(true));
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc, true);
    window.addEventListener('scroll', colocar, true);
    window.addEventListener('resize', colocar);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', esc, true);
      window.removeEventListener('scroll', colocar, true);
      window.removeEventListener('resize', colocar);
    };
  });

  if (!estado) return null;
  return createPortal(
    <div
      ref={ref}
      className="ck-menu"
      role="menu"
      onKeyDown={(e) => {
        const its = [...(ref.current?.querySelectorAll<HTMLElement>('button, a') ?? [])];
        const i = its.indexOf(document.activeElement as HTMLElement);
        if (e.key === 'ArrowDown') (e.preventDefault(), its[(i + 1) % its.length]?.focus());
        if (e.key === 'ArrowUp') (e.preventDefault(), its[(i - 1 + its.length) % its.length]?.focus());
      }}
    >
      {estado.items.map((it, i) =>
        it === '-' ? (
          <hr key={i} />
        ) : it.href ? (
          <a key={i} href={it.href} target={it.target} rel={it.target ? 'noopener' : undefined} className={it.danger ? 'is-danger' : ''} role="menuitem" onClick={(e) => (it.fn ? (e.preventDefault(), it.fn()) : interno(e, it.href!, it.target), setEstado(null))}>
            {it.ico && <Icono n={it.ico} />} {it.txt}
          </a>
        ) : (
          <button key={i} type="button" className={it.danger ? 'is-danger' : ''} role="menuitem" onClick={() => {
            // El foco vuelve al botón que abrió el menú ANTES de la acción: si abre un modal, al cerrarlo vuelve ahí (WCAG 2.4.3)
            const btn = estado.btn; setEstado(null); btn.focus({ preventScroll: true }); it.fn?.();
          }}>
            {it.ico && <Icono n={it.ico} />} {it.txt}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
