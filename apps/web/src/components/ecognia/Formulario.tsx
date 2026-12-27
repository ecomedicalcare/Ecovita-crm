import {
  Fragment,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useBlocker } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { confirmar, toast } from '@/kit';
import { sinMovimiento } from '@/kit/formato';

/**
 * Formulario de Ecognia (ui-4 D2, Carlos 11-dic-2026). Una sola pieza para todo el CRM:
 *   - `SeccionFormulario`: grupos con título (fieldset + legend), etiqueta arriba de cada campo, 1 o 2 columnas.
 *   - Cada `Campo`/`CampoArea` se revisa al salir de él; al guardar se revisan todos y el foco va al primer error.
 *   - Cambios sin guardar: `useSalirSinGuardar(sucio)` pregunta al ir a otra pantalla del CRM, avisa al recargar o cerrar
 *     la pestaña y da `preguntar()` para el
 *     `antesDeCerrar` del Modal o del Panel («¿Descartar los cambios?»).
 *   - Un botón type="reset" descarta: limpia campos, errores y la marca de cambios sin guardar.
 *   - Una sola acción principal abajo: `AccionesFormulario`, fija abajo en el celular (con la zona segura).
 * Dentro de un Modal, las acciones van en su `pie` y el botón principal apunta al formulario con `form={id}`.
 */
type Props = Omit<ComponentProps<'form'>, 'onSubmit'> & {
  /** Se llama solo si no hay errores. Si devuelve false, el formulario sigue con cambios sin guardar. */
  onGuardar: (datos: FormData, form: HTMLFormElement) => void | boolean | Promise<void | boolean>;
  /** Avisa cuando el formulario pasa a tener (o deja de tener) cambios sin guardar. */
  onSucio?: (sucio: boolean) => void;
};

const CON_REGLA =
  'input[required], textarea[required], input[type=email], input[type=tel], input[name=email], input[name=telefono]';

/** Campos del formulario con error: los que el navegador da por inválidos y los que marcó su propia regla. Fuera lo
 * oculto (la lista nativa que Radix pone detrás de `Seleccion`): el foco tiene que caer en algo que se ve. */
const conError = (f: HTMLFormElement) =>
  [...f.querySelectorAll<HTMLElement>('input, textarea, select, [aria-invalid="true"]')].filter(
    (el) =>
      !el.closest('[aria-hidden="true"]') &&
      (el as HTMLInputElement).type !== 'hidden' &&
      (el.getAttribute('aria-invalid') === 'true' || ('validity' in el && !(el as HTMLInputElement).validity.valid)),
  );

/** true cuando el formulario ya intentó guardar: `Seleccion` marca entonces su obligatorio vacío. */
const Intento = createContext(false);
export const useIntentoFormulario = () => useContext(Intento);

export function Formulario({ onGuardar, onSucio, className, children, onInput, onChange, onReset, ...resto }: Props) {
  const sucio = useRef(false);
  const ocupado = useRef(false); // ref y no estado: dos Enter seguidos no pasan los dos
  const [guardando, setGuardando] = useState(false);
  const [intento, setIntento] = useState(false);
  const [ronda, setRonda] = useState(0);
  const marcar = (v: boolean) => {
    if (sucio.current !== v) onSucio?.(v);
    sucio.current = v;
  };
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (ocupado.current) return; // sin doble envío
    ocupado.current = true;
    const f = e.currentTarget;
    // Los campos con regla se revisan como si se hubiera salido de ellos (también los vacíos obligatorios)
    f.dataset.intento = '1';
    setIntento(true);
    for (const el of f.querySelectorAll<HTMLElement>(CON_REGLA))
      el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const primero = conError(f)[0];
    if (primero) {
      ocupado.current = false;
      primero.focus();
      primero.scrollIntoView({
        block: 'center',
        behavior: sinMovimiento() ? 'auto' : 'smooth',
      });
      return;
    }
    setGuardando(true);
    try {
      const r = await onGuardar(new FormData(f), f);
      if (r !== false) {
        marcar(false);
        delete f.dataset.intento;
        setIntento(false);
      }
    } catch {
      // Sigue con los cambios sin guardar, para reintentar
      toast('error', 'No se pudo guardar. Intenta de nuevo.');
    } finally {
      ocupado.current = false;
      setGuardando(false);
    }
  };
  return (
    <form
      noValidate
      aria-busy={guardando || undefined}
      className={cn('flex min-w-0 flex-col gap-6', className)}
      onSubmit={(e) => void enviar(e)}
      onInput={(e) => {
        marcar(true);
        onInput?.(e);
      }}
      // Las listas de Radix avisan con «change», no con «input»
      onChange={(e) => {
        marcar(true);
        onChange?.(e);
      }}
      // «Descartar» (botón type="reset"): vuelve a montar los campos, sin errores ni cambios sin guardar
      onReset={(e) => {
        marcar(false);
        delete e.currentTarget.dataset.intento;
        setIntento(false);
        setRonda((n) => n + 1);
        onReset?.(e);
      }}
      {...resto}
    >
      <Intento.Provider value={intento}>
        <Fragment key={ronda}>{children}</Fragment>
      </Intento.Provider>
    </form>
  );
}

