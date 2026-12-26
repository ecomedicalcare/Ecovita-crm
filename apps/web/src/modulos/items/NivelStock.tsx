import type { ItemCat } from '@ecovita/shared';
import { Icono } from '@/kit';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { SUB } from './clases';
import { NIVEL, conStock, faltaStock, nivel, num, pctStock } from './util';

/**
 * Agenda o existencia de un ítem: el servicio muestra lo que ocupa en la agenda; el producto con inventario, cuánto hay,
 * la barra de nivel (como Inventario: el mínimo a la mitad) y cuánto falta para agotarse. `barra` deja solo la barra
 * (la ficha pone la cifra grande aparte). La cifra va con el texto legible del tono; la barra, con el color del estado.
 */
export function NivelStock({ it, barra }: { it: ItemCat; barra?: boolean }) {
  if (conStock(it)) {
    const n = nivel(it), nv = NIVEL[n], pct = pctStock(it), falta = faltaStock(it);
    return (
      <span className={cn('flex w-full min-w-0 flex-col gap-1', !barra && 'max-w-44')} style={{ ['--k' as string]: nv.c }} title={falta}>
        {!barra && <span className="flex flex-wrap items-baseline gap-x-1">
          <b className={cn('tabular-nums', TEXTO[nv.tono])}>{num(it.stock_actual)}</b> <small className={SUB}>{it.unidad_abrev || 'und.'}</small>
          <em className={cn('text-xs font-bold not-italic', TEXTO[nv.tono])}>{n === 'ok' ? 'En existencia' : nv.l}</em></span>}
        <span className={cn('relative block overflow-hidden rounded-full bg-k/15', barra ? 'h-2' : 'h-1.5')} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={falta}>
          <i className="block h-full origin-left rounded-full bg-k animable:animate-it-barra" style={{ width: `${pct}%` }} />
          {it.stock_minimo > 0 && <u className="absolute inset-y-0 left-1/2 w-0.5 bg-card" aria-hidden="true" />}</span>
        {!barra && <small className={SUB}>{it.stock_minimo > 0 ? `mín. ${num(it.stock_minimo)}` : 'sin mínimo'}</small>}
      </span>);
  }
  const ico = 'inline-flex flex-wrap items-center gap-1 text-sm [&>svg]:size-3.5';
  if (it.tipo_item === 'producto') return <span className={cn(ico, 'text-muted-foreground')}><Icono n="package-open" /> Sin control de stock</span>;
  return it.duracion_minutos > 0 ? <span className={ico}><Icono n="clock" /> <b>{it.duracion_minutos} min</b> <small className={SUB}>en la agenda</small></span>
    : <span className={cn(ico, 'text-muted-foreground')}><Icono n="clock" /> Sin duración</span>;
}
