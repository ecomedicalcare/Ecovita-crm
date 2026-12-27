import type { ReactNode } from 'react';
import { Icono } from '@/kit/Icono';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { sinPermiso } from '@/lib/consulta';

/**
 * Estado vacío (ui-3 D4, Carlos 11-dic-2026): una sola pieza con tres casos.
 * - `vacio` (por defecto): aún no hay datos; `accion` lleva el botón de crear.
 * - `sinResultados`: hay datos pero el filtro no deja ninguno; con `onLimpiar` sale «Limpiar filtros».
 * - `error`: no se pudo cargar; con `onReintentar` sale «Reintentar». Si el error fue un 403 (falta un permiso),
 *   reintentar no sirve: sale un candado y ningún botón (EST-005).
 * El ícono va en un círculo quieto (sin la mancha que se movía).
 */
export type CasoVacio = 'vacio' | 'sinResultados' | 'error';

const ICONO: Record<CasoVacio, string> = { vacio: 'inbox', sinResultados: 'search-x', error: 'circle-x' };

export function Vacio({
  caso = 'vacio',
  icono,
  titulo,
  detalle,
  accion,
  onLimpiar,
  onReintentar,
  className,
}: {
  caso?: CasoVacio;
  icono?: string;
  titulo: string;
  detalle?: ReactNode;
  accion?: ReactNode;
  onLimpiar?: () => void;
  onReintentar?: () => unknown;
  className?: string;
}) {
  const prohibido = caso === 'error' && typeof detalle === 'string' && sinPermiso.has(detalle);
  const error = caso === 'error' && !prohibido;
  const acciones = prohibido ? undefined : accion;
  return (
    <div className={cn('grid justify-items-center gap-4 px-4 py-12 text-center', className)}>
      <span
        aria-hidden
        className={cn(
          'grid size-16 place-items-center rounded-full [&>svg]:size-8',
          caso === 'error' ? 'bg-destructive/10 text-destructive-texto' : 'bg-muted text-muted-foreground',
        )}
      >
        <Icono n={prohibido ? 'lock' : (icono ?? ICONO[caso])} />
      </span>
      <div className="grid max-w-sm gap-2">
        <p className="m-0 text-base font-semibold text-foreground">{titulo}</p>
        {detalle && <p className="m-0 text-sm text-muted-foreground">{detalle}</p>}
      </div>
      {(acciones || onLimpiar || (error && onReintentar)) && (
        <div className="flex flex-wrap justify-center gap-2 pointer-coarse:*:min-h-12">
          {caso === 'sinResultados' && onLimpiar && (
            <Button variant="outline" onClick={onLimpiar}>
              <Icono n="filter-x" /> Limpiar filtros
            </Button>
          )}
          {error && onReintentar && (
            <Button variant="outline" data-ck-retry onClick={() => void onReintentar()}>
              <Icono n="rotate-ccw" /> Reintentar
            </Button>
          )}
          {acciones}
        </div>
      )}
    </div>
  );
}
