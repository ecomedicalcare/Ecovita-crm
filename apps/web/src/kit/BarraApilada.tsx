import { cn } from '@/lib/utils';

/**
 * Barra proporcional por tramos (COL-AG-010, auditoría 29-dic-2026): cada tramo crece según su valor y lleva su color en
 * --c. La usan el pie de la Agenda (estados), el cierre de caja (métodos) y la producción por médico; la leyenda va aparte
 * porque cada pantalla la arma con sus cifras. Es decorativa (aria-hidden): las cifras están en la leyenda.
 */
export interface TramoBarra {
  clave: string | number;
  valor: number;
  color: string;
  apagado?: boolean;
  onClick?: () => void;
}

export function BarraApilada({
  tramos,
  fina,
  animar,
  className,
}: {
  tramos: TramoBarra[];
  /** 7 px (pie) en vez de 11 px. */ fina?: boolean;
  /** Cada tramo crece al entrar. */ animar?: boolean;
  className?: string;
}) {
  const llenos = tramos.filter((t) => t.valor > 0);
  return (
    <span
      aria-hidden="true"
      className={cn('flex gap-0.5 overflow-hidden rounded-full bg-foreground/7', fina ? 'h-1.75' : 'h-2.75', className)}
    >
      {llenos.map((t, i) => (
        <i
          key={t.clave}
          className={cn(
            'min-w-0.75 flex-1 basis-0 bg-c transition-all dur-entrada',
            animar && 'animable:animate-crece',
            t.onClick && 'cursor-pointer',
            t.apagado && 'opacity-25',
          )}
          style={{ flexGrow: t.valor, ['--c' as string]: t.color, ['--i' as string]: i }}
          onClick={t.onClick}
        />
      ))}
    </span>
  );
}
