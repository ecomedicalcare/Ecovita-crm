import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * Campos del kit sobre las primitivas de shadcn (Carlos, 1-dic-2026): texto, área y lista con etiqueta, ayuda y error en
 * una sola pieza (aria-invalid y aria-describedby solos). Por fuera, el aspecto del kit: borde que toma el acento al
 * pasar y anillo de la paleta al enfocar.
 */
export interface Marco {
  etiqueta?: ReactNode;
  ayuda?: ReactNode;
  error?: string | null;
  obligatorio?: boolean;
  className?: string;
}

export const BORDE = 'hover:border-primary/40 dark:hover:border-primary-claro/40';

export function Envoltura({
  id,
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  children,
}: Marco & { id: string; children: ReactNode }) {
  return (
    <Field data-invalid={error ? true : undefined} className={cn('min-w-0 gap-1.5', className)}>
      {etiqueta && (
        <FieldLabel htmlFor={id} className="text-xs font-bold tracking-wide">
          {etiqueta}
          {obligatorio && <span className="text-destructive-texto">*</span>}
        </FieldLabel>
      )}
      {children}
      {ayuda && !error && <FieldDescription id={`${id}-ayuda`}>{ayuda}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

export const descrita = (id: string, m: Marco) => (m.error ? `${id}-error` : m.ayuda ? `${id}-ayuda` : undefined);

/** Campo de texto (Input de shadcn con etiqueta, ayuda y error). */
export function Texto({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  id,
  ...resto
}: Marco & ComponentProps<'input'>) {
  const auto = useId();
  const i = id ?? auto;
  const m = { etiqueta, ayuda, error, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Input
        id={i}
        aria-invalid={error ? true : undefined}
        aria-describedby={descrita(i, m)}
        required={obligatorio}
        className={BORDE}
        {...resto}
      />
    </Envoltura>
  );
}

/** Área de texto (Textarea de shadcn con etiqueta, ayuda y error). */
export function Area({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  id,
  ...resto
}: Marco & ComponentProps<'textarea'>) {
  const auto = useId();
  const i = id ?? auto;
  const m = { etiqueta, ayuda, error, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Textarea
        id={i}
        aria-invalid={error ? true : undefined}
        aria-describedby={descrita(i, m)}
        required={obligatorio}
        className={cn('min-h-24', BORDE)}
        {...resto}
      />
    </Envoltura>
  );
}

export interface OpcionLista {
  valor: string;
  etiqueta: ReactNode;
  deshabilitada?: boolean;
}

/** Lista desplegable propia (Select de shadcn, no la del navegador), con teclado, etiqueta, ayuda y error. */
export function Lista({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  opciones,
  valor,
  onCambiar,
  placeholder = 'Elige una opción',
  deshabilitada,
  'aria-label': nombre,
}: Marco & {
  /** Nombre para el lector de pantalla cuando no lleva etiqueta visible. */
  'aria-label'?: string;
  opciones: OpcionLista[];
  valor?: string;
  onCambiar: (v: string) => void;
  placeholder?: string;
  deshabilitada?: boolean;
}) {
  const i = useId();
  const m = { etiqueta, ayuda, error, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Select value={valor} onValueChange={onCambiar} disabled={deshabilitada}>
        <SelectTrigger
          id={i}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrita(i, m)}
          aria-label={nombre}
          className={cn('w-full min-w-0', BORDE)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="rounded-lg">
          {opciones.map((o) => (
            <SelectItem key={o.valor} value={o.valor} disabled={o.deshabilitada} className="rounded-md focus:bg-accent">
              {o.etiqueta}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Envoltura>
  );
}
