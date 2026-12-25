import { Link } from 'react-router-dom';
import type { ContadoresMenu } from '@ecovita/shared';
import { IconoApp } from '@/marco/apps/IconoApp';
import { nombreCorto } from '@/marco/apps/nombres';
import { rutaDe, type ModuloCrm } from '@/marco/catalogo';
import { insigniaDe } from '@/marco/insignias';
import { cn } from '@/lib/utils';

/**
 * Rejilla de la vista aplicaciones (app-4): ícono de 56 px con su color (A2, Carlos 12-dic-2026), nombre debajo en 2
 * líneas como máximo y el número pendiente arriba a la derecha, como en el menú. 4 columnas en el celular.
 */
const CELDA =
  'group/app relative flex min-w-0 flex-col items-center gap-2 rounded-lg p-2 text-center text-xs leading-tight font-medium text-foreground no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring';
const NUMERO =
  'absolute top-0 right-1/2 grid h-6 min-w-6 translate-x-8 place-items-center rounded-full px-1 text-2xs font-bold tabular-nums ring-2 ring-background';

export function Rejilla({ mods, sb, etiqueta }: { mods: ModuloCrm[]; sb: ContadoresMenu | null; etiqueta: string }) {
  return (
    <ul
      aria-label={etiqueta}
      className="m-0 grid list-none grid-cols-4 gap-x-2 gap-y-4 p-0 sm:grid-cols-6 lg:grid-cols-8 xxs:grid-cols-3"
    >
      {mods.map((m) => {
        const n = insigniaDe(m.k, sb);
        return (
          <li key={m.k} className="min-w-0">
            <Link to={rutaDe(m)} className={CELDA} title={n ? `${m.l} · ${n[2]}` : m.l}>
              <IconoApp clave={m.k} icono={m.i} />
              <span className="line-clamp-2 w-full break-words hyphens-auto">{nombreCorto(m.k, m.l)}</span>
              {n && (
                <span
                  className={cn(
                    NUMERO,
                    n[1] === 'danger' ? 'bg-destructive text-destructive-foreground' : 'bg-foreground text-background',
                  )}
                >
                  {n[0] > 99 ? '99+' : n[0]}
                  <span className="sr-only"> ({n[2]})</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Fila deslizable de recientes: ícono chico y nombre. */
export function Fichas({ mods, etiqueta }: { mods: ModuloCrm[]; etiqueta: string }) {
  return (
    <ul aria-label={etiqueta} className="m-0 scroll-oculto flex list-none gap-2 overflow-x-auto p-0 pb-2">
      {mods.map((m) => (
        <li key={m.k} className="shrink-0">
          <Link
            to={rutaDe(m)}
            className="group/app flex min-h-12 items-center gap-2 rounded-full border border-border bg-card py-2 pr-4 pl-2 text-sm font-medium text-foreground no-underline outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <IconoApp clave={m.k} icono={m.i} chico className="rounded-full" />
            {nombreCorto(m.k, m.l)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
