import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Tono } from './tonos';

/**
 * Avance de 0 a 100 (Parte B, M1 de Pacientes, 25-dic-2026): cuánto del expediente está completo.
 * - `Anillo`: rodea una cara o una cifra. Su color es `--anillo` (utilidad `color-sexo`) o el acento.
 * - `Barra`: línea fina con su tono. Va siempre junto a la cifra escrita, por eso el lector de pantalla no la lee.
 */
const tope = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

export function Anillo({
  valor,
  etiqueta,
  clase,
  children,
}: {
  valor: number;
  /** Si la cifra no está escrita dentro. */ etiqueta?: string;
  clase?: string;
  children: ReactNode;
}) {
  return (
    <span
      role={etiqueta ? 'img' : undefined}
      aria-label={etiqueta}
      style={{ '--p': tope(valor) } as CSSProperties}
      className={cn('grid flex-none place-items-stretch rounded-full anillo-avance', clase)}
    >
      {children}
    </span>
  );
}

const TONO: Record<Tono, string> = {
  neutro: 'bg-muted-foreground',
  ok: 'bg-ok',
  aviso: 'bg-aviso',
  peligro: 'bg-destructive',
  info: 'bg-info',
};

export function Barra({
  valor,
  tono,
  titulo,
  clase,
}: {
  valor: number;
  /** Sin tono, el acento. */ tono?: Tono;
  titulo?: string;
  clase?: string;
}) {
  return (
    <span
      className={cn('block h-1.5 min-w-0 overflow-hidden rounded-full bg-muted-foreground/20', clase)}
      title={titulo}
      aria-hidden="true"
    >
      <span
        className={cn('block h-full rounded-full transition-all duration-500', tono ? TONO[tono] : 'bg-marca')}
        style={{ width: `${tope(valor)}%` }}
      />
    </span>
  );
}
