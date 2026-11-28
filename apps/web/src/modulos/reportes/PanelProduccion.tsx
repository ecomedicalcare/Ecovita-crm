import { Link, useSearchParams } from 'react-router-dom';
import { VISTAS_PROD, type KpiRep, type ProduccionRep, type VistaProd } from '@ecovita/shared';
import { Boton, Icono, nf, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { guardar } from '../docmed/pdf/bytes';
import type { FiltroRep } from './api';
import { Barras, Kpi, rd } from './piezas';
import { TablaProduccion, filasCsv } from './TablaProduccion';

/**
 * Pestaña Producción y caja (rep-4): por médico, margen por estudio, cierres de caja y cobros por método, con el mismo
 * período de arriba. El dinero sale de la misma fuente que el recibo de cierre de la Agenda. Producción y margen piden
 * «Ver facturas»; los cierres los ve completos quien supervisa caja (el resto, los suyos).
 */
const qs = (f: FiltroRep, v: VistaProd) => new URLSearchParams({ vista: v, rango: f.rango, ...(f.rango === 'custom' ? { desde: f.desde, hasta: f.hasta } : {}) }).toString();
const aKpi = (x: ProduccionRep['kpis'][number]): KpiRep => ({ v: x.v, prev: null, delta: null, serie: null, fmt: x.fmt, inv: false });

export function PanelProduccion({ f }: { f: FiltroRep }) {
  const { puede } = useAuth(), [sp, setSp] = useSearchParams();
  const P = { prod: puede('puede_ver_facturas'), caja: puede('puede_ver_facturas') || puede('puede_supervisar_caja') };
  const vistas = VISTAS_PROD.filter(([k]) => (k === 'medicos' || k === 'margen' ? P.prod : k === 'metodos' ? P.caja : true));
  const v = (vistas.some(([k]) => k === sp.get('vista')) ? sp.get('vista') : vistas[0]?.[0] ?? 'turnos') as VistaProd;
  const clave = `/api/reportes/produccion?${qs(f, v)}`, { datos: d, error } = useConsulta(clave, () => api<ProduccionRep>(clave, { cache: 'no-store' }), { mantener: true });
  const poner = (k: VistaProd) => { const n = new URLSearchParams(sp); n.set('vista', k); setSp(n, { replace: true }); };
  const csv = () => {
    if (!d) return;
    const celda = (x: unknown) => { const s = String(x ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = '﻿' + [[`${VISTAS_PROD.find(([k]) => k === v)?.[1]} · ${d.etiqueta}`], ...filasCsv(d)].map((r) => r.map(celda).join(',')).join('\n');
    guardar(new Blob([txt], { type: 'text/csv;charset=utf-8' }), `reporte_${v}_${d.desde}_a_${d.hasta}.csv`);
    void api('/api/reportes/csv_produccion', { method: 'POST', body: JSON.stringify({ vista: v, etiqueta: d.etiqueta }) }).catch(() => undefined);
    toast('ok', 'CSV generado.');
  };
  return <>
    <div className="rp-subbarra">
      <div className="ck-chips" role="group" aria-label="Reporte de producción y caja">{vistas.map(([k, t, i]) => (
        <button key={k} type="button" className={`ck-chip${v === k ? ' is-active' : ''}`} aria-pressed={v === k} onClick={() => poner(k)}><Icono n={i} /> {t}</button>))}</div>
      <Boton variante="ghost" tamano="sm" icono="download" disabled={!d} onClick={csv}>CSV</Boton>
    </div>
    {error && <div className="ck-card rp-error" role="alert"><Icono n="triangle-alert" /><span>{error}</span></div>}
    {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : <>
      <div className="rp-kpis rp-kpis--conc">{d.kpis.map((x) => <div key={x.k} className={x.tono === 'mal' ? 'rp-kpi-mal' : ''}><Kpi etiqueta={x.t} icono={x.icono} k={aKpi(x)} nota={x.nota} /></div>)}</div>
      {v === 'medicos' && d.medicos.length > 1 && <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="chart-bar" /> Reparto por médico</h2><span className="rp-card__hint">{d.etiqueta}</span></header>
        <Barras dinero filas={d.medicos.map((m) => ({ k: m.nombre, v: m.total, extra: `${nf(m.pct, 1)} % · ${nf(m.n)} cobros` }))} /></article>}
      {v === 'metodos' && <div className="rp-dos">
        <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="globe" /> Cobrado en otra moneda</h2></header>
          {d.extranjero.length ? <ul className="rp-alms">{d.extranjero.map((x) => <li key={x.moneda}><span>{x.moneda}<small>{nf(x.n)} cobros · {x.moneda} {nf(x.total, 2)}</small></span><b>{rd(x.pesos)}</b></li>)}</ul>
            : <p className="rp-vacio">Nada en otra moneda en este período.</p>}</article>
        <article className="ck-card rp-card"><header className="rp-card__head"><h2><Icono n="undo-2" /> Devoluciones</h2><Link className="rp-card__hint" to="/ventas?vista=notas">Ver notas de crédito</Link></header>
          <ul className="rp-alms"><li><span>Notas de crédito<small>{nf(d.devoluciones.n)} emitidas</small></span><b>{rd(d.devoluciones.total)}</b></li></ul></article>
      </div>}
      <TablaProduccion d={d} />
      <p className="rp-nota"><Icono n="info" /> {d.nota}{v === 'turnos' && !d.permisos.todos_los_cajeros ? ' Ves solo tus turnos (los de todos piden «Supervisar caja»).' : ''}</p>
    </>}
  </>;
}
