import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Dialog as D } from 'radix-ui';
import { useTransicionCapa } from './capas';
import { Icono } from './Icono';
import { ContenedorFlotante } from './contenedorFlotante';
import { useProteccion } from './proteccion';

/**
 * Modal del kit = CK.Modal(id) del CRM. Mismo HTML (.ck-modal-ov > .ck-modal > head/body/foot) y mismo comportamiento:
 * Esc y clic fuera cierran (el clic fuera solo cuenta si el mousedown también fue fuera), `antesDeCerrar` puede impedirlo,
 * bloquea el scroll de la página y devuelve el foco al cerrar. En el celular sale como hoja desde abajo (estilo Vaul,
 * pedido de Carlos 22-nov-2026): asa arriba y se cierra deslizándola hacia abajo desde la cabecera.
 * Por dentro es Radix Dialog (ui-4 D1, Carlos 11-dic-2026): foco atrapado, página de atrás inerte, Esc de la capa de
 * arriba y foco devuelto al cerrar. `alerta` lo anuncia como alertdialog (la ventana de confirmar).
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Si devuelve false (o una promesa que resuelve false), no se cierra (p. ej. «¿Descartar cambios?»). Sin él, el kit
   *  pregunta solo si la persona escribió algo dentro (ver proteccion.ts). */
  antesDeCerrar?: () => boolean | Promise<boolean>;
  /** Buscadores y ventanas de solo filtrar o mirar: cerrar nunca pregunta, aunque se haya escrito. */
  sinAvisoCambios?: boolean;
  /** id de un texto del cuerpo que describe la ventana (lo lee el lector de pantalla); el subtítulo ya lo hace solo. */
  idDescripcion?: string;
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
  /** Ventana de confirmar: role="alertdialog". */
  alerta?: boolean;
  children: ReactNode;
}

