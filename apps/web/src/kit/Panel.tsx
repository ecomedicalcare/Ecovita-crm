import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCapa, useTransicionCapa } from './capas';
import { Icono } from './Icono';

/**
 * Panel lateral = CK.Panel(id) del CRM. Mismo HTML (.ck-drawer-ov + aside.ck-drawer con head/body/foot):
 * se abre desde la derecha, Esc y el fondo lo cierran, bloquea el scroll de la página, pone el foco en
 * [data-autofocus] (o en el primer .ck-iconbtn) y lo devuelve al cerrar.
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
  useCapa(abierto, onCerrar);
  // WCAG 2.4.3: al cerrar, el foco vuelve a lo que lo tenía al abrir
  const previo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (abierto) previo.current = document.activeElement as HTMLElement | null;
  }, [abierto]);

  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(() => {
      const f = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current?.querySelector<HTMLElement>('.ck-iconbtn');
      f?.focus({ preventScroll: true });
    }, 60);
    return () => {
      window.clearTimeout(t);
      const p = previo.current;
      previo.current = null;
      if (p?.isConnected) p.focus({ preventScroll: true });
    };
  }, [visible]);

  if (!montado) return null;
  const estilo = acento ? ({ '--ck-acc': acento } as CSSProperties) : undefined;

  return createPortal(
    <>
      <div className={`ck-drawer-ov ${visible ? 'is-open' : ''}`} onClick={onCerrar} />
      <aside
        ref={ref}
        className={`ck-drawer ${ancho ? 'ck-drawer--wide' : ''} ${visible ? 'is-open' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!visible}
        style={estilo}
      >
        <div className="ck-drawer__head">
          <div style={{ minWidth: 0 }}>
            {antetitulo && (
              <div className="ck-drawer__kicker">
                {iconoAntetitulo && <Icono n={iconoAntetitulo} />} {antetitulo}
              </div>
            )}
            <div className="ck-drawer__name">{nombre}</div>
            {meta && <div className="ck-drawer__meta">{meta}</div>}
          </div>
          <button type="button" className="ck-iconbtn" aria-label="Cerrar" onClick={onCerrar}>
            <Icono n="x" />
          </button>
        </div>
        <div className="ck-drawer__body">{children}</div>
        {pie && <div className="ck-drawer__foot">{pie}</div>}
      </aside>
    </>,
    document.body,
  );
}
