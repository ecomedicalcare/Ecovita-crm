import type { ReactNode } from 'react';
import { Icono } from './Icono';
import { MiniBarras, MiniMedidor, MiniSerie } from './MiniSerie';
import type { Cifra } from './Cifras';
import { cn } from '@/lib/utils';

/**
 * Tarjetas de cifra (Carlos, 9-dic-2026, con su ejemplo): cada cifra clave del módulo en su propia tarjeta pequeña,
 * con ícono, etiqueta, el cambio frente al periodo anterior, la cifra grande y una mini gráfica que va con el dato
 * (barras para conteos por día, línea para tendencias, medidor para una parte de un total). Más bajas que las de un
 * tablero: arriba de la lista no deben empujarla. Si la cifra filtra la lista, la tarjeta entera es el botón.
 */
const TONO = {
  sube: 'bg-ok/12 text-ok-texto',
  baja: 'bg-destructive/10 text-destructive-texto',
  aviso: 'bg-aviso/14 text-aviso-texto',
  neutro: 'bg-muted text-muted-foreground',
} as const;

const TARJETA =
  'flex min-w-0 flex-1 basis-44 flex-col gap-2 rounded-2xl border border-solid border-border/60 bg-card p-3 text-left shadow-suave transition duration-200 ease-rebote';
const BOTON =
  'cursor-pointer hover:border-border animable:hover:-translate-y-px outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

function Grafico({ c }: { c: Cifra }) {
  const g = c.grafico;
  if (!g)
    return c.serie ? <MiniSerie v={c.serie} className="h-6.5 w-20 flex-none overflow-visible text-marca" /> : null;
  if (g.tipo === 'barras') return <MiniBarras v={g.v} />;
  if (g.tipo === 'linea') return <MiniSerie v={g.v} className="h-6.5 w-20 flex-none overflow-visible text-marca" />;
  return null;
}

export function TarjetasCifra({
  cifras,
  etiqueta = 'De un vistazo',
  extra,
  className,
}: {
  cifras: Cifra[];
  etiqueta?: string;
  extra?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn('mb-2 flex flex-wrap items-stretch gap-3 max-md:grid max-md:grid-cols-2 print:hidden', className)}
      aria-label={etiqueta}
    >
      {cifras.map((c, i) => {
        const g = c.grafico;
        const dentro = (
          <>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <i className="grid size-7 flex-none place-items-center rounded-lg bg-marca/12 text-marca not-italic [&_svg]:size-4">
                <Icono n={c.icono} />
              </i>
              <small className="min-w-0 flex-1 basis-16 text-xs leading-tight text-muted-foreground">
                {c.etiqueta}
              </small>
              {c.cambio && (
                <span
                  className={cn(
                    'flex-none rounded-full px-1.5 py-px text-2xs font-semibold tabular-nums',
                    TONO[c.cambio.tono ?? 'neutro'],
                  )}
                >
                  {c.cambio.texto}
                </span>
              )}
            </span>
            <span className="flex min-w-0 items-end justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <b className="text-2xl leading-none font-bold text-foreground tabular-nums">{c.valor}</b>
                {c.nota && <small className="mt-1 truncate text-2xs text-muted-foreground">{c.nota}</small>}
              </span>
              <span className="max-md:hidden">
                <Grafico c={c} />
              </span>
            </span>
            {g?.tipo === 'medidor' && <MiniMedidor valor={g.valor} total={g.total} />}
          </>
        );
        return c.onClick ? (
          <button key={i} type="button" className={cn(TARJETA, BOTON)} title={c.titulo} onClick={c.onClick}>
            {dentro}
          </button>
        ) : (
          <article key={i} className={TARJETA} title={c.titulo}>
            {dentro}
          </article>
        );
      })}
      {extra}
    </section>
  );
}
