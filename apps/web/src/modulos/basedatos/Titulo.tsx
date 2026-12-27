import type { ReactNode } from 'react';
import { Icono } from '@/kit';

/** Título de cada tarjeta de Base de datos: ícono, nombre, una línea que lo explica y su acción. */
export function Titulo({ icono, titulo, sub, extra }: { icono: string; titulo: string; sub?: ReactNode; extra?: ReactNode }) {
  return (
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-4">
      <div className="grid min-w-0 flex-1 basis-56 gap-2">
        <h2 className="m-0 flex items-center gap-2 text-base font-semibold text-foreground"><Icono n={icono} className="size-5 flex-none text-primary dark:text-primary-claro" /> {titulo}</h2>
        {sub && <p className="m-0 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {extra}
    </header>
  );
}
