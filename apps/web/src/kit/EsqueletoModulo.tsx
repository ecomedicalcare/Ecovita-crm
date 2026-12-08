import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Esqueleto de carga de un módulo (plan de rendimiento, fase 2; Carlos, 8-dic-2026). Se ve al instante mientras llega
 * el código de la pantalla. Tiene la forma de un módulo del kit: cabecera con ícono y título, cifras, pestañas, filtros
 * y la lista. Usa los mismos contenedores (`ck-page`, `ck-header`, `ck-card`), así que ocupa el mismo lugar que la
 * pantalla real y al llegar no salta nada. Solo respira si nadie apagó el movimiento.
 */
const BARRA = 'animate-none animable:animate-pulse bg-foreground/8 dark:bg-foreground/12';

export function EsqueletoModulo({ cifras = 3, pestanas = true, filas = 6 }: { cifras?: number; pestanas?: boolean; filas?: number }) {
  return (
    <div className="ck-page ck-apilado" aria-busy="true" aria-label="Cargando" role="status" data-esqueleto>
      <header className="ck-header">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Skeleton className={cn(BARRA, 'size-11 flex-none rounded-xl')} />
          <div className="grid min-w-0 flex-1 gap-2">
            <Skeleton className={cn(BARRA, 'h-8 w-2/5 min-w-32')} />
            <Skeleton className={cn(BARRA, 'h-3.5 w-1/2 min-w-40')} />
            <Skeleton className={cn(BARRA, 'h-3.5 w-1/3 min-w-32')} />
          </div>
        </div>
        <Skeleton className={cn(BARRA, 'h-10 w-36 rounded-xl max-sm:w-full')} />
      </header>
      {cifras > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cifras }, (_, i) => (
            <div key={i} className="ck-card flex items-center gap-3 p-4">
              <Skeleton className={cn(BARRA, 'size-10 flex-none rounded-xl')} />
              <div className="grid flex-1 gap-2">
                <Skeleton className={cn(BARRA, 'h-3 w-2/3')} />
                <Skeleton className={cn(BARRA, 'h-5 w-1/2')} />
              </div>
            </div>
          ))}
        </div>
      )}
      {pestanas && (
        <div className="flex gap-2 overflow-hidden">
          {[24, 28, 20, 24].map((w, i) => <Skeleton key={i} className={cn(BARRA, 'h-10 flex-none rounded-full', ANCHOS[w])} />)}
        </div>
      )}
      <div className="flex gap-2">
        <Skeleton className={cn(BARRA, 'h-10 min-w-0 flex-1 rounded-xl')} />
        <Skeleton className={cn(BARRA, 'h-10 w-32 rounded-xl max-sm:hidden')} />
      </div>
      <div className="ck-card grid gap-3 p-4">
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className={cn(BARRA, 'size-8 flex-none rounded-full')} />
            <Skeleton className={cn(BARRA, 'h-4 flex-1')} />
            <Skeleton className={cn(BARRA, 'h-4 w-1/5 max-sm:hidden')} />
            <Skeleton className={cn(BARRA, 'h-8 w-16 rounded-lg')} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Anchos fijos de las pestañas de muestra (clases completas para que Tailwind las vea). */
const ANCHOS: Record<number, string> = { 20: 'w-20', 24: 'w-24', 28: 'w-28' };
