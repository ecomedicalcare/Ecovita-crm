import { useId, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { BORDE, Envoltura, descrita, type Marco } from './Campos';

/**
 * Campo de número con su unidad (Parte B, Evaluación médica, 25-dic-2026): peso, presión, laboratorio… La unidad va al
 * final, dentro del campo; sin las flechas del navegador y sin que la rueda del mouse cambie el valor. Al salir, avisa si
 * el número queda fuera de `min` y `max` («Debe estar entre 20 y 300»). `onCambiar` recibe el texto tal cual ('' = vacío).
 */
export function CampoNumero({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  claseEntrada,
  unidad,
  id,
  valor,
  onCambiar,
  min,
  max,
  decimales,
  ...resto
}: Marco &
  Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange' | 'min' | 'max' | 'step'> & {
    unidad?: string;
    valor: string | number;
    onCambiar: (v: string) => void;
    min?: number;
    max?: number;
    /** Admite decimales: cambia el teclado del celular. */
    decimales?: boolean;
    claseEntrada?: string;
  }) {
  const auto = useId();
  const i = id ?? auto;
  const [propio, setPropio] = useState<string | null>(null);
  const revisar = (v: string) => {
    const n = Number(v);
    if (v === '' || (n >= (min ?? -Infinity) && n <= (max ?? Infinity))) return null;
    if (min != null && max != null) return `Debe estar entre ${min} y ${max}.`;
    return min != null ? `Debe ser ${min} o más.` : `Debe ser ${max} o menos.`;
  };
  const m = { etiqueta, ayuda, error: error ?? propio, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <span className="relative block min-w-0">
        <Input
          id={i}
          type="number"
          inputMode={decimales ? 'decimal' : 'numeric'}
          step={decimales ? 'any' : 1}
          min={min}
          max={max}
          value={valor}
          required={obligatorio}
          aria-invalid={m.error ? true : undefined}
          aria-describedby={descrita(i, m)}
          onWheel={(e) => e.currentTarget.blur()}
          {...resto}
          className={cn(
            'sin-flechas tabular-nums',
            BORDE,
            unidad && (unidad.length > 3 ? 'pr-16' : 'pr-12'),
            claseEntrada,
          )}
          onBlur={(e) => {
            setPropio(revisar(e.target.value));
            resto.onBlur?.(e);
          }}
          onChange={(e) => {
            if (propio && !revisar(e.target.value)) setPropio(null);
            onCambiar(e.target.value);
          }}
        />
        {unidad && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground"
          >
            {unidad}
          </span>
        )}
      </span>
    </Envoltura>
  );
}
