import type { ReactNode } from 'react';
import { Icono } from '@/kit/Icono';
import { MiniBarras, MiniMedidor, MiniSerie } from '@/kit/MiniSerie';
import type { Cifra } from '@/kit/Cifras';
import { cn } from '@/lib/utils';

/**
 * Tarjeta de cifra (ui-3 D3, Carlos 11-dic-2026): una de las dos piezas de cifras de Ecognia. La otra es la pastilla
 * `Cifras` de las páginas. Lleva ícono, etiqueta, el cambio frente al periodo anterior, la cifra grande, una nota y la
 * mini gráfica que va con el dato (barras para conteos por día, línea para tendencias, medidor para una parte de un
 * total). Reúne a las antiguas `TarjetasCifra`, `KpiChispa` (Inicio) y `Kpi` (Reportes).
 * - `grande`: para los paneles (Inicio, Reportes): la gráfica más grande, al lado de la cifra y también en el celular
 *   (ui-6b, Carlos 12-dic-2026: tarjetas más bajas, mismo relleno de 16 px que las demás).
 * - Si la cifra filtra la lista o abre su módulo (`onClick`), la tarjeta entera es el botón.
 */
const TONO = {
  sube: 'bg-ok/12 text-ok-texto',
  baja: 'bg-destructive/10 text-destructive-texto',
  aviso: 'bg-aviso/14 text-aviso-texto',
  neutro: 'bg-muted text-muted-foreground',
} as const;

const TARJETA =
  '@container flex min-w-0 flex-1 basis-44 flex-col gap-2 rounded-2xl border border-solid border-border/60 bg-card p-4 text-left shadow-elev-1 transition-transform duration-180 ease-rebote';
const BOTON =
  'cursor-pointer hover:border-border animable:hover:-translate-y-px outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
const NEUTRO = 'neutro' as const;
const LINEA = 'h-6 w-20 flex-none overflow-visible text-marca';
const ANCHA = 'h-8 w-24 flex-none overflow-visible text-marca';

/** El cambio frente al periodo anterior, con su tono. `inv`: «menos es mejor» (cancelación, gastos). */
export function cambioCifra(
  delta: number | null | undefined,
  { unidad = '%', sufijo = '', inv = false } = {},
): Cifra['cambio'] {
  if (delta === null || delta === undefined) return undefined;
  const bueno = inv ? delta <= 0 : delta >= 0;
  return {
    texto: `${delta > 0 ? '+' : ''}${delta}${unidad}${sufijo}`,
    tono: delta === 0 ? 'neutro' : bueno ? 'sube' : 'baja',
  };
}

function Grafico({ c, grande }: { c: Cifra; grande?: boolean }) {
  const g = c.grafico,
    clase = grande ? ANCHA : LINEA;
  if (!g) return c.serie ? <MiniSerie v={c.serie} className={clase} punto={!grande} /> : null;
  if (g.tipo === 'barras')
    return <MiniBarras v={g.v} className={grande ? 'h-8 w-24 flex-none text-marca' : undefined} />;
  if (g.tipo === 'linea') return <MiniSerie v={g.v} className={clase} punto={!grande} />;
  return null;
}

export function TarjetaCifra({
  c,
  grande,
  className,
  children,
}: {
  c: Cifra;
  grande?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const g = c.grafico;
  const dentro = (
    <>
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <i className="grid size-8 flex-none place-items-center rounded-md bg-marca/12 text-marca not-italic [&_svg]:size-4">
          <Icono n={c.icono} />
        </i>
        <small className="min-w-0 flex-1 basis-16 text-apoyo text-muted-foreground">{c.etiqueta}</small>
        {c.cambio && (
          <span
            className={cn(
              'flex-none rounded-full px-2 text-antetitulo tracking-normal normal-case tabular-nums',
              TONO[c.cambio.tono ?? NEUTRO],
            )}
          >
            {c.cambio.texto}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-wrap items-end justify-between gap-2">
        {/* Sin min-w-0: si la cifra no cabe junto a la minigráfica, la gráfica baja de línea (RES-003) */}
        <span className="flex flex-col">
          <b
            className={cn(
              // Cifra un paso menor en tarjetas angostas: nunca se sale del relleno (RES-003)
              'text-2xl font-bold whitespace-nowrap tabular-nums @cifra:text-cifra',
              c.alerta ? 'text-destructive-texto' : 'text-foreground',
            )}
          >
            {c.valor}
          </b>
          {c.nota && <small className="mt-2 text-apoyo text-pretty text-muted-foreground">{c.nota}</small>}
        </span>
        {grande ? (
          <Grafico c={c} grande />
        ) : (
          <span className="max-md:hidden">
            <Grafico c={c} />
          </span>
        )}
      </span>
      {g?.tipo === 'medidor' && <MiniMedidor valor={g.valor} total={g.total} />}
      {children}
    </>
  );
  return c.onClick ? (
    <button type="button" className={cn(TARJETA, BOTON, className)} title={c.titulo} onClick={c.onClick}>
      {dentro}
    </button>
  ) : (
    <article className={cn(TARJETA, className)} title={c.titulo}>
      {dentro}
    </article>
  );
}

/** La fila de tarjetas de cifra de una página (arriba de la lista, más bajas que las de un tablero). */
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
    <section className={cn('flex flex-wrap items-stretch gap-2 print:hidden', className)} aria-label={etiqueta}>
      {cifras.map((c, i) => (
        <TarjetaCifra key={i} c={c} />
      ))}
      {extra}
    </section>
  );
}