/** Grupo de campos con título: 8 px entre la etiqueta y su campo, 16 entre campos y 24 entre grupos. */
export function SeccionFormulario({
  titulo,
  descripcion,
  columnas = 1,
  className,
  children,
}: {
  titulo?: ReactNode;
  descripcion?: ReactNode;
  columnas?: 1 | 2;
  className?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={cn('m-0 flex min-w-0 flex-col gap-4 border-0 p-0', className)}>
      {titulo && (
        <legend className="mb-4 p-0 text-sm font-bold text-foreground">
          {titulo}
          {descripcion && <span className="mt-2 block text-xs font-normal text-muted-foreground">{descripcion}</span>}
        </legend>
      )}
      <div className={cn('grid min-w-0 gap-4', columnas === 2 && 'sm:grid-cols-2')}>{children}</div>
    </fieldset>
  );
}

/** Pie del formulario fuera de un Modal: la acción principal a la derecha y, en el celular, fijo abajo (sobre la barra
 * de navegación del CRM, que el `main` del marco marca con data-marco). */
export function AccionesFormulario({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-border max-md:bg-card max-md:pt-4 max-md:pb-4-zona-segura max-md:*:flex-auto in-data-marco:max-md:bottom-24 in-data-marco:max-md:pb-4',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Los formularios con cambios sin guardar. React Router solo atiende un `useBlocker`, el último en montarse: una ventana
 * limpia tapaba el aviso de la página de abajo. Con la lista compartida, el que atienda pregunta por todos.
 */
const SUCIOS = new Set<object>();
const descartar = async () =>
  (
    await confirmar({
      title: '¿Descartar los cambios?',
      text: 'Lo que escribiste no se ha guardado.',
      confirmButtonText: 'Descartar',
      cancelButtonText: 'Seguir editando',
      confirmButtonColor: 'danger',
    })
  ).isConfirmed;

/**
 * Cambios sin guardar: con `sucio`, el navegador avisa al recargar o cerrar la pestaña. `preguntar()` abre «¿Descartar los
 * cambios?» y resuelve true si se puede salir (va directo al `antesDeCerrar` del Modal o del Panel).
 */
export function useSalirSinGuardar(sucio: boolean) {
  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = ''; // Safari y navegadores viejos
    };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [sucio]);
  const yo = useRef({}).current;
  useLayoutEffect(() => {
    if (!sucio) return;
    SUCIOS.add(yo);
    return () => void SUCIOS.delete(yo);
  }, [sucio, yo]);
  const preguntar = async () => !sucio || descartar();
  // Navegar dentro del CRM (menú, enlace o «Atrás») a otra pantalla también pregunta; cambiar ?tab= no
  const bloqueo = useBlocker(
    ({ currentLocation, nextLocation }) => SUCIOS.size > 0 && currentLocation.pathname !== nextLocation.pathname,
  );
  const estado = bloqueo.state;
  useEffect(() => {
    if (estado !== 'blocked') return;
    void descartar().then((ok) => (ok ? bloqueo.proceed?.() : bloqueo.reset?.()));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al quedar bloqueado
  }, [estado]);
  return preguntar;
}
