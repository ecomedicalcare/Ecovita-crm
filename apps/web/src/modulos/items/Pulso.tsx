import type { PulsoItems, VistaItem } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';
import { hace, rd } from './util';

/** Pulso del catálogo (item.php · RONDA 12): totales, ítems por categoría, salud del stock y valor del inventario. Cada cifra filtra. */
interface Props { d: PulsoItems | undefined; vista: (v: VistaItem) => void; estado: (e: 'inactivo') => void; categoria: (id: number) => void }

export function PulsoItemsCard({ d, vista, estado, categoria }: Props) {
  if (!d) return <div className="ck-card ck-pulse it-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = d.n, maxC = Math.max(1, ...d.categorias.map((c) => c.n)), bien = Math.max(0, k.inv_total - k.stock_bajo), bajos = Math.max(0, k.stock_bajo - k.agotados);
  const tot = Math.max(1, k.inv_total);
  return (
    <div className="ck-card ck-pulse it-pulse"><span className="ck-pulse__shape" aria-hidden="true" />
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Ítems en el catálogo</span>
        <span className="ck-big"><Contador valor={k.total} /></span>
        <div className="ck-facts">
          <button type="button" className="ck-fact it-fact" style={{ ['--k' as string]: '#7c3aed' }} onClick={() => vista('servicio')}><Icono n="stethoscope" /> <b>{nf(k.servicios)}</b> servicio(s)</button>
          <button type="button" className="ck-fact it-fact" style={{ ['--k' as string]: '#d97706' }} onClick={() => vista('producto')}><Icono n="package" /> <b>{nf(k.productos)}</b> producto(s)</button>
          {k.inactivos > 0 && <button type="button" className="ck-fact it-fact" style={{ ['--k' as string]: '#64748b' }} onClick={() => estado('inactivo')}><Icono n="eye-off" /> <b>{nf(k.inactivos)}</b> inactivo(s)</button>}
        </div>
        <div className="ck-note">{k.precio_prom > 0 ? <><Icono n="badge-dollar-sign" /> Precio promedio de un servicio: <b>{rd(k.precio_prom)}</b></> : <><Icono n="info" /> Aún no hay servicios con precio.</>}
          {k.sin_precio > 0 && <> · <button type="button" className="it-link" onClick={() => vista('sin_precio')}>{nf(k.sin_precio)} sin precio</button></>}</div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Ítems por categoría</span>
        <ol className="it-cats">{d.categorias.length ? d.categorias.slice(0, 7).map((c, i) => (
          <li key={c.id} style={{ ['--i' as string]: i }}><button type="button" className="it-cats__b" onClick={() => categoria(c.id)} title={`Ver ${c.nombre}`}>
            <span className="it-cats__n">{c.nombre}</span><span className="ck-bar"><i style={{ width: `${Math.round((c.n / maxC) * 100)}%` }} /></span><b>{nf(c.n)}</b></button></li>))
          : <li className="ck-muted">Todavía no hay ítems clasificados.</li>}
          {d.sin_categoria > 0 && <li className="ck-muted it-cats__sin">{nf(d.sin_categoria)} sin categoría</li>}</ol>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Salud del stock <small className="it-lbl-sub">(productos con inventario)</small></span>
        <div className="ck-meter" role="img" aria-label="Productos por estado del stock">
          {[[k.agotados, '#dc2626', 'Agotados'], [bajos, '#d97706', 'Bajo mínimo'], [bien, '#059669', 'Bien']].map(([v, c, l]) => <i key={l as string} style={{ background: c as string, width: `${((v as number) / tot) * 100}%` }} title={`${l}: ${v}`} />)}</div>
        <div className="ck-legend">
          {k.stock_bajo > 0 ? <button type="button" className="it-legbtn" style={{ ['--k' as string]: '#dc2626' }} onClick={() => vista('stock_bajo')}>Agotados <b>{nf(k.agotados)}</b></button>
            : <span style={{ ['--k' as string]: '#dc2626' }}>Agotados <b>0</b></span>}
          <span style={{ ['--k' as string]: '#d97706' }}>Bajo mínimo <b>{nf(bajos)}</b></span><span style={{ ['--k' as string]: '#059669' }}>Bien <b>{nf(bien)}</b></span></div>
        <div className="it-valor"><span className="ck-lbl">Valor del inventario</span><b>{rd(k.valor_inv)}</b></div>
        {k.actualizado && <small className="ck-muted"><Icono n="history" /> Último cambio {hace(k.actualizado)}</small>}
      </div>
    </div>
  );
}
