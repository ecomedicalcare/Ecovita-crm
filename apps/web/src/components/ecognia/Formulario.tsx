import { useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { confirmar } from '@/kit';

/**
 * Formulario de Ecognia (ui-4 D2, Carlos 11-dic-2026). Una sola pieza para todo el CRM:
 *   - `SeccionFormulario`: grupos con título (fieldset + legend), etiqueta arriba de cada campo, 1 o 2 columnas.
 *   - Cada `Campo`/`CampoArea` se revisa al salir de él; al guardar se revisan todos y el foco va al primer error.
 *   - Cambios sin guardar: `useSalirSinGuardar(sucio)` avisa al recargar o cerrar la pestaña y da `preguntar()` para el
 *     `antesDeCerrar` del Modal o del Panel («¿Descartar los cambios?»).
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

/** Campos del formulario con error: los que el navegador da por inválidos y los que marcó su propia regla. */
const conError = (f: HTMLFormElement) =>
  [...f.querySelectorAll<HTMLElement>('input, textarea, select, [aria-invalid="true"]')].filter(
    (el) =>
      el.getAttribute('aria-invalid') === 'true' || ('validity' in el && !(el as HTMLInputElement).validity.valid),
  );

export function Formulario({ onGuardar, onSucio, className, children, onInput, onChange, ...resto }: Props) {
  const sucio = useRef(false);
  const [guardando, setGuardando] = useState(false);
  const marcar = (v: boolean) => {
    if (sucio.current !== v) onSucio?.(v);
    sucio.current = v;
  };
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return; // sin doble envío
    const f = e.currentTarget;
    // Los campos con regla se revisan como si se hubiera salido de ellos (también los vacíos obligatorios)
    f.dataset.intento = '1';
    for (const el of f.querySelectorAll<HTMLElement>(CON_REGLA))
      el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(r));
    const primero = conError(f)[0];
    if (primero) {
      primero.focus();
      primero.scrollIntoView({
        block: 'center',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
      return;
    }
    setGuardando(true);
    try {
      const r = await onGuardar(new FormData(f), f);
      if (r !== false) {
        marcar(false);
        delete f.dataset.intento;
      }
    } finally {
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
      {...resto}
    >
      {children}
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
 * Cambios sin guardar: con `sucio`, el navegador avisa al recargar o cerrar la pestaña. `preguntar()` abre «¿Descartar los
 * cambios?» y resuelve true si se puede salir (va directo al `antesDeCerrar` del Modal o del Panel).
 */
export function useSalirSinGuardar(sucio: boolean) {
  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [sucio]);
  return async () => {
    if (!sucio) return true;
    const r = await confirmar({
      title: '¿Descartar los cambios?',
      text: 'Lo que escribiste no se ha guardado.',
      confirmButtonText: 'Descartar',
      cancelButtonText: 'Seguir editando',
      confirmButtonColor: 'danger',
    });
    return r.isConfirmed;
  };
}
