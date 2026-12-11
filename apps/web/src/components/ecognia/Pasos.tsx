import type { ReactNode } from 'react';
import { Icono } from '@/kit/Icono';
import { cn } from '@/lib/utils';
import { ANTETITULO } from './Bloques';
import { FOCO } from './tonos';

/**
 * Avance de un proceso en tramos, una sola pieza para todo el CRM (ui-4 D3, Carlos 11-dic-2026; nació en res-2):
 * «Paso N de M · nombre», una barra por paso y el nombre debajo. Los pasos hechos se pueden volver a abrir; con `libre`,
 * todos. Cada paso puede llevar una nota (fecha), un estado propio y una acción («Marcar»). `vertical` los pone en
 * columna con su ícono (Certificación) y `progreso` muestra la barra de avance. El rótulo se anuncia al cambiar.
 */
export type EstadoPaso = 'hecho' | 'actual' | 'curso' | 'pendiente' | 'detenido';
export type Paso = string | { t: string; nota?: string; estado?: EstadoPaso; accion?: ReactNode };

type Props = {
  pasos: readonly Paso[];
  /** Índice del paso abierto (desde 0); -1 si ninguno. */
  actual: number;
  abrir?: (n: number) => void;
  /** Todos los pasos se pueden abrir, no solo los hechos. */
  libre?: boolean;
  vertical?: boolean;
  /** Porcentaje de avance (0–100): muestra la barra con su número. */
  progreso?: number;
  /** Rótulo de arriba; por defecto «Paso N de M · nombre». `false` lo quita. */
  rotulo?: ReactNode;
  etiqueta?: string;
  className?: string;
};

const ICONO: Partial<Record<EstadoPaso, [string, string]>> = {
  hecho: ['circle-check', 'text-ok-texto'],
  curso: ['loader', 'text-aviso-texto'],
  detenido: ['ban', 'text-destructive-texto'],
  pendiente: ['circle', 'text-muted-foreground'],
  actual: ['circle-dot', 'text-primary'],
};
const BARRA: Record<EstadoPaso, string> = {
  hecho: 'bg-primary',
  actual: 'bg-primary/60',
  curso: 'bg-aviso',
  pendiente: 'bg-border',
  detenido: 'bg-destructive',
};

const datos = (p: Paso) => (typeof p === 'string' ? { t: p } : p);

export function Pasos({
  pasos,
  actual,
  abrir,
  libre,
  vertical,
  progreso,
  rotulo,
  etiqueta = 'Pasos',
  className,
}: Props) {
  const items = pasos.map(datos);
  const estado = (i: number): EstadoPaso =>
    items[i]?.estado ?? (i < actual ? 'hecho' : i === actual ? 'actual' : 'pendiente');
  const abrible = (i: number) => !!abrir && (libre || estado(i) === 'hecho') && i !== actual;
  // Con notas o acciones, en el celular van en columna para que se lean completas
  const rico = items.some((p) => p.nota || p.accion);
  const titulo = rotulo ?? (actual >= 0 && `Paso ${actual + 1} de ${items.length} · ${items[actual]?.t}`);
  const avance = progreso == null ? null : Math.min(100, Math.max(0, Math.round(progreso)));
  // Sin `abrir` los pasos solo informan (PACS): grupo con texto, no navegación con botones apagados
  const Raiz = abrir ? 'nav' : 'div';

  return (
    <Raiz aria-label={etiqueta} role={abrir ? undefined : 'group'} className={cn('grid gap-2', className)}>
      {(titulo || avance != null) && (
        <p aria-live="polite" className={cn(ANTETITULO, 'm-0 flex justify-between gap-2')}>
          <span className="min-w-0 break-words">{titulo}</span>
          {avance != null && <b className="text-foreground tabular-nums">{avance}%</b>}
        </p>
      )}
      {avance != null && (
        <div
          role="progressbar"
          aria-label={typeof rotulo === 'string' ? rotulo : 'Avance'}
          aria-valuenow={avance}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-primary/15"
        >
          {/* El ancho es un dato, no un estilo: escala la barra completa */}
          <div
            className="h-full origin-left rounded-full bg-primary transition-transform duration-500"
            style={{ transform: `scaleX(${avance / 100})` }}
          />
        </div>
      )}
      <ol
        className={cn(
          'm-0 grid list-none gap-2 p-0',
          vertical ? '-mx-2 grid-flow-row' : 'auto-cols-fr grid-flow-col',
          !vertical && rico && 'max-sm:grid-flow-row',
        )}
      >
        {items.map((p, i) => {
          const e = estado(i),
            ahora = i === actual,
            Caja = abrir ? 'button' : 'div',
            [ico, color] = ICONO[e] ?? ICONO.pendiente!;
          return (
            <li
              key={`${i}-${p.t}`}
              aria-current={ahora ? 'step' : undefined}
              className="grid min-w-0 content-start gap-2"
            >
              <Caja
                {...(abrir ? { type: 'button' as const, disabled: !abrible(i), onClick: () => abrir(i) } : {})}
                className={cn(
                  'w-full min-w-0 rounded-md text-left text-xs text-muted-foreground transition-colors disabled:cursor-default pointer-coarse:min-h-12',
                  abrible(i) && 'cursor-pointer hover:text-foreground',
                  ahora && 'font-semibold text-foreground',
                  (e === 'hecho' || e === 'detenido') && 'text-foreground',
                  vertical ? 'flex items-center gap-2 p-2 text-sm' : 'grid content-start gap-2 py-2',
                  vertical && ahora && 'bg-primary/10',
                  vertical && abrible(i) && 'hover:bg-primary/5',
                  FOCO,
                )}
              >
                {vertical ? (
                  <Icono n={ico} className={cn('size-4 flex-none', ahora ? 'text-primary' : color)} />
                ) : (
                  <span aria-hidden className={cn('h-1 rounded-full', BARRA[e])} />
                )}
                <span className={cn('grid min-w-0 gap-2', !vertical && !rico && 'max-sm:sr-only')}>
                  <span className="inline-flex min-w-0 items-center gap-2 break-words">
                    {!vertical && (e === 'hecho' || e === 'detenido') && (
                      <Icono
                        n={e === 'hecho' ? 'check' : 'ban'}
                        className={cn('size-4 flex-none', e === 'detenido' && color)}
                      />
                    )}
                    {p.t}
                  </span>
                  {p.nota && <span className="text-xs font-normal break-words text-muted-foreground">{p.nota}</span>}
                </span>
              </Caja>
              {p.accion}
            </li>
          );
        })}
      </ol>
    </Raiz>
  );
}
