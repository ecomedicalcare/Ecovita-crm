import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Dialog as D } from 'radix-ui';
import { useTransicionCapa } from './capas';
import { Icono } from './Icono';

/**
 * Panel lateral = CK.Panel(id) del CRM. Mismo HTML (.ck-drawer-ov + aside.ck-drawer con head/body/foot):
 * se abre desde la derecha, Esc y el fondo lo cierran, bloquea el scroll de la página, pone el foco en
 * [data-autofocus] (o en el primer .ck-iconbtn) y lo devuelve al cerrar. Por dentro es Radix Dialog (ui-4 D1).
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Línea pequeña de arriba (`ck-drawer__kicker`), con ícono opcional. */
  antetitulo?: ReactNode;
  iconoAntetitulo?: string;
  nombre: ReactNode;
  meta?: ReactNode;
  ancho?: boolean;
  acento?: string;
  pie?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Panel({ abierto, onCerrar, antetitulo, iconoAntetitulo, nombre, meta, ancho, acento, pie, className = '', children }: Props) {
  const [montado, visible] = useTransicionCapa(abierto);
  const ref = useRef<HTMLElement>(null);
  // hon-4c2b (BTN-hon4c2-003): al montarse el aside todavía es «invisible» y el navegador no enfoca nada dentro; el foco
  // entra cuando ya está visible (si quien lo abrió no lo puso ya en otro control del panel).
  useEffect(() => {
    if (!visible) return;
    const id = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el || el.contains(document.activeElement)) return;
      (el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('.ck-iconbtn'))?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [visible]);

  if (!montado) return null;
  const estilo = acento ? ({ '--ck-acc': acento } as CSSProperties) : undefined;

  return (
    <D.Root open modal onOpenChange={(o) => !o && abierto && onCerrar()}>
      <D.Portal>
        <D.Overlay className={`ck-drawer-ov ${visible ? 'is-open' : ''}`} onClick={onCerrar} />
        <D.Content
          asChild
          aria-describedby={undefined}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <aside ref={ref} className={`ck-drawer ${ancho ? 'ck-drawer--wide' : ''} ${visible ? 'is-open' : ''} ${className}`} style={estilo}>
            <div className="ck-drawer__head">
              <div className="min-w-0">
                {antetitulo && (
                  <div className="ck-drawer__kicker">
                    {iconoAntetitulo && <Icono n={iconoAntetitulo} />} {antetitulo}
                  </div>
                )}
                <D.Title asChild>
                  <div className="ck-drawer__name">{nombre}</div>
                </D.Title>
                {meta && <div className="ck-drawer__meta">{meta}</div>}
              </div>
              <button type="button" className="ck-iconbtn" aria-label="Cerrar" onClick={onCerrar}>
                <Icono n="x" />
              </button>
            </div>
            <div className="ck-drawer__body">{children}</div>
            {pie && <div className="ck-drawer__foot">{pie}</div>}
          </aside>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
