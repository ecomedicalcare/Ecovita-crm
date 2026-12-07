import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCapa, useTransicionCapa } from './capas';
import { Icono } from './Icono';
import { ContenedorFlotante } from './contenedorFlotante';

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let abiertos = 0;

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
  /** Alto fijo (el máximo de la pantalla): el modal no cambia de tamaño al cambiar de pestaña. */
  altoFijo?: boolean;
  /** Color de acento del modal (equivale a style="--ck-acc:…"). */
  acento?: string;
  pie?: ReactNode;
  /** Si el cuerpo es un formulario, se usa <form class="ck-modal__body"> como en el CRM. */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}

export function Modal({
  abierto,
  onCerrar,
  antesDeCerrar,
  titulo,
  subtitulo,
  icono,
  tamano,
  altoFijo,
  acento,
  pie,
  onSubmit,
  children,
}: Props) {
  const [montado, visible] = useTransicionCapa(abierto);
  const fuera = useRef(false);
  const hoja = useRef<HTMLDivElement>(null),
    arrastre = useRef<{ y: number; dy: number } | null>(null);
  const idTitulo = useId();
  // Los desplegables de Radix se dibujan dentro del diálogo (ver contenedorFlotante.ts)
  const [caja, setCaja] = useState<HTMLDivElement | null>(null);
  // WCAG 2.4.3: al cerrar, el foco vuelve a lo que lo tenía al abrir (el botón que abrió la ventana)
  const previo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (abierto) previo.current = document.activeElement as HTMLElement | null;
  }, [abierto]);
  // Accesibilidad (WCAG 2.4.3 · 2.1.2): al abrir, el foco entra al diálogo (sin abrir el teclado del celular en un campo;
  // si una pieza ya puso el foco adentro con autoFocus, se respeta) y la página de atrás queda inerte.
  useEffect(() => {
    if (!visible || !hoja.current) return;
    const h = hoja.current;
    if (!h.contains(document.activeElement)) h.focus({ preventScroll: true });
    const raiz = document.getElementById('root');
    abiertos++;
    raiz?.setAttribute('inert', '');
    return () => {
      if (--abiertos <= 0) {
        abiertos = 0;
        raiz?.removeAttribute('inert');
      }
      // Ya sin inert, el foco puede volver al botón que abrió la ventana
      const p = previo.current;
      previo.current = null;
      if (p?.isConnected) p.focus({ preventScroll: true });
    };
  }, [visible]);
  // Tab y Shift+Tab dan la vuelta dentro del modal (no se escapan a la página de atrás)
  const atrapar = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !hoja.current) return;
    const xs = [...hoja.current.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((x) => x.offsetParent !== null);
    if (!xs.length) {
      e.preventDefault();
      return;
    }
    const a = xs[0]!,
      z = xs[xs.length - 1]!;
    if (e.shiftKey && (document.activeElement === a || document.activeElement === hoja.current)) {
      e.preventDefault();
      z.focus();
    } else if (!e.shiftKey && document.activeElement === z) {
      e.preventDefault();
      a.focus();
    }
  };
  const esHoja = () => window.matchMedia?.('(width < 48rem)').matches; // mismo corte que la hoja en el puente (max-md)
  const bajar = (e: React.PointerEvent) => {
    if (!esHoja() || (e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    arrastre.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    hoja.current?.classList.add('is-arrastre');
  };
  const mover = (e: React.PointerEvent) => {
    const a = arrastre.current,
      h = hoja.current;
    if (!a || !h) return;
    a.dy = Math.max(0, e.clientY - a.y);
    h.style.transform = `translateY(${a.dy}px)`;
  };
  const soltar = () => {
    const a = arrastre.current,
      h = hoja.current;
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
      <div
        ref={(n) => {
          hoja.current = n;
          setCaja(n);
        }}
        className={`ck-modal ${tamano ? `ck-modal--${tamano}` : ''} ${altoFijo ? 'ck-modal--fijo' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        onKeyDown={atrapar}
      >
        <span className="ck-modal__asa" aria-hidden="true" />
        <div
          className="ck-modal__head"
          onPointerDown={bajar}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          <div className="ck-modal__title">
            {icono && (
              <span className="ck-title__ico">
                <Icono n={icono} />
              </span>
            )}
            <div>
              <span id={idTitulo}>{titulo}</span>
              {subtitulo && <p className="ck-modal__sub">{subtitulo}</p>}
            </div>
          </div>
          <button type="button" className="ck-iconbtn" aria-label="Cerrar" onClick={() => void intentarCerrar()}>
            <Icono n="x" />
          </button>
        </div>
        <ContenedorFlotante.Provider value={caja}>
          {cuerpo}
          {pie && <div className="ck-modal__foot">{pie}</div>}
        </ContenedorFlotante.Provider>
      </div>
    </div>,
    document.body,
  );
}
