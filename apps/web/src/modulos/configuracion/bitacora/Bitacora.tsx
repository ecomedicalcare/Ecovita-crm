import { useEffect, useState } from 'react';
import { CAT_INFO, RANGOS_BITACORA, type CatBitacora, type DatosBitacora, type FiltrosBitacora, type RangoBitacora } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, abrirMenu, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { DetalleBitacora } from './Detalle';
import { TablaBitacora } from './Tabla';
import '../secciones/seguridad.css';
import './bitacora.css';

/**
 * Seguridad y accesos › Bitácora (pestaña nueva, Carlos 24-nov-2026) = «Ver logs» del CRM: rango (con comparación con el
 * período anterior), en vivo, filtros por persona, módulo, acción y categoría, búsqueda, KPIs, actividad por día y por
 * categoría, módulos y personas más activos, la lista con el detalle (antes / después) y exportar a Excel o CSV.
 */
const CATS = ['critica', 'seguridad', 'cambio', 'consulta', 'otro'] as const;
const K: [keyof DatosBitacora['kpis'], string, string, string][] = [['total', 'Eventos', 'activity', '#2563eb'], ['usuarios', 'Personas', 'users-round', '#0d9488'],
  ['criticas', 'Críticos', 'triangle-alert', '#dc2626'], ['logins', 'Inicios de sesión', 'log-in', '#7c3aed'], ['fallidos', 'Accesos fallidos', 'shield-alert', '#e11d48'], ['ips', 'Redes (IP)', 'globe', '#d97706']];