export function Modal({
  abierto,
  onCerrar,
  antesDeCerrar,
  sinAvisoCambios,
  idDescripcion,
  titulo,
  subtitulo,
  icono,
  tamano,
  altoFijo,
  acento,
  pie,
  onSubmit,
  alerta,
  children,
}: Props) {
  const [montado, visible] = useTransicionCapa(abierto);
  const fuera = useRef(false);
  // Al cerrar, el foco vuelve a lo que lo tenía al abrir (WCAG 2.4.3); el botón ⋯ de un menú incluido
  const previo = useRef<HTMLElement | null>(null);
  if (abierto && !previo.current && typeof document !== 'undefined')
    previo.current = document.activeElement as HTMLElement | null;
  const hoja = useRef<HTMLDivElement>(null),
    arrastre = useRef<{ y: number; dy: number } | null>(null);
  // Los desplegables de Radix se dibujan dentro del diálogo (ver contenedorFlotante.ts)
  const [caja, setCaja] = useState<HTMLDivElement | null>(null);
  const puedeCerrar = useProteccion(caja, abierto, antesDeCerrar, sinAvisoCambios);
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
    if (!abierto) return; // durante la animación de salida, Esc no vuelve a preguntar (SIS-5)
    if (!(await puedeCerrar())) return;
    onCerrar();
  };

  if (!montado) return null;

  const estilo = acento ? ({ '--ck-acc': acento } as CSSProperties) : undefined;
  // El pie va DENTRO del <form> (display: contents) para que su botón submit envíe y Enter funcione (BTN-001, 25-dic).
  const pieDiv = pie && <div className="ck-modal__foot">{pie}</div>;
  const cuerpo = onSubmit ? (
    <form className="contents" autoComplete="off" noValidate onSubmit={onSubmit}>
      <div className="ck-modal__body">{children}</div>
      {pieDiv}
    </form>
  ) : (
    <>
      <div className="ck-modal__body">{children}</div>
      {pieDiv}
    </>
  );

  return (
    // Mientras sale (animación), Radix ya la ve cerrada: suelta el foco atrapado y lo que se toca después no rebota a la
    // ventana que se va (28-dic-2026, «Seguir editando» y enseguida un campo). forceMount la deja dibujada hasta el final.
    <D.Root open={abierto} modal onOpenChange={(o) => !o && void intentarCerrar()}>
      <D.Portal forceMount>
        <D.Overlay
          forceMount
          className={`ck-modal-ov ${visible ? 'is-open' : ''}`}
          style={estilo}
          onMouseDown={(e) => (fuera.current = e.target === e.currentTarget)}
          onClick={(e) => {
            if (e.target === e.currentTarget && fuera.current) void intentarCerrar();
          }}
        >
          <D.Content
            forceMount
            ref={(n) => {
              hoja.current = n;
              setCaja(n);
            }}
            className={`ck-modal ${tamano ? `ck-modal--${tamano}` : ''} ${altoFijo ? 'ck-modal--fijo' : ''}`}
            role={alerta ? 'alertdialog' : 'dialog'}
            // ACC-001/ACC-003 (28-dic-2026): el subtítulo (o el texto de la confirmación) se anuncia con el título
            // (con subtítulo, Radix pone solo el id de D.Description; sin nada, se apaga su aviso de consola)
            {...(subtitulo && !idDescripcion ? {} : { 'aria-describedby': idDescripcion })}
            aria-modal="true"
            // El clic fuera lo decide el fondo (solo si el mousedown también fue fuera); un aviso o un menú de la
            // página no cierran la ventana.
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
            // Sin campo con autoFocus, el foco va al diálogo (no abre el teclado del celular). Si React ya enfocó un
            // control con autoFocus (no deja el atributo en el HTML), se respeta: así «Cancelar» de la confirmación
            // queda con el foco (ACC-002, 28-dic-2026).
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              if (hoja.current?.contains(document.activeElement) && document.activeElement !== hoja.current) return;
              const campo = hoja.current?.querySelector<HTMLElement>('[autofocus], [data-autofocus]');
              (campo ?? hoja.current)?.focus({ preventScroll: true });
            }}
            // Escape con la lista de un buscador abierta (CIE-10, Vademécum, paciente) solo cierra la lista, no la ventana;
            // tampoco la cierra en un campo con data-escape-propio (p. ej. renombrar una fila: Escape cancela solo la fila)
            onEscapeKeyDown={(e) => {
              if (
                hoja.current?.querySelector('.ck-ac:not([hidden])') ||
                (document.activeElement as HTMLElement | null)?.closest('[data-escape-propio]')
              )
                e.preventDefault();
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              const p = previo.current;
              previo.current = null;
              // Solo si nadie tomó el foco mientras se cerraba (CI de doc-3): si el usuario ya pasó a un campo, se queda ahí
              const a = document.activeElement;
              if (a && a !== document.body && !hoja.current?.contains(a)) return;
              if (p?.isConnected) p.focus({ preventScroll: true });
            }}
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
                  <D.Title asChild>
                    <span>{titulo}</span>
                  </D.Title>
                  {subtitulo && (
                    <D.Description asChild>
                      <p className="ck-modal__sub">{subtitulo}</p>
                    </D.Description>
                  )}
                </div>
              </div>
              <button type="button" className="ck-iconbtn" aria-label="Cerrar" onClick={() => void intentarCerrar()}>
                <Icono n="x" />
              </button>
            </div>
            <ContenedorFlotante.Provider value={caja}>
              {cuerpo}
            </ContenedorFlotante.Provider>
          </D.Content>
        </D.Overlay>
      </D.Portal>
    </D.Root>
  );
}

/**
 * ¿Hay un modal, panel o menú del kit abierto? Los atajos de teclado de una pantalla (N nueva, T hoy…) se apagan mientras
 * tanto. Así los módulos no buscan las clases del kit a mano (Parte B, M1 de Agenda y Tareas, 24-dic-2026).
 */
export function hayCapaAbierta() {
  return !!document.querySelector('.ck-modal-ov, .ck-drawer-ov.is-open, .ck-drawer.is-open, .ck-menu:not([hidden])');
}
