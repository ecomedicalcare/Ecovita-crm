import type { ItemCat } from '@ecovita/shared';
import { Icono } from '@/kit';
import { NIVEL, conStock, faltaStock, nivel, num, pctStock } from './util';

/**
 * Agenda o existencia de un ítem (detalleHtml de item.js): el servicio muestra lo que ocupa en la agenda; el producto con
 * inventario, cuánto hay, la barra de nivel (como Inventario: el mínimo a la mitad) y cuánto falta para agotarse.
 */
export function NivelStock({ it }: { it: ItemCat }) {
  if (conStock(it)) {
    const n = nivel(it), nv = NIVEL[n], pct = pctStock(it), falta = faltaStock(it);
    return (
      <span className={`it-stock is-${n}`} style={{ ['--k' as string]: nv.c }} title={falta}>
        <span className="it-stock__n"><b>{num(it.stock_actual)}</b> <small>{it.unidad_abrev || 'und.'}</small><em>{n === 'ok' ? 'En existencia' : nv.l}</em></span>
        <span className="it-stock__bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={falta}>
          <i style={{ width: `${pct}%` }} />{it.stock_minimo > 0 && <u aria-hidden="true" />}</span>
        <small className="it-stock__f">{it.stock_minimo > 0 ? `mín. ${num(it.stock_minimo)}` : 'sin mínimo'}</small>
      </span>);
  }
  if (it.tipo_item === 'producto') return <span className="it-dur ck-muted"><Icono n="package-open" /> Sin control de stock</span>;
  return it.duracion_minutos > 0 ? <span className="it-dur"><Icono n="clock" /> <b>{it.duracion_minutos} min</b> <small>en la agenda</small></span> : <span className="it-dur ck-muted"><Icono n="clock" /> Sin duración</span>;
}
