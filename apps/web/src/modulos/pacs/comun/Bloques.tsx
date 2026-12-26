import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Codigo, Icono, Tarjeta } from '@/kit';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { cn } from '@/lib/utils';
import { SECCION, SECCION_T } from './clases';

/**
 * Piezas comunes de las pantallas de PACS (decisión 7 de Carlos, twm-pacs-a): la ruta de migas, la sección con su
 * título y la cabecera de una pantalla de estudio. Las pantallas de la ronda B (informe, plantillas, nuevo) las adoptan
 * en twm-pacs-b.
 */

/** Ruta de la pantalla: «PACS › …». Cada tramo con `a` es un enlace; el último es la página actual. */
export function Migas({ tramos }: { tramos: { t: string; a?: string; icono?: string }[] }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {tramos.map((x, i) => (
          <span key={x.t + i} className="contents">
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {x.a && i < tramos.length - 1
                ? <BreadcrumbLink asChild><Link to={x.a} className="inline-flex items-center gap-2 pointer-coarse:min-h-12 [&>svg]:size-3.5">{x.icono && <Icono n={x.icono} />}{x.t}</Link></BreadcrumbLink>
                : <BreadcrumbPage>{x.t}</BreadcrumbPage>}
            </BreadcrumbItem>
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** Sección (tarjeta) de una pantalla de PACS: título con ícono gris, extra a la derecha y el contenido debajo. */
export function SeccionPacs({ titulo, icono, extra, className, children, id }: { titulo: ReactNode; icono: string; extra?: ReactNode; className?: string; children: ReactNode; id?: string }) {
  return (
    <Tarjeta libre clase={cn(SECCION, className)} id={id}>
      <h2 className={SECCION_T}><Icono n={icono} /><span className="min-w-0">{titulo}</span>{extra && <span className="ml-auto flex flex-wrap items-center gap-2">{extra}</span>}</h2>
      {children}
    </Tarjeta>
  );
}

/**
 * Cabecera de una pantalla de estudio (decisión 4): la caja de la modalidad en gris, el número, el título, una línea de
 * datos, las etiquetas y las acciones a la derecha (una sola principal). En el celular las acciones bajan.
 */
export function CabeceraEstudio({ icono, sigla, numero, titulo, datos, etiquetas, acciones }: {
  icono: string; sigla: string; numero: string; titulo: string; datos: ReactNode; etiquetas?: ReactNode; acciones?: ReactNode;
}) {
  return (
    <Tarjeta libre como="header" clase="flex flex-wrap items-start gap-4 p-4 sm:p-6">
      <span className="grid size-14 flex-none place-content-center justify-items-center gap-1 rounded-md bg-muted text-muted-foreground max-sm:size-12 [&>svg]:size-5" aria-hidden="true">
        <Icono n={icono} /><b className="text-2xs font-bold tracking-wide text-foreground">{sigla}</b>
      </span>
      <div className="grid min-w-0 flex-1 basis-64 gap-2">
        <Codigo clase="justify-self-start">{numero}</Codigo>
        <h1 className="m-0 text-xl leading-tight font-bold tracking-tight break-words sm:text-2xl">{titulo}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">{datos}</div>
        {etiquetas && <div className="flex flex-wrap items-center gap-2">{etiquetas}</div>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{acciones}</div>}
    </Tarjeta>
  );
}

/** Un dato de una ficha (etiqueta arriba, valor debajo) dentro de un <dl> de dos columnas; `ancho` ocupa las dos. */
export function DatoPacs({ t, ancho, largo, children }: { t: string; ancho?: boolean; largo?: boolean; children: ReactNode }) {
  return (
    <div className={cn('grid min-w-0 content-start gap-2', ancho && 'col-span-2')}>
      <dt className="text-xs text-muted-foreground">{t}</dt>
      <dd className={cn('m-0 min-w-0 text-sm font-semibold break-words', largo && 'whitespace-pre-wrap')}>{children}</dd>
    </div>
  );
}

/** Clase del color de cada tipo de archivo (utilidades tipo-archivo-* de tokens-pacs.css); gris si no se conoce. */
export const TIPO_ARCHIVO: Record<string, string> = {
  pdf: 'tipo-archivo-pdf', jpg: 'tipo-archivo-jpg', jpeg: 'tipo-archivo-jpg', png: 'tipo-archivo-png', webp: 'tipo-archivo-webp', gif: 'tipo-archivo-gif',
};
