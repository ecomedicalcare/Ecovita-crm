import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { TIPO_MOV_CUENTA, type LadoEstado, type MovCuenta } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Boton, Icono, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import './contactos.css';

/**
 * Estado de cuenta de un contacto (fin-7c2, /contactos/:id/estado): por cobrar (facturas y cobros) y por pagar (compras,
 * pagos y gastos) entre dos fechas, con saldo inicial, saldo corrido, lo vencido y la antigüedad; cada movimiento abre su
 * documento. Imprimir (la hoja sale limpia) y descargar CSV (queda en la bitácora). URL: ?desde ?hasta.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const din = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const TRAMOS = [['por_vencer', 'Por vencer'], ['d0_30', '0–30'], ['d31_60', '31–60'], ['d61_90', '61–90'], ['d90', '+90']] as const;
const RANGOS: [string, string, () => string][] = [['anio', 'Este año', () => `${hoy().slice(0, 4)}-01-01`], ['90', '90 días', () => new Date(Date.now() - 94 * 86400_000).toISOString().slice(0, 10)], ['todo', 'Todo', () => '2000-01-01']];

function Lado({ titulo, icono, r, movs }: { titulo: string; icono: string; r: LadoEstado; movs: MovCuenta[] }) {
  const ir = useNavigate();
  return (
    <section className="ck-card ec-lado" aria-label={titulo}>
      <h2 className="ec-h2"><Icono n={icono} /> {titulo}</h2>
      <div className="ec-res">
        {([['Saldo inicial', r.inicial], ['Cargos', r.cargos], ['Abonos', r.abonos], ['Saldo al corte', r.final], ['Vencido', r.vencido]] as const).map(([t, v], i) => (
          <span key={t} className={i === 3 ? 'is-acc' : i === 4 && v ? 'is-mal' : ''}><small>{t}</small><b>{din(v)}</b></span>))}
      </div>
      {r.final > 0.004 && <div className="ec-tramos" aria-label="Antigüedad de lo abierto">{TRAMOS.map(([k, l]) => <span key={k} className={(k === 'd61_90' || k === 'd90') && r.tramos[k] ? 'is-mal' : ''}><small>{l}</small><b>{din(r.tramos[k])}</b></span>)}</div>}
      {!movs.length ? <p className="ck-hint">Sin movimientos en estas fechas.</p> : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ec-filas" role="table" aria-label={`Movimientos ${titulo}`}>
        <div className="ck-fila is-cab" role="row"><span>Fecha</span><span>Documento</span><span>Cargo</span><span>Abono</span><span>Saldo</span></div>
        {movs.map((m, i) => { const [t, ic] = TIPO_MOV_CUENTA[m.tipo]; return (
          <div key={`${m.tipo}${m.documento}${i}`} role="row" className={`ck-fila${m.ruta ? ' is-click' : ''}`} onClick={() => m.ruta && ir(m.ruta)}>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Fecha</span><b>{fd(m.fecha)}</b>{m.vence && m.abierto > 0 && <small className={m.vence < hoy() ? 'vt-mal' : ''}>Vence {fd(m.vence)}</small>}</div>
            <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={ic} /></span><div className="ck-rec__t"><b className="ck-rec__name">{t} <span className="ck-code">{m.documento}</span></b>
              <span className="ck-rec__sub"><small>{m.detalle}{m.abierto > 0.004 ? ` · abierto ${din(m.abierto)}` : ''}</small></span></div></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Cargo</span><span className="vt-num">{m.cargo ? din(m.cargo) : '—'}</span></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Abono</span><span className="vt-num ts-entra">{m.abono ? din(m.abono) : '—'}</span></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b className="vt-num">{din(m.saldo)}</b></div>
          </div>); })}
      </div></div>}
    </section>
  );
}

export default function EstadoCuenta() {
  const id = Number(useParams().id) || 0, [sp, setSp] = useSearchParams();
  const hasta = sp.get('hasta') ?? hoy(), desde = sp.get('desde') ?? `${hasta.slice(0, 4)}-01-01`, [oc, setOc] = useState(false);
  const k = api.claveEstado(id, desde, hasta), { datos: e, error } = useConsulta(k, () => api.estado(k), { mantener: true });
  const poner = (d: string, h: string) => setSp({ desde: d, hasta: h }, { replace: true });
  const rango = RANGOS.find(([, , f]) => f() === desde && hasta === hoy())?.[0] ?? '';
  const csv = async () => { setOc(true); try { await api.bajarEstadoCsv(id, desde, hasta); } catch (x) { toast('error', (x as Error).message); } finally { setOc(false); } };
  return (
    <div className="ck-page ck-apilado ec-page">
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="file-text" /></span> Estado de cuenta</h1>
        <p className="ck-sub">{e ? <><b>{e.contacto.nombre}</b>{e.contacto.rnc && ` · RNC ${e.contacto.rnc}`} · del {fd(desde)} al {fd(hasta)}</> : 'Cargando…'}</p></div>
        <AccionesCabecera className="ec-noimp" celular={[{ ico: 'arrow-left', txt: 'Contactos', href: '/contactos' }, e && { ico: 'download', txt: 'CSV', fn: () => void csv() }]}><Link className="ck-btn ck-btn--ghost" to="/contactos"><Icono n="arrow-left" /> Contactos</Link>
          <Boton variante="ghost" icono="printer" data-principal="" disabled={!e} onClick={() => window.print()}>Imprimir</Boton>
          <Boton variante="ghost" icono="download" ocupado={oc} disabled={!e} onClick={() => void csv()}>CSV</Boton></AccionesCabecera>
      </header>
      <section className="ck-sec ec-filtros ec-noimp" aria-label="Fechas">
        <Alternar etiqueta="Rango" valor={rango} onCambiar={(v) => { const r = RANGOS.find(([x]) => x === v); if (r) poner(r[2](), hoy()); }} opciones={RANGOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
        <label className="ck-field"><span className="ck-lbl">Desde</span><input className="ck-input" type="date" max={hasta} value={desde} onChange={(x) => x.target.value && poner(x.target.value, hasta)} /></label>
        <label className="ck-field"><span className="ck-lbl">Hasta</span><input className="ck-input" type="date" min={desde} max={hoy()} value={hasta} onChange={(x) => x.target.value && poner(desde, x.target.value)} /></label>
      </section>
      {error && !e ? <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
        : !e ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : <>
          {e.cobrar && <Lado titulo="Por cobrar (nos debe)" icono="hand-coins" r={e.cobrar} movs={e.movimientos.filter((m) => m.lado === 'cobrar')} />}
          {e.pagar && <Lado titulo="Por pagar (le debemos)" icono="hourglass" r={e.pagar} movs={e.movimientos.filter((m) => m.lado === 'pagar')} />}
          {!e.cobrar && !e.pagar && <div className="ck-card ck-empty"><div className="ck-empty__t">Sin movimientos que puedas ver</div></div>}
        </>}
    </div>
  );
}
