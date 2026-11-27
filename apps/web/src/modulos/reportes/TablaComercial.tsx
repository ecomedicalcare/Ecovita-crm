import { Link } from 'react-router-dom';
import type { ComercialRep, FilaAnt, FilaCom, Tramos } from '@ecovita/shared';
import { Icono, nf } from '@/kit';
import { etqFecha, rd } from './piezas';

/**
 * Tablas de los reportes comerciales con la lista del kit (`.ck-lista` + `.ck-filas`, título «Acciones»), como Órdenes.
 * Las columnas cambian con la vista; cada fila de cliente o proveedor lleva a su estado de cuenta.
 */
type Col = [string, (f: FilaCom) => React.ReactNode, boolean?];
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
  return [['Artículo', (f) => <>{f.k}{f.detalle && <small>{f.detalle}</small>}</>], ['Cantidad', (f) => nf(f.n, 2), true], ['Neto', (f) => rd(f.neto), true],
    ['Costo', (f) => din(f.costo), true], ['Ganancia', (f) => din(f.ganancia), true], ['Margen', (f) => pct(f.margen), true]];
}

export function TablaComercial({ d }: { d: ComercialRep }) {
  const cols = columnas(d), conCuenta = d.vista === 'clientes' || d.vista === 'proveedores';
  if (!d.filas.length) return <section className="ck-card ck-lista"><div className="ck-empty"><div className="ck-empty__t">Sin datos en este período</div></div></section>;
  return (
    <section className="ck-card ck-lista" aria-label="Detalle del reporte">
      <div className="ck-filas-cont"><div className="ck-filas is-sinchk rp-filas" role="table" style={{ ['--n' as string]: cols.length }}>
        <div className="ck-fila is-cab" role="row">{cols.map(([t, , n]) => <span key={t} role="columnheader" className={n ? 'rp-num' : ''}>{t}</span>)}<span role="columnheader" className="ck-fila__acts">Acciones</span></div>
        {d.filas.map((f, i) => (
          <div key={`${f.k}-${i}`} className="ck-fila" role="row">
            {cols.map(([t, v, n]) => <div key={t} className={`ck-fila__t${n ? ' rp-num' : ''}`} role="cell"><span className="ck-fila__lbl">{t}</span><span>{v(f)}</span></div>)}
            <div className="ck-fila__acts" role="cell">{conCuenta && f.id ? <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/contactos/${f.id}/estado`}><Icono n="file-text" /> Estado de cuenta</Link>
              : d.vista === 'productos' && f.id ? <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/item/${f.id}/editar`}><Icono n="package" /> Ver ítem</Link> : <span className="rp-vacio-acc">—</span>}</div>
          </div>))}
      </div></div>
    </section>
  );
}

const TR: [keyof Tramos, string][] = [['corriente', 'Corriente'], ['d30', '1–30 días'], ['d60', '31–60 días'], ['d90', '61–90 días'], ['mas90', '+90 días'], ['total', 'Total']];
export function TablaAntiguedad({ titulo, x, cuenta }: { titulo: string; x: { filas: FilaAnt[]; total: Tramos }; cuenta: string }) {
  return (
    <section className="ck-card ck-lista" aria-label={titulo}>
      <div className="rp-lista-t"><Icono n="hourglass" /> {titulo} <span className="ck-tag">{rd(x.total.total)}</span></div>
      <div className="rp-tramos">{TR.slice(0, 5).map(([k, t], i) => <div key={k} className={`rp-tramo is-${i}`}><span>{t}</span><b>{rd(x.total[k])}</b>
        <i style={{ width: `${x.total.total ? (x.total[k] / x.total.total) * 100 : 0}%` }} /></div>)}</div>
      {!x.filas.length ? <div className="ck-empty"><div className="ck-empty__t">Nada pendiente</div></div> : (
        <div className="ck-filas-cont"><div className="ck-filas is-sinchk rp-filas" role="table" style={{ ['--n' as string]: TR.length + 1 }}>
          <div className="ck-fila is-cab" role="row"><span role="columnheader">{cuenta}</span>{TR.map(([, t]) => <span key={t} role="columnheader" className="rp-num">{t}</span>)}<span role="columnheader" className="ck-fila__acts">Acciones</span></div>
          {x.filas.map((f, i) => (
            <div key={`${f.k}-${i}`} className="ck-fila" role="row">
              <div className="ck-fila__t" role="cell"><span className="ck-fila__lbl">{cuenta}</span><span>{f.k}<small>{f.docs} factura{f.docs === 1 ? '' : 's'}</small></span></div>
              {TR.map(([k, t]) => <div key={k} className="ck-fila__t rp-num" role="cell"><span className="ck-fila__lbl">{t}</span><span>{k === 'total' ? <b>{rd(f[k])}</b> : f[k] ? rd(f[k]) : '—'}</span></div>)}
              <div className="ck-fila__acts" role="cell">{f.id ? <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/contactos/${f.id}/estado`}><Icono n="file-text" /> Estado de cuenta</Link> : <span className="rp-vacio-acc">—</span>}</div>
            </div>))}
        </div></div>)}
    </section>
  );
}
