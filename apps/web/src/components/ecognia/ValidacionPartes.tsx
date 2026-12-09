import type { ReactNode } from 'react';
import { Icono } from '@/kit/Icono';
import { cn } from '@/lib/utils';
import { SUAVE, TEXTO, type Tono } from './tonos';

/**
 * Partes de la tarjeta de una validación pública (ronda id-6): la tarjeta, el estado con su sello, el número con sus
 * etiquetas, las secciones con datos, la firma y el sello del médico y el anillo de vigencia. Todo con los tokens del
 * kit, en claro y oscuro, de 240 a 1440 px.
 */
export type TonoValidacion = Extract<Tono, 'ok' | 'aviso' | 'peligro' | 'neutro'>;

/** Relleno del sello: el color semántico con texto blanco legible. */
const SELLO: Record<TonoValidacion, string> = {
  ok: 'bg-ok-relleno',
  aviso: 'bg-aviso',
  peligro: 'bg-destructive',
  neutro: 'bg-muted-foreground',
};
/** Trazo del anillo de vigencia. */
const TRAZO: Record<TonoValidacion, string> = {
  ok: 'text-ok',
  aviso: 'text-aviso',
  peligro: 'text-destructive',
  neutro: 'text-muted-foreground',
};
const MARGEN = 'px-4 sm:px-6';

/** La tarjeta del documento. */
export function TarjetaValidacion({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <article
      className={cn(
        'overflow-hidden rounded-3xl border border-border/80 bg-card/90 pb-1 shadow-lg backdrop-blur-xl animable:animate-entra',
        className,
      )}
    >
      {children}
    </article>
  );
}

/** Estado del documento (válido, vencido, anulado…): sello, título, explicación y, a la derecha, el anillo. */
export function EstadoValidacion({
  tono,
  icono,
  titulo,
  extra,
  children,
}: {
  tono: TonoValidacion;
  icono: string;
  titulo: string;
  extra?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        'mx-3 mt-3 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border p-4 max-sm:flex-col max-sm:text-center sm:mx-4 sm:mt-4',
        SUAVE[tono],
      )}
    >
      <span
        className={cn(
          'grid size-14 flex-none place-items-center rounded-full text-white shadow-md',
          SELLO[tono],
          tono === 'ok' && 'animable:animate-respira',
        )}
      >
        <Icono n={icono} className="size-7" />
      </span>
      <div className="min-w-0 flex-1 sm:basis-56">
        <h1 className={cn('m-0 text-xl font-bold tracking-tight', TEXTO[tono])}>{titulo}</h1>
        {children && (
          <div className="mt-1 text-sm text-muted-foreground [&_b]:text-foreground [&_b]:tabular-nums">{children}</div>
        )}
      </div>
      {extra}
    </div>
  );
}

/** Días que le quedan al documento, como anillo (el porcentaje es la vigencia restante). */
export function AnilloVigencia({ pct, dias, tono = 'ok' }: { pct: number; dias: number; tono?: TonoValidacion }) {
  const r = 34,
    c = 2 * Math.PI * r,
    p = Math.min(100, Math.max(0, pct));
  return (
    <div
      role="img"
      aria-label={`Vigencia restante: ${dias} días`}
      className="relative size-19 flex-none max-sm:size-16"
    >
      <svg viewBox="0 0 80 80" aria-hidden="true" className={cn('size-full -rotate-90', TRAZO[tono])}>
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="opacity-20" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p / 100)}
        />
      </svg>
      <span className="absolute inset-0 grid place-content-center text-center leading-none">
        <b className="text-lg tabular-nums">{dias}</b>
        <small className="text-xs text-muted-foreground">días</small>
      </span>
    </div>
  );
}

/** Número del documento y sus etiquetas (tipo, idioma, versión). */
export function IdValidacion({ numero, children }: { numero: string; children?: ReactNode }) {
  return (
    <div className={cn(MARGEN, 'flex flex-wrap items-center gap-2 pt-4')}>
      <span className="font-mono text-base font-bold tracking-wide break-all">{numero}</span>
      {children}
    </div>
  );
}

export function EtiquetaValidacion({
  icono,
  suave,
  children,
}: {
  icono?: string;
  suave?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        suave ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-foreground',
      )}
    >
      {icono && <Icono n={icono} className="size-3.5" />}
      {children}
    </span>
  );
}

/** Una sección de la tarjeta (Paciente, Emisión, Firma…). */
export function SeccionValidacion({
  icono,
  titulo,
  extra,
  children,
}: {
  icono: string;
  titulo: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn(MARGEN, 'mt-4 border-t border-dashed border-border pt-4 pb-1 first:mt-0 first:border-t-0')}>
      <h2 className="m-0 mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        <Icono n={icono} className="size-4 flex-none" />
        {titulo}
        {extra}
      </h2>
      {children}
    </section>
  );
}

/** Lista de datos en dos columnas (una en el celular). */
export function DatosValidacion({ children }: { children: ReactNode }) {
  return <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">{children}</dl>;
}

export function DatoValidacion({
  et,
  mono,
  ancho,
  children,
}: {
  et: string;
  /** Códigos y documentos: letra de ancho fijo. */
  mono?: boolean;
  /** Ocupa las dos columnas. */
  ancho?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn('min-w-0', ancho && 'sm:col-span-2')}>
      <dt className="text-xs font-medium text-muted-foreground">{et}</dt>
      <dd className={cn('m-0 mt-0.5 font-semibold break-words', mono && 'font-mono text-sm tracking-wide')}>
        {children}
      </dd>
    </div>
  );
}

/** Firma y sello del médico sobre papel blanco (la tinta oscura se lee también en modo oscuro). */
export function FirmasValidacion({
  firma,
  sello,
  selloRedondo,
}: {
  firma?: string | null;
  sello?: string | null;
  selloRedondo?: boolean;
}) {
  if (!firma && !sello) return null;
  const papel = 'grid min-h-21 place-items-center rounded-lg border border-border bg-white px-3 py-2';
  return (
    <div className="mt-4 flex flex-wrap items-end justify-center gap-x-6 gap-y-3 border-t border-dashed border-border pt-4">
      {firma && (
        <figure className="m-0 grid justify-items-center gap-1.5">
          <span className={papel}>
            <img src={firma} alt="Firma del médico" className="max-h-19 max-w-52 object-contain" />
          </span>
          <figcaption className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Firma
          </figcaption>
        </figure>
      )}
      {sello && (
        <figure className="m-0 grid justify-items-center gap-1.5">
          <span className={papel}>
            <img
              src={sello}
              alt="Sello del médico"
              className={cn('max-h-25 max-w-30 object-contain', selloRedondo && 'rounded-full')}
            />
          </span>
          <figcaption className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Sello
          </figcaption>
        </figure>
      )}
    </div>
  );
}

/** Nota final de la tarjeta (privacidad, confidencialidad). */
export function NotaValidacion({ children }: { children: ReactNode }) {
  return (
    <p
      className={cn(
        MARGEN,
        'm-0 mt-4 flex gap-2 border-t border-border bg-muted/50 py-4 text-sm text-muted-foreground',
      )}
    >
      <Icono n="lock" className="mt-0.5 size-4 flex-none" />
      <span className="min-w-0 [&_strong]:text-foreground">{children}</span>
    </p>
  );
}
