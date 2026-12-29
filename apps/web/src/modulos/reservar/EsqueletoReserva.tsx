import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { VIDRIO } from '@/components/ecognia/Validacion';

/**
 * Esqueleto de /reservar mientras llegan los servicios (UI-RS-003, auditoría 29-dic-2026): la misma forma del paso 1
 * (cabecera, pasos, título, buscador y servicios en dos columnas con «Su cita» al lado) para que nada salte al cargar.
 */
export function EsqueletoReserva() {
  return (
    <section aria-busy="true" aria-label="Cargando la reserva" className={cn(VIDRIO, 'grid gap-6 p-6 max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none max-md:backdrop-blur-none')}>
      <div className="flex items-center gap-4"><Skeleton className="size-12 rounded-xl" /><div className="grid flex-1 gap-2"><Skeleton className="h-5 w-48" /><Skeleton className="h-4 w-32" /></div></div>
      <Skeleton className="h-2 w-full rounded-full" />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
        <div className="grid gap-4 lg:col-span-2">
          <Skeleton className="h-6 w-64" /><Skeleton className="h-4 w-80 max-w-full" /><Skeleton className="h-12 w-full" />
          <div className="grid gap-2 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
        </div>
        <Skeleton className="h-48 max-lg:hidden" />
      </div>
    </section>
  );
}
