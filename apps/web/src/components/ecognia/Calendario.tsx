import { useState, type ComponentProps } from 'react';
import { es } from 'react-day-picker/locale';
import { cn } from '@/lib/utils';
import { Calendar } from '@/components/ui/calendar';

/**
 * Calendario del kit sobre el de shadcn (Carlos, 1-dic-2026): en español, el día elegido con el degradado de la paleta y
 * hoy marcado. Va aparte del índice del kit: se importa directo (`@/components/ecognia/Calendario`) para que su
 * dependencia (react-day-picker) solo se cargue en las pantallas que lo usan.
 */
export function Calendario({
  valor,
  onCambiar,
  className,
  ...resto
}: {
  valor?: Date;
  onCambiar: (d: Date | undefined) => void;
  className?: string;
} & Pick<ComponentProps<typeof Calendar>, 'captionLayout' | 'startMonth' | 'endMonth' | 'disabled'>) {
  const [mes, setMes] = useState<Date>(valor ?? new Date());
  return (
    <Calendar
      mode="single"
      selected={valor}
      onSelect={onCambiar}
      month={mes}
      onMonthChange={setMes}
      locale={es}
      {...resto}
      className={cn(
        'w-fit rounded-2xl border border-border bg-card p-3 shadow-card [&_.rdp-today_button]:ring-2 [&_.rdp-today_button]:ring-primary/40 [&_[data-selected-single=true]]:bg-primary [&_[data-selected-single=true]]:bg-degradado [&_[data-selected-single=true]]:text-primary-foreground [&_[data-selected-single=true]]:shadow-boton',
        className,
      )}
    />
  );
}
