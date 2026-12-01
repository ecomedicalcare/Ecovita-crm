import { cn } from '@/lib/utils';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ContadoresMenu } from '@ecovita/shared';
import { esActivo, type ModuloCrm } from '../catalogo';
import { insigniaDe } from '../insignias';
import { ItemEnlace } from './ItemMenu';

/**
 * Flyout de un submenú con el menú colapsado = sidebar.js › openFlyout / closeFlyout: lista flotante a la derecha del
 * menú con el título y las opciones del submenú; ↑ ↓ para moverse, Esc cierra y devuelve el foco, Tab lo cierra.
 * Se cierra al hacer clic fuera, al hacer scroll o al cambiar el estado del menú.
 */
export interface DatosFlyout {
  toggle: HTMLElement;
  titulo: string;
  items: ModuloCrm[];
  conTeclado: boolean;
}

interface Props {
  datos: DatosFlyout | null;
  pathname: string;
  contadores: ContadoresMenu | null;
  cerrar: (devolverFoco: boolean) => void;
}

export function Flyout({ datos, pathname, contadores, cerrar }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    setVisible(false);
    if (!datos || !ref.current) return;
    const sb = document.getElementById('crmSidebar')?.getBoundingClientRect();
    const r = datos.toggle.getBoundingClientRect();
    setPos({ left: (sb?.right ?? r.right) + 10, top: Math.min(r.top, window.innerHeight - ref.current.offsetHeight - 12) });
    const id = requestAnimationFrame(() => {
      setVisible(true);
      if (datos.conTeclado) ref.current?.querySelector<HTMLElement>('.crm-submenu-item')?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [datos]);

  useEffect(() => {
    if (!datos) return;
    const fuera = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!ref.current?.contains(t) && !t.closest('.crm-nav-item[aria-haspopup="true"]')) cerrar(false);
    };
    const alScroll = () => cerrar(false);
    document.addEventListener('click', fuera);
    window.addEventListener('scroll', alScroll, true);
    return () => {
      document.removeEventListener('click', fuera);
      window.removeEventListener('scroll', alScroll, true);
    };
  }, [datos, cerrar]);

  const teclado = (e: KeyboardEvent) => {
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('.crm-submenu-item') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      (items[i + 1] ?? items[0])?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (items[i - 1] ?? items[items.length - 1])?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cerrar(true);
    } else if (e.key === 'Tab') cerrar(false);
  };

  if (!datos) return null;
  return createPortal(
    <div
      ref={ref}
      className={cn(
        'crm-sidebar-flyout fixed z-9999 min-w-52.5 origin-top-left rounded-2xl border border-border/80 bg-popover/94 p-1.5 text-popover-foreground shadow-lg backdrop-blur-md backdrop-saturate-140 transition duration-200 ease-suave motion-reduce:transition-none print:hidden [&_.crm-submenu-item]:rounded-xl [&_.crm-submenu-item:hover]:bg-muted',
        visible ? 'is-visible opacity-100' : 'pointer-events-none -translate-x-1.5 -translate-y-1 scale-98 opacity-0',
      )}
      role="menu"
      style={pos ?? undefined}
      onKeyDown={teclado}
    >
      <div className="crm-sidebar-flyout-title px-2.5 py-1.5 text-2xs font-bold tracking-widest text-primary uppercase dark:text-primary-claro">{datos.titulo}</div>
      {datos.items.map((m) => (
        <ItemEnlace key={m.k} m={m} sub activo={esActivo(m, pathname)} insignia={insigniaDe(m.k, contadores)} alNavegar={() => cerrar(false)} />
      ))}
    </div>,
    document.body,
  );
}
