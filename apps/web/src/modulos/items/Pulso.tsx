import type { PulsoItems, VistaItem } from '@ecovita/shared';
import { Cargando, CeldaResumen, Contador, Icono, Leyenda, ListaBarras, Resumen, nf, type Cifra } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { COLOR_TIPO, ENLACE, NOTA, SUB } from './clases';
import { hace, rd } from './util';

/** Pulso del catálogo: totales, ítems por categoría, salud del stock y valor del inventario. Cada cifra filtra. */
interface Props { d: PulsoItems | undefined; vista: (v: VistaItem) => void; estado: (e: 'inactivo') => void; categoria: (id: number) => void }
const SALUD = { agotados: '#dc2626', bajos: '#d97706', bien: '#059669' } as const;

export function PulsoItemsCard({ d, vista, estado, categoria }: Props) {
  if (!d) return <Resumen ocupado><Cargando /></Resumen>;
  const k = d.n, bien = Math.max(0, k.inv_total - k.stock_bajo), bajos = Math.max(0, k.stock_bajo - k.agotados), tot = Math.max(1, k.inv_total);
  const partes = [[k.agotados, SALUD.agotados, 'Agotados'], [bajos, SALUD.bajos, 'Bajo mínimo'], [bien, SALUD.bien, 'Bien']] as const;
  return (
    <Resumen>
      <CeldaResumen titulo="Ítems en el catálogo">
        <span className="text-3xl font-extrabold tabular-nums"><Contador valor={k.total} /></span>
        <div className="flex flex-wrap gap-2">
          <Chip color={COLOR_TIPO.servicio} icono="stethoscope" onClick={() => vista('servicio')}><b>{nf(k.servicios)}</b> servicio(s)</Chip>
          <Chip color={COLOR_TIPO.producto} icono="package" onClick={() => vista('producto')}><b>{nf(k.productos)}</b> producto(s)</Chip>
          {k.inactivos > 0 && <Chip icono="eye-off" onClick={() => estado('inactivo')}><b>{nf(k.inactivos)}</b> inactivo(s)</Chip>}
        </div>
        <p className={NOTA}>{k.precio_prom > 0 ? <><Icono n="badge-dollar-sign" /><span>Precio promedio de un servicio: <b>{rd(k.precio_prom)}</b>
          {k.sin_precio > 0 && <> · <button type="button" className={ENLACE} onClick={() => vista('sin_precio')}>{nf(k.sin_precio)} sin precio</button></>}</span></>
          : <><Icono n="info" /><span>Aún no hay servicios con precio.{k.sin_precio > 0 && <> <button type="button" className={ENLACE} onClick={() => vista('sin_precio')}>{nf(k.sin_precio)} sin precio</button></>}</span></>}</p>
      </CeldaResumen>
      <CeldaResumen titulo="Ítems por categoría">
        <ListaBarras etiqueta="Ítems por categoría" vacio="Todavía no hay ítems clasificados."
          filas={d.categorias.slice(0, 7).map((c) => ({ clave: c.id, etiqueta: c.nombre, n: c.n, texto: nf(c.n), onClick: () => categoria(c.id), titulo: `Ver ${c.nombre}` }))} />
        {d.sin_categoria > 0 && <small className={SUB}>{nf(d.sin_categoria)} sin categoría</small>}
      </CeldaResumen>
      <CeldaResumen titulo={<>Salud del stock <small className="font-semibold tracking-normal normal-case">(productos con inventario)</small></>}>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Productos por estado del stock">
          {partes.map(([v, c, l]) => <i key={l} className="block h-full" style={{ background: c, width: `${(v / tot) * 100}%` }} title={`${l}: ${v}`} />)}</div>
        <Leyenda items={partes.map(([v, c, l]) => ({ etiqueta: l === 'Agotados' && k.stock_bajo > 0 ? <button type="button" className={ENLACE} onClick={() => vista('stock_bajo')}>{l}</button> : l, valor: nf(v), color: c }))} />
        <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-dashed border-border pt-2">
          <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">Valor del inventario</span><b className="text-lg whitespace-nowrap tabular-nums">{rd(k.valor_inv)}</b></div>
        {k.actualizado && <small className={`${SUB} inline-flex items-center gap-1 [&>svg]:size-3.5`}><Icono n="history" /> Último cambio {hace(k.actualizado)}</small>}
      </CeldaResumen>
    </Resumen>
  );
}

/** Cifras de la franja «Pulso del catálogo»: las que filtran la lista son botones. */
export function cifrasItems(d: PulsoItems | undefined, vista: (v: VistaItem) => void): Cifra[] {
  const k = d?.n, n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  return [
    { icono: 'layers', etiqueta: 'En el catálogo', valor: n(k?.total) },
    { icono: 'stethoscope', etiqueta: 'Servicios', valor: n(k?.servicios), onClick: () => vista('servicio') },
    { icono: 'package', etiqueta: 'Productos', valor: n(k?.productos), onClick: () => vista('producto') },
    { icono: 'package-x', etiqueta: 'Stock bajo', valor: n(k?.stock_bajo), onClick: () => vista('stock_bajo') },
    { icono: 'badge-alert', etiqueta: 'Sin precio', valor: n(k?.sin_precio), onClick: () => vista('sin_precio') },
  ];
}
