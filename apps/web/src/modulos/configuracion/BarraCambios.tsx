import type { ReactNode } from 'react';
import { BarraFija } from '@/kit';

/**
 * Barra fija «N cambios sin guardar · Descartar · Guardar» de las secciones de Configuraciones (Mi empresa, Horarios y las
 * de ajustes). `data-cfg-sucio` le dice al área que hay cambios antes de cambiar de sección. Un solo lugar para las tres.
 */
export function BarraCambios({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <BarraFija etiqueta="Cambios sin guardar" clase="gap-2">
      <span className="mr-1 inline-flex items-center gap-2 text-sm font-bold max-sm:hidden" data-cfg-sucio>
        <i className="size-2 rounded-full bg-aviso ring-4 ring-aviso/20" aria-hidden="true" /> {texto}
      </span>
      <span className="sr-only sm:hidden" data-cfg-sucio>{texto}</span>
      <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:flex-1">{children}</div>
    </BarraFija>
  );
}

/** «1 cambio sin guardar» / «N cambios sin guardar». */
export const textoCambios = (n: number) => (n === 1 ? '1 cambio sin guardar' : `${n} cambios sin guardar`);
