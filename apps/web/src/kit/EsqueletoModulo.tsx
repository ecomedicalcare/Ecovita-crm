import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Brillo } from './Brillo';

/**
 * Esqueleto de carga de un módulo (plan de rendimiento, fase 2; Carlos, 8-dic-2026). Se ve al instante mientras llega
 * el código de la pantalla. Tiene la forma de un módulo del kit: cabecera con ícono y título, cifras, pestañas, filtros
 * y la lista. Usa los mismos contenedores (`ck-page`, `ck-header`, `ck-card`), así que ocupa el mismo lugar que la
 * pantalla real y al llegar no salta nada.
 *
 * Forma de cada pantalla (mov-8, T3): la ruta trae sus cifras, pestañas y filas de modulos/esqueletos.ts (medidas con
 * datos ficticios); sin lista, un bloque. Un solo brillo cruza todo el esqueleto, y solo si el movimiento está encendido.
 */
const BARRA = 'animate-none bg-foreground/8 dark:bg-foreground/12';
export interface FormaEsqueleto {
  cifras?: number;
  pestanas?: boolean;
  filas?: number;
  debajo?: boolean;
  bajas?: boolean;
}
const COLUMNAS: Record<number, string> = {
  1: '',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
};

export function EsqueletoModulo({
  cifras = 3,
  pestanas = true,
  filas = 6,
  debajo = false,
  bajas = false,
}: FormaEsqueleto) {
  // Cifras como tarjetas de tablero o como pastillas bajas de una lista, arriba o debajo de las pestañas (lo medido)
  const cifrasBloque = (
    <>
      {cifras > 0 && !bajas && (
        <div className={cn('grid gap-3', COLUMNAS[Math.min(cifras, 4)])}>
          {Array.from({ length: cifras }, (_, i) => (
            <div key={i} className="ck-card flex items-center gap-3 p-4">
              <Skeleton className={cn(BARRA, 'size-10 flex-none rounded-lg')} />
              <div className="grid flex-1 gap-2">
                <Skeleton className={cn(BARRA, 'h-3 w-2/3')} />
                <Skeleton className={cn(BARRA, 'h-5 w-1/2')} />
              </div>
            </div>
          ))}
        </div>
      )}
      {cifras > 0 && bajas && (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: cifras }, (_, i) => (
            <Skeleton key={i} className={cn(BARRA, 'h-11 w-36 rounded-lg')} />
          ))}
        </div>
      )}
    </>
  );
  return (
    <div
      className="ck-page ck-apilado relative overflow-hidden"
      aria-busy="true"
      aria-label="Cargando"
      role="status"
      data-esqueleto
    >
      <header className="ck-header">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Skeleton className={cn(BARRA, 'size-11 flex-none rounded-lg')} />
          <div className="grid min-w-0 flex-1 gap-2">
            <Skeleton className={cn(BARRA, 'h-8 w-2/5 min-w-32')} />
            <Skeleton className={cn(BARRA, 'h-3.5 w-1/2 min-w-40')} />
            <Skeleton className={cn(BARRA, 'h-3.5 w-1/3 min-w-32')} />
          </div>
        </div>
        <Skeleton className={cn(BARRA, 'h-10 w-36 rounded-lg max-sm:w-full')} />
      </header>
      {!debajo && cifrasBloque}
      {pestanas && (
        <div className="flex gap-2 overflow-hidden">
          {[24, 28, 20, 24].map((w, i) => (
            <Skeleton key={i} className={cn(BARRA, 'h-10 flex-none rounded-full', ANCHOS[w])} />
          ))}
        </div>
      )}
      {debajo && cifrasBloque}
      {filas > 0 ? (
        <>
          <div className="flex gap-2">
            <Skeleton className={cn(BARRA, 'h-10 min-w-0 flex-1 rounded-lg')} />
            <Skeleton className={cn(BARRA, 'h-10 w-32 rounded-lg max-sm:hidden')} />
          </div>
          <div className="ck-card grid gap-3 p-4">
            {Array.from({ length: filas }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className={cn(BARRA, 'size-8 flex-none rounded-full')} />
                <Skeleton className={cn(BARRA, 'h-4 flex-1')} />
                <Skeleton className={cn(BARRA, 'h-4 w-1/5 max-sm:hidden')} />
                <Skeleton className={cn(BARRA, 'h-8 w-16 rounded-md')} />
              </div>
            ))}
          </div>
        </>
      ) : (
        // Pantalla sin lista (tablero, calendario, formulario): un bloque del tamaño de su contenido principal
        <div className="ck-card p-4">
          <Skeleton className={cn(BARRA, 'h-72 w-full rounded-lg')} />
        </div>
      )}
      <Brillo />
    </div>
  );
}

/** Anchos fijos de las pestañas de muestra (clases completas para que Tailwind las vea). */
const ANCHOS: Record<number, string> = { 20: 'w-20', 24: 'w-24', 28: 'w-28' };
