import { Link, useSearchParams } from 'react-router-dom';
import type { ConciliacionInv, KpiRep, TipoRepInv } from '@ecovita/shared';
import { Boton, Icono, nf, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { guardar } from '../docmed/pdf/bytes';
import { Kpi, rd } from './piezas';

/**
 * Pestaña Inventario (rep-3, como «Conciliación de inventario» de Kontab): el valor del almacén al corte (kardex, costo
 * promedio) contra el saldo de las cuentas de inventario en la contabilidad, la diferencia y su detalle por almacén y
 * por artículo. Los demás reportes del inventario viven en Inventario y se abren desde aquí (no se copian).
 */
const hoy = () => new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
const money = (v: number): KpiRep => ({ v, prev: null, delta: null, serie: null, fmt: 'money', inv: false });
const OTROS: [TipoRepInv, string, string, string][] = [['vencimientos', 'Lotes por vencer', 'Lo que vence primero, por lote y almacén', 'calendar-clock'],
  ['existencias', 'Existencias valorizadas', 'Cantidad, costo promedio y valor de cada artículo', 'boxes'], ['consumo', 'Consumo por área', 'Lo que gastó cada área o estudio en el período', 'building-2'],
  ['reposicion', 'Reposición', 'Lo que está bajo el mínimo y cuánto pedir', 'shopping-cart'], ['movimientos', 'Movimientos', 'Entradas, salidas y transferencias con su comprobante', 'arrow-left-right'],
  ['conteo', 'Hoja de conteo', 'Para el conteo físico, con o sin cantidades', 'clipboard-check']];
const csvCelda = (x: unknown) => { const s = String(x ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function PanelInventario() {
  const { puede } = useAuth(), [sp, setSp] = useSearchParams();
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('corte') ?? '') ? sp.get('corte')! : hoy(), cuentas = sp.get('cuentas') ?? '';
  const clave = `/api/reportes/inventario?${new URLSearchParams({ corte, ...(cuentas ? { cuentas } : {}) })}`;
  const { datos: d, error } = useConsulta(clave, () => api<ConciliacionInv>(clave, { cache: 'no-store' }), { mantener: true, activa: puede('puede_ver_inventario') });
  const poner = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const alternar = (id: number) => {
    const sel = new Set((d?.cuentas ?? []).filter((c) => c.elegida).map((c) => c.id));
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    poner('cuentas', [...sel].join(',') || '0');
  };
  const csv = () => {
    if (!d) return;
    const filas: unknown[][] = [[`Conciliación de inventario al ${corte}`], ['Valor del almacén', d.valor_almacen], ...(d.saldo_contable !== null ? [['Saldo contable', d.saldo_contable], ['Diferencia', d.diferencia]] : []), [],
      ['Código', 'Artículo', 'Categoría', 'Unidad', 'Cantidad', 'Costo promedio', 'Valor'], ...d.filas.map((f) => [f.codigo, f.nombre, f.categoria, f.unidad, f.cantidad, f.costo, f.valor])];
    guardar(new Blob(['﻿' + filas.map((r) => r.map(csvCelda).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }), `conciliacion_inventario_${corte}.csv`);
    void api('/api/reportes/csv_inventario', { method: 'POST', body: JSON.stringify({ corte }) }).catch(() => undefined);
    toast('ok', 'CSV generado.');
  };

  if (!puede('puede_ver_inventario')) return <div className="ck-card rp-sinpermiso"><Icono n="lock" /><p>Los reportes del inventario piden «Ver inventario».</p></div>;
  const dif = d?.diferencia ?? null, cuadra = dif !== null && Math.abs(dif) < 1;
  return <>
    <div className="rp-subbarra">
      <label className="rp-corte"><span className="ck-lbl">Corte al</span><input type="date" className="ck-input" max={hoy()} value={corte} onChange={(e) => poner('corte', e.target.value)} /></label>
      <Boton variante="ghost" tamano="sm" icono="download" disabled={!d} onClick={csv}>CSV</Boton>
    </div>
    {error && <div className="ck-card rp-error" role="alert"><Icono n="triangle-alert" /><span>{error}</span></div>}
    {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
      <div className="rp-kpis rp-kpis--conc">
        <Kpi etiqueta="Valor del almacén" icono="warehouse" k={money(d.valor_almacen)} nota={`${nf(d.filas.length)} artículos con existencia`} />
        {d.saldo_contable !== null && <Kpi etiqueta="Saldo contable" icono="calculator" k={money(d.saldo_contable)} nota={`${d.cuentas.filter((c) => c.elegida).length} cuenta(s) de inventario`} />}
        {dif !== null && <div className={`ck-card rp-conc${cuadra ? ' is-ok' : ' is-mal'}`} role="status"><Icono n={cuadra ? 'circle-check-big' : 'scale'} />
          <span><small>{cuadra ? 'Cuadra' : dif > 0 ? 'El almacén vale más' : 'La contabilidad dice más'}</small><b>{rd(dif)}</b><em>Diferencia al {corte.split('-').reverse().join('/')}</em></span></div>}
        {d.saldo_contable === null && <div className="ck-card rp-conc"><Icono n="lock" /><span><small>Contabilidad</small><em>El saldo contable pide «Ver contabilidad».</em></span></div>}
      </div>
      {d.saldo_contable !== null && <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="list-checks" /> Cuentas de inventario</h2>
        <span className="rp-card__hint">Elige las que se concilian (por defecto, las que se llaman «inventario»)</span></header>
        {d.cuentas.length ? <div className="rp-ctas" role="group" aria-label="Cuentas que se concilian">{d.cuentas.map((c) => (
          <button key={c.id} type="button" className={`rp-cta${c.elegida ? ' is-on' : ''}`} aria-pressed={c.elegida} onClick={() => alternar(c.id)}>
            <Icono n={c.elegida ? 'square-check' : 'square'} /><span><b>{c.nombre}</b>{c.codigo && <small className="ck-code">{c.codigo}</small>}</span><em>{rd(c.saldo)}</em></button>))}</div>
          : <p className="rp-vacio">No hay cuentas de activo de inventario en el catálogo. Créala en Contabilidad › Catálogo de cuentas.</p>}
      </article>}
      {(d.sin_costo > 0 || d.negativos > 0 || d.movs_despues > 0) && <ul className="rp-avisos">
        {d.sin_costo > 0 && <li className="is-warn"><Icono n="triangle-alert" /> {nf(d.sin_costo)} artículo(s) con existencia y sin costo: valen RD$ 0 en el almacén.</li>}
        {d.negativos > 0 && <li className="is-warn"><Icono n="triangle-alert" /> {nf(d.negativos)} artículo(s) quedan en negativo al corte: revisa su kardex.</li>}
        {d.movs_despues > 0 && <li><Icono n="info" /> {nf(d.movs_despues)} movimiento(s) posteriores al corte se descontaron para llegar al valor de esa fecha.</li>}
      </ul>}
      {d.almacenes.length > 1 && <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="building-2" /> Por almacén</h2></header>
        <ul className="rp-alms">{d.almacenes.map((a) => <li key={a.id}><span>{a.nombre}<small>{nf(a.articulos)} artículos</small></span><b>{rd(a.valor)}</b></li>)}</ul></article>}
      <TablaConc d={d} />
      <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="file-chart-column" /> Más reportes del inventario</h2><span className="rp-card__hint">Se abren en Inventario, con sus filtros y su PDF</span></header>
        <div className="rp-otros">{OTROS.map(([t, n, s, i]) => <Link key={t} className="rp-otro" to={`/inventario?reporte=${t}`}><span className="rp-otro__ico"><Icono n={i} /></span><span><b>{n}</b><small>{s}</small></span><Icono n="chevron-right" /></Link>)}</div>
      </article>
      <p className="rp-nota"><Icono n="info" /> Valor del almacén = existencia al corte × costo promedio (el de hoy menos lo que entró o salió después). Saldo contable = saldo de apertura + asientos confirmados hasta el corte. Una diferencia suele ser una compra o un consumo que se registró en un lado y no en el otro.</p>
    </>}
  </>;
}

function TablaConc({ d }: { d: ConciliacionInv }) {
  if (!d.filas.length) return <section className="ck-card ck-lista"><div className="ck-empty"><div className="ck-empty__t">Sin existencias al corte</div></div></section>;
  const cols: [string, boolean][] = [['Artículo', false], ['Cantidad', true], ['Costo promedio', true], ['Valor', true]];
  return (
    <section className="ck-card ck-lista" aria-label="Detalle por artículo">
      <div className="ck-filas-cont"><div className="ck-filas is-sinchk rp-filas" role="table" style={{ ['--n' as string]: cols.length }}>
        <div className="ck-fila is-cab" role="row">{cols.map(([t, n]) => <span key={t} role="columnheader" className={n ? 'rp-num' : ''}>{t}</span>)}<span role="columnheader" className="ck-fila__acts">Acciones</span></div>
        {d.filas.map((f) => (
          <div key={f.id} className="ck-fila" role="row">
            <div className="ck-fila__t" role="cell"><span className="ck-fila__lbl">Artículo</span><span>{f.nombre}<small>{[f.codigo, f.categoria].filter(Boolean).join(' · ')}</small></span></div>
            <div className="ck-fila__t rp-num" role="cell"><span className="ck-fila__lbl">Cantidad</span><span className={f.cantidad < 0 ? 'rp-neg' : ''}>{nf(f.cantidad, 2)} {f.unidad}</span></div>
            <div className="ck-fila__t rp-num" role="cell"><span className="ck-fila__lbl">Costo promedio</span><span>{f.costo ? rd(f.costo) : '—'}</span></div>
            <div className="ck-fila__t rp-num" role="cell"><span className="ck-fila__lbl">Valor</span><span><b>{rd(f.valor)}</b></span></div>
            <div className="ck-fila__acts" role="cell"><Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/inventario?id=${f.id}`}><Icono n="history" /> Kardex</Link></div>
          </div>))}
      </div></div>
    </section>
  );
}
