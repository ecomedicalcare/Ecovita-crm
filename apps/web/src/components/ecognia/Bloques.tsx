import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from '@/kit/Icono';
import { CajaIcono } from './Insignias';
import { ICONO_TONO, SUAVE, TEXTO, type Tono } from './tonos';

/**
 * Bloques de contenido del kit (criterios de homogeneidad §4):
 * - `Dato`: indicador o cifra (etiqueta en versalitas, valor tabular, nota y cambio).
 * - `SeccionPanel`: sección de un panel, drawer o modal, con título, ícono y acción.
 * - `Pares`: lista de clave y valor.
 * - `Aviso`: mensaje en pantalla; `NotaCampo`: nota o error bajo un campo.
 */
export const ANTETITULO = 'text-xs font-semibold tracking-wider text-muted-foreground uppercase';

export function Dato({
  etiqueta,
  valor,
  icono,
  nota,
  cambio,
  grande,
  className,
}: {
  etiqueta: string;
  valor: ReactNode;
  icono?: string;
  nota?: ReactNode;
  /** Variación en %: verde si sube, rojo si baja (como texto legible). */
  cambio?: number;
  grande?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 shadow-xs',
        className,
      )}
    >
      {icono && <CajaIcono icono={icono} tamano={grande ? 'lg' : 'md'} />}
      <div className="flex min-w-0 flex-col">
        <span className={cn(ANTETITULO, 'break-words')}>{etiqueta}</span>
        <span className="flex flex-wrap items-baseline gap-x-2">
          <b className={cn('font-semibold text-foreground tabular-nums', grande ? 'text-2xl' : 'text-base')}>{valor}</b>
          {cambio != null && (
            <span className={cn('text-xs font-semibold tabular-nums', cambio >= 0 ? TEXTO.ok : TEXTO.peligro)}>
              {cambio >= 0 ? '▲' : '▼'} {Math.abs(cambio)}%
            </span>
          )}
        </span>
        {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
      </div>
    </div>
  );
}

export function SeccionPanel({
  titulo,
  icono,
  extra,
  className,
  children,
}: {
  titulo: string;
  icono?: string;
  /** Acción o dato a la derecha del título. */
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'grid min-w-0 grid-cols-1 gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0',
        className,
      )}
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground">
          {icono && <Icono n={icono} />}
          <span className="break-words">{titulo}</span>
        </h3>
        {extra}
      </header>
      {children}
    </section>
  );
}

export function Pares({
  items,
  className,
}: {
  items: { clave: ReactNode; valor: ReactNode; fuerte?: boolean }[];
  className?: string;
}) {
  return (
    <dl className={cn('m-0 grid', className)}>
      {items.map((p, i) => (
        <div
          key={i}
          className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border py-1.5 last:border-b-0"
        >
          <dt className="min-w-0 text-sm break-words text-muted-foreground">{p.clave}</dt>
          <dd
            className={cn(
              'm-0 text-right text-sm text-foreground tabular-nums',
              p.fuerte ? 'font-semibold' : 'font-medium',
            )}
          >
            {p.valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Aviso fijo en la página (ui-4 D4): cuatro tonos (info, ok, aviso, peligro), ícono y una acción opcional. Sin
 * «neutro»: la cita cancelada de «Mi cita» va en «peligro» (Carlos, 11-dic-2026). */
export type TonoAviso = Exclude<Tono, 'neutro'>;

export function Aviso({
  tono = 'info',
  titulo,
  icono,
  accion,
  className,
  children,
}: {
  tono?: TonoAviso;
  titulo?: string;
  icono?: string;
  accion?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={tono === 'peligro' ? 'alert' : 'status'}
      className={cn(
        'flex min-w-0 flex-wrap items-start gap-2 rounded-lg border p-4 text-sm text-foreground',
        SUAVE[tono],
        className,
      )}
    >
      <Icono n={icono ?? ICONO_TONO[tono]} className={cn('mt-0.5 size-4 flex-none', TEXTO[tono])} />
      <div className="grid min-w-0 flex-1 basis-48 gap-1">
        {titulo && <b className="font-semibold">{titulo}</b>}
        {children && <div className="break-words text-foreground">{children}</div>}
      </div>
      {accion && <div className="flex max-w-full flex-none items-center gap-2 self-center">{accion}</div>}
    </div>
  );
}

export function NotaCampo({
  tono = 'neutro',
  id,
  className,
  children,
}: {
  tono?: Tono;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      role={tono === 'peligro' ? 'alert' : undefined}
      className={cn('m-0 flex items-start gap-1.5 text-xs', TEXTO[tono], className)}
    >
      {tono !== 'neutro' && <Icono n={ICONO_TONO[tono]} className="mt-px size-3.5 flex-none" />}
      <span className="break-words">{children}</span>
    </p>
  );
}
