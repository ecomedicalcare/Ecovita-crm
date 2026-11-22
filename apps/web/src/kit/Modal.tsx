import { useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCapa, useTransicionCapa } from './capas';
import { Icono } from './Icono';

/**
 * Modal del kit = CK.Modal(id) del CRM. Mismo HTML (.ck-modal-ov > .ck-modal > head/body/foot) y mismo comportamiento:
 * Esc y clic fuera cierran (el clic fuera solo cuenta si el mousedown también fue fuera), `antesDeCerrar` puede impedirlo,
 * bloquea el scroll de la página y devuelve el foco al cerrar. En el celular sale como hoja desde abajo (estilo Vaul,
 * pedido de Carlos 22-nov-2026): asa arriba y se cierra deslizándola hacia abajo desde la cabecera.
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Si devuelve false (o una promesa que resuelve false), no se cierra (p. ej. «¿Descartar cambios?»). */
  antesDeCerrar?: () => boolean | Promise<boolean>;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  icono?: string;
  tamano?: 'sm' | 'lg' | 'xl';
  /** Color de acento del modal (equivale a style="--ck-acc:…"). */
  acento?: string;
  pie?: ReactNode;
  /** Si el cuerpo es un formulario, se usa <form class="ck-modal__body"> como en el CRM. */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}

export function Modal({ abierto, onCerrar, antesDeCerrar, titulo, subtitulo, icono, tamano, acento, pie, onSubmit, children }: Props) {
  const [montado, visible] = useTransicionCapa(abierto);
  const fuera = useRef(false);
  const hoja = useRef<HTMLDivElement>(null), arrastre = useRef<{ y: number; dy: number } | null>(null);
  const esHoja = () => window.matchMedia?.('(max-width: 700px)').matches;
  const bajar = (e: React.PointerEvent) => {
    if (!esHoja() || (e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    arrastre.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    hoja.current?.classList.add('is-arrastre');
  };
  const mover = (e: React.PointerEvent) => {
    const a = arrastre.current, h = hoja.current;
    if (!a || !h) return;
    a.dy = Math.max(0, e.clientY - a.y);
    h.style.transform = `translateY(${a.dy}px)`;
  };
  const soltar = () => {
    const a = arrastre.current, h = hoja.current;
    arrastre.current = null;
    if (!a || !h) return;
    h.classList.remove('is-arrastre');
    h.style.transform = '';
    if (a.dy > Math.min(140, h.offsetHeight * 0.25)) void intentarCerrar();
  };

  const intentarCerrar = async () => {
    if (antesDeCerrar && !(await antesDeCerrar())) return;
    onCerrar();
  };
  useCapa(abierto, intentarCerrar);

  if (!montado) return null;

  const estilo = acento ? ({ '--ck-acc': acento } as CSSProperties) : undefined;
  const cuerpo = onSubmit ? (
    <form className="ck-modal__body" autoComplete="off" noValidate onSubmit={onSubmit}>
      {children}
    </form>
  ) : (
    <div className="ck-modal__body">{children}</div>
  );

  return createPortal(
    <div
      className={`ck-modal-ov ${visible ? 'is-open' : ''}`}
      style={estilo}
      onMouseDown={(e) => (fuera.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (e.target === e.currentTarget && fuera.current) void intentarCerrar();
      }}
    >
      <div ref={hoja} className={`ck-modal ${tamano ? `ck-modal--${tamano}` : ''}`} role="dialog" aria-modal="true">
        <span className="ck-modal__asa" aria-hidden="true" />
        <div className="ck-modal__head" onPointerDown={bajar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
          <div className="ck-modal__title">
            {icono && (
              <span className="ck-title__ico">
                <Icono n={icono} />
              </span>
            )}
            <div>
              <span>{titulo}</span>
              {subtitulo && <p className="ck-modal__sub">{subtitulo}</p>}
            </div>
          </div>
          <button type="button" className="ck-iconbtn" aria-label="Cerrar" onClick={() => void intentarCerrar()}>
            <Icono n="x" />
          </button>
        </div>
        {cuerpo}
        {pie && <div className="ck-modal__foot">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}
