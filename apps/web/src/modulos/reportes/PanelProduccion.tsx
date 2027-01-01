import { Link, useSearchParams } from 'react-router-dom';
import { VISTAS_PROD, sinFormula, type KpiRep, type ProduccionRep, type VistaProd } from '@ecovita/shared';
import { Boton, Icono, nf, toast, Cargando } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { guardar } from '../docmed/pdf/bytes';
import type { FiltroRep } from './api';
import { Barras, Kpi, rd, Tarjeta, ErrorRep, BarraVistas } from './piezas';
import { TablaProduccion, filasCsv } from './TablaProduccion';
import { CIFRAS, DOS, NOTA, SIN_DATOS, RENGLONES, RENGLON } from './clases';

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
    const celda = (x: unknown) => { const s = sinFormula(x); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = '﻿' + [[`${VISTAS_PROD.find(([k]) => k === v)?.[1]} · ${d.etiqueta}`], ...filasCsv(d)].map((r) => r.map(celda).join(',')).join('\n');
    guardar(new Blob([txt], { type: 'text/csv;charset=utf-8' }), `reporte_${v}_${d.desde}_a_${d.hasta}.csv`);
    void api('/api/reportes/csv_produccion', { method: 'POST', body: JSON.stringify({ vista: v, etiqueta: d.etiqueta }) }).catch(() => undefined);
    toast('ok', 'CSV generado.');
  };
  return <>
    <BarraVistas etiqueta="Reporte de producción y caja" vistas={vistas} activa={v} onCambiar={poner} csv={{ ok: !!d, fn: csv }} />
    {error && <ErrorRep txt={error} />}
    {!d ? <Cargando n={2} /> : <>
      <div className={CIFRAS}>{d.kpis.map((x) => <Kpi key={x.k} etiqueta={x.t} icono={x.icono} k={aKpi(x)} nota={x.nota} alerta={x.tono === 'mal'} />)}</div>
      {v === 'medicos' && d.medicos.length > 1 && <Tarjeta icono="chart-bar" titulo="Reparto por médico" hint={<>{d.etiqueta}</>}>
        <Barras dinero filas={d.medicos.map((m) => ({ k: m.nombre, v: m.total, extra: `${nf(m.pct, 1)} % · ${nf(m.n)} cobros` }))} /></Tarjeta>}
      {v === 'metodos' && <div className={DOS}>
        <Tarjeta icono="globe" titulo="Cobrado en otra moneda">
          {d.extranjero.length ? <ul className={RENGLONES}>{d.extranjero.map((x) => <li key={x.moneda} className={RENGLON}><span>{x.moneda}<small>{nf(x.n)} cobros · {x.moneda} {nf(x.total, 2)}</small></span><b>{rd(x.pesos)}</b></li>)}</ul>
            : <p className={SIN_DATOS}>Nada en otra moneda en este período.</p>}</Tarjeta>
        <Tarjeta icono="undo-2" titulo="Devoluciones" hint={<Link className="text-primary dark:text-primary-claro" to="/ventas?vista=notas">Ver notas de crédito</Link>}>
          <ul className={RENGLONES}><li className={RENGLON}><span>Notas de crédito<small>{nf(d.devoluciones.n)} emitidas</small></span><b>{rd(d.devoluciones.total)}</b></li></ul></Tarjeta>
      </div>}
      <TablaProduccion d={d} />
      <p className={NOTA}><Icono n="info" /> {d.nota}{v === 'turnos' && !d.permisos.todos_los_cajeros ? ' Ves solo tus turnos (los de todos piden «Supervisar caja»).' : ''}</p>
    </>}
  </>;
}
