import type { ComercialRep, FilaAnt, FilaCom, Tramos } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { Icono, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { DETALLE } from './clases';
import { Abrir, TablaRep, type ColRep } from './TablaRep';
import { etqFecha, rd } from './piezas';

/**
 * Tablas de los reportes comerciales con la tabla del kit (TablaRep), como Órdenes.
 * Las columnas cambian con la vista; cada fila de cliente o proveedor lleva a su estado de cuenta.
 */
type Col = ColRep<FilaCom>;
const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${nf(v, 1)} %`);
const din = (v: number | null | undefined) => (v === null || v === undefined ? '—' : rd(v));

export function columnas(d: ComercialRep): Col[] {
  const fecha = (f: FilaCom) => (/^\d{4}-\d{2}-\d{2}$/.test(f.k) ? (d.rango.agrupar === 'dia' ? `${f.k.slice(8, 10)}/${f.k.slice(5, 7)}/${f.k.slice(0, 4)}` : etqFecha(f.k, d.rango.agrupar)) : f.k);
  if (d.vista === 'ventas') return [['Fecha', fecha], ['Facturas', (f) => nf(f.n), true], ['Notas de crédito', (f) => (f.otro ? `−${rd(f.otro)}` : '—'), true], ['Neto', (f) => rd(f.neto), true],
    ['ITBIS', (f) => din(f.itbis), true], ['Total', (f) => <b>{rd(f.total)}</b>, true], ['Ganancia', (f) => din(f.ganancia), true]];
  if (d.vista === 'compras') return [['Fecha', fecha], ['Facturas', (f) => nf(f.n), true], ['Subtotal', (f) => rd(f.neto), true], ['ITBIS', (f) => din(f.itbis), true],
    ['Total', (f) => <b>{rd(f.total)}</b>, true], ['Pagado', (f) => din(f.otro), true], ['Por pagar', (f) => din(f.saldo), true]];
  if (d.vista === 'clientes') return [['Cliente', (f) => f.k], ['Facturas', (f) => nf(f.n), true], ['Neto', (f) => rd(f.neto), true], ['Total', (f) => <b>{rd(f.total)}</b>, true],
    ['Cobrado', (f) => din(f.otro), true], ['Debe', (f) => din(f.saldo), true], ['Margen', (f) => pct(f.margen), true]];
  if (d.vista === 'proveedores') return [['Proveedor', (f) => f.k], ['Facturas', (f) => nf(f.n), true], ['Subtotal', (f) => rd(f.neto), true], ['ITBIS', (f) => din(f.itbis), true],
    ['Total', (f) => <b>{rd(f.total)}</b>, true], ['Pagado', (f) => din(f.otro), true], ['Se debe', (f) => din(f.saldo), true]];
  return [['Artículo', (f) => <>{f.k}{f.detalle && <small className={DETALLE}>{f.detalle}</small>}</>], ['Cantidad', (f) => nf(f.n, 2), true], ['Neto', (f) => rd(f.neto), true],
    ['Costo', (f) => din(f.costo), true], ['Ganancia', (f) => din(f.ganancia), true], ['Margen', (f) => pct(f.margen), true]];
}

export function TablaComercial({ d }: { d: ComercialRep }) {
  const cols = columnas(d), conCuenta = d.vista === 'clientes' || d.vista === 'proveedores';
  return <TablaRep titulo="Detalle del reporte" filas={d.filas} cols={cols} llave={(f, i) => `${f.k}-${i}`}
    accion={(f) => (conCuenta && f.id ? <Abrir to={`/contactos/${f.id}/estado`} icono="file-text">Estado de cuenta</Abrir>
      : d.vista === 'productos' && f.id ? <Abrir to={`/item/${f.id}/editar`} icono="package">Ver ítem</Abrir> : null)} />;
}

const TR: [keyof Tramos, string][] = [['corriente', 'Corriente'], ['d30', '1–30 días'], ['d60', '31–60 días'], ['d90', '61–90 días'], ['mas90', '+90 días'], ['total', 'Total']];
/** Tono de cada tramo, de lo corriente (verde) a lo más viejo (rojo): dice cuánto urge. */
const TONO_TRAMO = ['bg-ok', 'bg-aviso/70', 'bg-aviso', 'bg-destructive/80', 'bg-destructive'];
export function TablaAntiguedad({ titulo, x, cuenta }: { titulo: string; x: { filas: FilaAnt[]; total: Tramos }; cuenta: string }) {
  const cols: ColRep<FilaAnt>[] = [[cuenta, (f) => <>{f.k}<small className={DETALLE}>{f.docs} factura{f.docs === 1 ? '' : 's'}</small></>],
    ...TR.map(([k, t]): ColRep<FilaAnt> => [t, (f) => (k === 'total' ? <b>{rd(f[k])}</b> : f[k] ? rd(f[k]) : '—'), true])];
  return <TablaRep titulo={titulo} filas={x.filas} cols={cols} llave={(f, i) => `${f.k}-${i}`} vacio="Nada pendiente"
    accion={(f) => (f.id ? <Abrir to={`/contactos/${f.id}/estado`} icono="file-text">Estado de cuenta</Abrir> : null)}
    antes={<div className="grid gap-2 p-4">
      <div className="flex flex-wrap items-center gap-2 font-bold text-foreground [&>svg]:size-4 [&>svg]:text-primary"><Icono n="hourglass" /> {titulo} <Insignia>{rd(x.total.total)}</Insignia></div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">{TR.slice(0, 5).map(([k, t], i) => (
        <div key={k} className="relative min-w-0 overflow-hidden rounded-lg bg-muted/60 px-3 pt-2 pb-3">
          <span className="block text-xs text-muted-foreground">{t}</span><b className="text-sm whitespace-nowrap tabular-nums">{rd(x.total[k])}</b>
          <i className={cn('absolute bottom-0 left-0 h-1 rounded-r', TONO_TRAMO[i])} style={{ width: `${x.total.total ? (x.total[k] / x.total.total) * 100 : 0}%` }} /></div>))}</div>
    </div>} />;
}
