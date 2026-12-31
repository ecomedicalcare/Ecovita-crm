import { useEffect, useState } from 'react';
import { DropdownMenu as M } from 'radix-ui';
import { Icono } from './Icono';
import { ordenar, type FilaMenu } from './menuOrden';

/**
 * Menú contextual ⋯ = CK.menu(btn, items) del CRM (.ck-menu):
 *   abrirMenu(botón, [{ txt, ico, fn }, '-', { txt, ico, href, target }, { txt, ico, fn, danger: true }])
 * Se coloca junto al botón sin salirse de la pantalla, acompaña al scroll, se cierra al hacer clic fuera
 * o con Esc (devolviendo el foco al botón), ↑ ↓ recorren las opciones. <MenuContextual /> va una vez en la app.
 * Por dentro es Radix DropdownMenu (ui-4 D5, Carlos 11-dic-2026): abre hacia el centro, dentro de la ventana que lo
 * contiene (foco y clics siguen funcionando en un Modal), opciones de 48 px en táctil y la peligrosa en rojo y al final.
 */
export type { ItemMenu } from './menuOrden';
import type { ItemMenu } from './menuOrden';

let abrir: ((btn: HTMLElement, items: ItemMenu[]) => void) | null = null;
export const abrirMenu = (btn: HTMLElement, items: ItemMenu[]) => abrir?.(btn, items);

/** Enlace a una pantalla de la app (empieza con «/» y sin pestaña nueva): navega sin recargar (el menú vive fuera del router). */
function interno(e: React.MouseEvent, href: string, target?: string) {
  if (target || !href.startsWith('/') || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  window.history.pushState({}, '', href);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

type Fila = FilaMenu;

const OPCION = 'pointer-coarse:min-h-12 data-highlighted:bg-accent';

export function MenuContextual() {
  const [estado, setEstado] = useState<{ btn: HTMLElement; items: Fila[]; r: DOMRect } | null>(null);
  // El botón que abre el menú dice que abre uno y si está abierto (WCAG 4.1.2)
  useEffect(() => {
    if (!estado) return;
    const b = estado.btn;
    b.setAttribute('aria-haspopup', 'menu');
    b.setAttribute('aria-expanded', 'true');
    return () => b.setAttribute('aria-expanded', 'false');
  }, [estado?.btn]);

  useEffect(() => {
    abrir = (btn, items) => setEstado({ btn, r: btn.getBoundingClientRect(), items: ordenar(items) });
    return () => void (abrir = null);
  }, []);

  // Acompaña al botón al hacer scroll o cambiar el tamaño; si el botón sale de la pantalla, se cierra
  useEffect(() => {
    if (!estado) return;
    const seguir = () => {
      const r = estado.btn.getBoundingClientRect();
      if (!estado.btn.isConnected || r.bottom < 0 || r.top > innerHeight) return setEstado(null);
      setEstado((e) => (e ? { ...e, r } : e));
    };
    window.addEventListener('scroll', seguir, true);
    window.addEventListener('resize', seguir);
    return () => {
      window.removeEventListener('scroll', seguir, true);
      window.removeEventListener('resize', seguir);
    };
  }, [estado?.btn]);

  if (!estado) return null;
  const { btn, r, items } = estado;
  // Hacia el centro de la pantalla (regla de Carlos): botón a la izquierda → crece a la derecha, y al revés
  const alinear = r.left + r.width / 2 < innerWidth / 2 ? 'start' : 'end';
  const dentro = btn.closest<HTMLElement>('.ck-modal, .ck-drawer') ?? undefined;
  const cerrar = () => setEstado(null);
  return (
    <M.Root open modal={false} onOpenChange={(o) => !o && cerrar()}>
      <M.Trigger asChild>
        <span
          aria-hidden="true"
          className="pointer-events-none fixed"
          style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
        />
      </M.Trigger>
      <M.Portal container={dentro}>
        <M.Content
          className="ck-menu"
          aria-label={btn.getAttribute('aria-label') || 'Acciones'}
          loop
          align={alinear}
          sideOffset={6}
          collisionPadding={12}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            // Esc o clic fuera: el foco vuelve al botón que abrió el menú (si una opción abrió una ventana, se queda allá)
            const a = document.activeElement;
            if (!a || a === document.body || !a.isConnected || a.closest('.ck-menu') || a === btn.closest('.ck-modal'))
              btn.focus({ preventScroll: true });
          }}
        >
          {items.map((it, i) =>
            it === '-' ? (
              <M.Separator key={i} asChild>
                <hr />
              </M.Separator>
            ) : it.href ? (
              <M.Item key={i} asChild className={`${OPCION} ${it.danger ? 'is-danger' : ''} ${it.actual ? 'font-semibold text-foreground' : ''}`}>
                <a
                  href={it.href}
                  target={it.target}
                  aria-current={it.actual ? 'page' : undefined}
                  rel={it.target ? 'noopener' : undefined}
                  onClick={(e) => {
                    if (it.fn) {
                      e.preventDefault();
                      it.fn();
                    } else interno(e, it.href!, it.target);
                    // Con preventDefault, Radix no cierra solo: sin esto el menú quedaba abierto sobre la pantalla nueva
                    cerrar();
                  }}
                >
                  {it.ico && <Icono n={it.ico} />} {it.txt}
                </a>
              </M.Item>
            ) : (
              <M.Item
                key={i}
                asChild
                className={`${OPCION} ${it.danger ? 'is-danger' : ''}`}
                // El foco vuelve al botón ANTES de la acción: si abre un modal, al cerrarlo vuelve ahí (WCAG 2.4.3)
                onSelect={() => (btn.focus({ preventScroll: true }), it.fn?.())}
              >
                <button type="button">
                  {it.ico && <Icono n={it.ico} />} {it.txt}
                </button>
              </M.Item>
            ),
          )}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