export function Bitacora() {
  const [f, setF] = useState<FiltrosBitacora>(api.F0), [q, setQ] = useState(''), [vivo, setVivo] = useState(false), [ver, setVer] = useState<number | null>(null);
  const poner = (x: Partial<FiltrosBitacora>) => setF((o) => ({ ...o, page: 1, tras: '', ...x }));
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 350); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const { datos: d, error, recargar } = useConsulta(api.clave(f), () => api.leer(f), { mantener: true });
  useEffect(() => { if (!vivo) return; const t = window.setInterval(() => recargar(), 30_000); return () => window.clearInterval(t); }, [vivo, recargar]);
  const filtrado = !!(f.usuario || f.modulo || f.accion || f.cat || f.q);
  const exp = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'sheet', txt: 'Excel (.xlsx)', fn: () => void api.exportar(f, 'xlsx').then((n) => toast('ok', `${nf(n)} registro(s) exportados.`)).catch((e: Error) => toast('error', e.message)) },
    { ico: 'file-text', txt: 'CSV', fn: () => void api.exportar(f, 'csv').then((n) => toast('ok', `${nf(n)} registro(s) exportados.`)).catch((e: Error) => toast('error', e.message)) }]);
  const max = Math.max(1, ...(d?.serie.map((x) => CATS.reduce((t, c) => t + x[c], 0)) ?? [1])), maxM = Math.max(1, ...(d?.modulos.map((m) => m.n) ?? [1]));
  return (
    <div className="ck-apilado cfg-bt">
      <section className="ck-card cfg-bt-fil" aria-label="Rango y filtros">
        <div className="cfg-bt-rangos" role="radiogroup" aria-label="Rango">{(Object.entries(RANGOS_BITACORA) as [RangoBitacora, string][]).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={f.rango === k} className={`ck-chip${f.rango === k ? ' is-active' : ''}`} onClick={() => poner({ rango: k })}>{l}</button>))}</div>
        {f.rango === 'custom' && <div className="cfg-bt-fechas"><input type="date" className="ck-input" value={f.desde} aria-label="Desde" onChange={(e) => poner({ desde: e.target.value })} /><span>a</span>
          <input type="date" className="ck-input" value={f.hasta} aria-label="Hasta" onChange={(e) => poner({ hasta: e.target.value })} /></div>}
        <div className="cfg-bt-filtros">
          <div className="ck-search"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Descripción, acción, módulo, IP o persona…" aria-label="Buscar en la bitácora" /></div>
          <select className="ck-select" value={f.usuario} onChange={(e) => poner({ usuario: e.target.value })} aria-label="Persona"><option value="">Todas las personas</option>{d?.opciones.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>
          <select className="ck-select" value={f.modulo} onChange={(e) => poner({ modulo: e.target.value })} aria-label="Módulo"><option value="">Todos los módulos</option>{d?.opciones.modulos.map((m) => <option key={m}>{m}</option>)}</select>
          <select className="ck-select" value={f.accion} onChange={(e) => poner({ accion: e.target.value })} aria-label="Acción"><option value="">Todas las acciones</option>{d?.opciones.acciones.map((m) => <option key={m}>{m}</option>)}</select>
          {filtrado && <BotonIcono icono="filter-x" etiqueta="Quitar filtros" onClick={() => { setQ(''); setF({ ...api.F0, rango: f.rango, desde: f.desde, hasta: f.hasta }); }} />}
        </div>
        <div className="cfg-bt-cats">{CATS.map((c) => { const [l, col, ic] = CAT_INFO[c as CatBitacora]; return (
          <button key={c} type="button" className={`cfg-bt-catb${f.cat === c ? ' is-on' : ''}`} style={{ ['--k' as string]: col }} aria-pressed={f.cat === c} onClick={() => poner({ cat: f.cat === c ? '' : c })}><Icono n={ic} /> {l}</button>); })}
          <span className="cfg-bt-vivo"><Interruptor checked={vivo} onChange={(e) => setVivo(e.target.checked)} aria-label="En vivo" etiqueta={<small><i className={vivo ? 'is-on' : ''} /> En vivo (30 s)</small>} /></span></div>
      </section>
      {error && !d ? <p className="text-muted-foreground">{String(error)}</p> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : <>
        <section className="cfg-bt-kpis" aria-label="Resumen">{K.map(([k, l, ic, c]) => { const x = d.kpis[k]; return (
          <div key={k} className="cfg-seg-kpi" style={{ ['--k' as string]: c }}><Icono n={ic} /><div><b>{nf(x.v)}</b><span>{l}</span>
            <small>{x.delta === null ? `del ${d.rango.desde.split('-').reverse().join('/')}` : x.delta === 0 ? 'igual que el período anterior' : `${x.delta > 0 ? '▲' : '▼'} ${Math.abs(x.delta)} % vs. período anterior`}</small></div></div>); })}</section>
        <div className="cfg-bt-graf">
          <section className="ck-card cfg-bt-box"><h4><Icono n="chart-column" /> Actividad por día <small>{CATS.map((c) => <span key={c}><i style={{ background: CAT_INFO[c][1] }} />{CAT_INFO[c][0]}</span>)}</small></h4>
            <div className="cfg-bt-serie" role="img" aria-label="Actividad por día y por categoría">{d.serie.map((x) => { const t = CATS.reduce((a, c) => a + x[c], 0); return (
              <span key={x.d} title={`${x.d.split('-').reverse().join('/')}: ${t} evento(s)`}><span className="cfg-bt-serie__b" style={{ height: `${(t / max) * 100}%` }}>{CATS.map((c) => x[c] ? <i key={c} style={{ flex: x[c], background: CAT_INFO[c][1] }} /> : null)}</span>
                {d.serie.length <= 31 && <small>{x.d.slice(8)}</small>}</span>); })}</div></section>
          <section className="ck-card cfg-bt-box"><h4><Icono n="layout-grid" /> Módulos</h4>
            <ul className="cfg-bt-mods">{d.modulos.length ? d.modulos.map((m) => <li key={m.k}><button type="button" onClick={() => poner({ modulo: m.k })}><span>{m.k}</span><span className="ck-bar"><i style={{ width: `${(m.n / maxM) * 100}%` }} /></span><b>{nf(m.n)}</b></button></li>) : <li className="text-muted-foreground">Sin actividad</li>}</ul></section>
          <section className="ck-card cfg-bt-box"><h4><Icono n="users-round" /> Personas más activas</h4>
            <ul className="cfg-bt-top">{d.top.length ? d.top.map((u) => <li key={u.id}><button type="button" onClick={() => poner({ usuario: String(u.id) })}><span className="cfg-bt-av">{u.nombre.slice(0, 2).toUpperCase()}</span>
              <span><b>{u.nombre}</b><small>{nf(u.n)} evento(s){u.crit ? ` · ${u.crit} crítico(s)` : ''}</small></span></button></li>) : <li className="text-muted-foreground">Sin actividad</li>}</ul></section>
        </div>
        <div className="ck-card ck-lista cfg-bt-lista">
          <div className="ck-lista__tools"><span className="ck-count"><b>{nf(d.total)}</b> evento(s) · del {d.rango.desde.split('-').reverse().join('/')} al {d.rango.hasta.split('-').reverse().join('/')}</span>
            <div className="ck-lista__der"><BotonIcono icono="refresh-cw" etiqueta="Actualizar" onClick={() => recargar()} /><Boton variante="ghost" tamano="sm" icono="download" disabled={!d.total} onClick={(e) => exp(e.currentTarget)}>Exportar</Boton></div></div>
          <TablaBitacora d={d} ver={setVer} persona={(uid) => poner({ usuario: String(uid) })} ir={(p) => setF((o) => ({ ...o, page: p, tras: p === o.page + 1 ? d.sig : '' }))} />
        </div>
      </>}
      <DetalleBitacora id={ver} onCerrar={() => setVer(null)} />
    </div>
  );
}
