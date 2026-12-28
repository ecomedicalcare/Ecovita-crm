import { Link } from 'react-router-dom';
import type { CeldaPulso } from '@ecovita/shared';
import { Icono } from './Icono';
import { FalloLinea } from './EstadoCarga';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Pulso de dinero (franja ck2-pulse de contabilidad.php del CRM): una sola tarjeta con 3–4 cifras grandes en RD$, cada
 * una con sus datos en pastillas y un enlace a donde se ve el detalle. La usan Contabilidad, Tesorería y Ventas; la API
 * arma las celdas (`CeldaPulso`). Se adapta sola: 4 → 2 → 1 columnas.
 */
/* Clases con Tailwind (antes kit/estilos/18-pulso-dinero.css). `ck-pulsod is-N` quedan (el panel de Eco las busca) y
   `ck-pulsod__big` también (la prueba de los recorridos mide que la cifra no se corte). */
const caja = (n: number) => cn('ck-card ck-pulse ck-pulsod grid max-[1100px]:grid-cols-2 max-[560px]:grid-cols-1', `is-${n}`, n === 3 ? 'grid-cols-3' : 'grid-cols-4');
const CELDA =
  'ck-pulse__cell gap-[.55rem] text-inherit no-underline hover:bg-[color-mix(in_srgb,var(--ck-acc)_6%,transparent)] focus-visible:rounded-pulso focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-marca animable:animate-pz-sube animable:transition-colors animable:duration-200 animable:ease-suave [animation-delay:calc(var(--i,0)*60ms)] [&_.ck-fact_.crm-ico]:size-3.25 [&_.ck-lbl]:inline-flex [&_.ck-lbl]:items-center [&_.ck-lbl]:gap-[.4rem] [&_.ck-lbl_.crm-ico]:size-4 [&_.ck-lbl_.crm-ico]:text-foreground max-[1100px]:nth-4:border-l-0 max-[1100px]:nth-[n+4]:border-t max-[1100px]:nth-[n+4]:border-dashed max-[1100px]:nth-[n+4]:border-border max-[560px]:px-[1.1rem] max-[560px]:py-[.95rem] max-[560px]:not-first:border-t max-[560px]:not-first:border-l-0 max-[560px]:not-first:border-dashed max-[560px]:not-first:border-border';
const GRANDE =
  'ck-pulsod__big overflow-hidden bg-linear-135/srgb from-foreground from-30% to-marca bg-clip-text text-pulso leading-[1.05] font-extrabold tracking-[-.03em] text-ellipsis whitespace-nowrap text-transparent tabular-nums [&>small]:mr-0.5 [&>small]:text-[.5em] [&>small]:tracking-normal [&>small]:[-webkit-text-fill-color:var(--ck-muted)]';
const NEGATIVO = 'bg-none text-tl-danger [-webkit-text-fill-color:var(--color-tl-danger)]';

const num = (v: number) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function PulsoDinero({ celdas, etiqueta = 'Pulso financiero', error, onReintentar }:
  { celdas: CeldaPulso[] | undefined; etiqueta?: string; error?: string | null; onReintentar?: () => unknown }) {
  if (!celdas && error) return <FalloLinea mensaje={`No se pudo cargar el ${etiqueta.toLowerCase()}`} onReintentar={onReintentar} />;
  if (!celdas) return <PulsoCargando etiqueta={etiqueta} />;
  return (
    <section className={caja(celdas.length)} aria-label={etiqueta} aria-live="polite">
      {celdas.map((c, i) => (
        <Link key={c.clave} to={c.ruta} className={CELDA} style={{ ['--i' as string]: i }}>
          <span className="ck-lbl"><Icono n={c.icono} /> {c.etiqueta}</span>
          <span className={cn(GRANDE, c.valor < 0 && NEGATIVO)}><small>RD$</small> {c.valor < 0 ? '−' : ''}{num(c.valor)}</span>
          {c.datos.length > 0 && <span className="ck-facts">{c.datos.map((d, j) => (
            <span key={j} className={`ck-fact${d.tono ? ` ck-fact--${d.tono}` : ''}`}>{d.icono && <Icono n={d.icono} />}{d.texto}</span>))}</span>}
        </Link>))}
    </section>
  );
}

/** Mientras llegan las cifras: las mismas 4 celdas con el alto de las reales, para que lo de abajo no salte
 * (plan de rendimiento, fase 2). */
const BARRA = 'animate-none animable:animate-pulse bg-foreground/8 dark:bg-foreground/12';
function PulsoCargando({ etiqueta }: { etiqueta: string }) {
  return (
    <section className={caja(4)} aria-label={etiqueta} aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={CELDA}>
          <Skeleton className={`${BARRA} h-3.5 w-1/2`} />
          <Skeleton className={`${BARRA} h-8 w-3/4`} />
          <Skeleton className={`${BARRA} h-6 w-2/3 rounded-full`} />
        </div>
      ))}
    </section>
  );
}

