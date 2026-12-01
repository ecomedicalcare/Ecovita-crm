import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Slider } from '@/components/ui/slider';

/**
 * Piezas del kit sobre shadcn (Carlos, 1-dic-2026), con el aspecto del kit:
 * - TarjetaFlotante: resumen al pasar el mouse o con el foco, en vidrio con la franja del degradado de la paleta;
 * - Deslizador: carril «hondo» (cóncavo), tramo con el degradado y perilla que se levanta.
 * El calendario está aparte (Calendario.tsx) para que react-day-picker no entre en la carga inicial.
 */
export function TarjetaFlotante({
  disparador,
  children,
  className,
}: {
  disparador: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <HoverCard openDelay={250} closeDelay={120}>
      <HoverCardTrigger asChild>{disparador}</HoverCardTrigger>
      <HoverCardContent
        className={cn(
          'relative w-72 overflow-hidden rounded-2xl border-border/80 bg-popover/95 pt-4 shadow-lg backdrop-blur-md before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-degradado',
          className,
        )}
      >
        {children}
      </HoverCardContent>
    </HoverCard>
  );
}

export function Deslizador({
  valor,
  onCambiar,
  min = 0,
  max = 100,
  paso = 1,
  etiqueta,
  mostrarValor = true,
  formato = (v: number) => String(v),
}: {
  valor: number;
  onCambiar: (v: number) => void;
  min?: number;
  max?: number;
  paso?: number;
  etiqueta: string;
  mostrarValor?: boolean;
  formato?: (v: number) => string;
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-xs font-bold tracking-wide">
        <span>{etiqueta}</span>
        {mostrarValor && (
          <span className="rounded-full bg-hondo px-2 py-0.5 text-foreground tabular-nums shadow-hondo">
            {formato(valor)}
          </span>
        )}
      </div>
      <Slider
        value={[valor]}
        onValueChange={(v) => onCambiar(v[0] ?? min)}
        min={min}
        max={max}
        step={paso}
        aria-label={etiqueta}
        className="py-1.5 [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-range]]:bg-degradado [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-card [&_[data-slot=slider-thumb]]:bg-primary [&_[data-slot=slider-thumb]]:bg-degradado [&_[data-slot=slider-thumb]]:shadow-boton animable:[&_[data-slot=slider-thumb]]:transition-transform animable:[&_[data-slot=slider-thumb]:active]:scale-95 animable:[&_[data-slot=slider-thumb]:hover]:scale-115 [&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-hondo [&_[data-slot=slider-track]]:shadow-hondo"
      />
    </div>
  );
}
