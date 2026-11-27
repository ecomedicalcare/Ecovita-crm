import { Link } from 'react-router-dom';
import { METODOS_COBRO, type EstadoCaja } from '@ecovita/shared';
import { Icono } from '@/kit';
import * as api from '../api';

/**
 * El turno en curso: lo cobrado por método, lo esperado en la caja, los cobros (Ventas, POS y Agenda) y, desde ag-2c
 * (§4.6), los gastos, depósitos y reposiciones de la caja física. Con el cierre ciego (§4.7) el cajero ve solo el fondo
 * y cuántos cobros lleva: lo esperado sale al cerrar.
 */
type Mia = NonNullable<EstadoCaja['mia']>;
const hora = (f: string) => new Date(f).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
const TIPO: Record<string, string> = { gasto: 'Gasto', retiro: 'Depósito o retiro', cargo: 'Cargo', reposicion: 'Reposición', ingreso: 'Entrada', deposito: 'Entrada' };

export function TurnoVivo({ c }: { c: Mia }) {
  if (c.ciego) return (
    <section className="ck-sec vt-pulso cj-pulso" aria-label="Turno en curso">
      <div className="ck-card vt-kpi"><span><Icono n="wallet" /></span><small>Fondo inicial</small><b>{api.dinero(c.fondo)}</b><em /></div>
      <div className="ck-card vt-kpi"><span><Icono n="list" /></span><small>Cobros del turno</small><b>{c.vivo.cobros}</b><em>Cierre ciego: lo esperado se ve al cerrar</em></div>
    </section>);
  const v = c.vivo, mueve = (v.entradas ?? 0) + (v.salidas ?? 0) > 0;
  // ag-2e / H7: el efectivo en otra moneda no suma a los pesos: se muestra aparte
  const extr = Object.entries(v.extranjero ?? {}).filter(([, m]) => m).map(([mon, m]) => `${mon} ${m.toLocaleString('es-DO', { minimumFractionDigits: 2 })}`).join(' · ');
  const kpis: [string, string, number, string][] = [
    ['wallet', 'Fondo inicial', c.fondo, ''],
    ['banknote', 'Efectivo cobrado', v.efectivo, `${v.cobros} cobro${v.cobros === 1 ? '' : 's'} en total${v.devoluciones ? ` · −${api.dinero(v.devoluciones)} devuelto` : ''}${extr ? ` · aparte: ${extr}` : ''}`],
    ['credit-card', 'Tarjeta', v.tarjeta, ''], ['landmark', 'Transferencia y cheque', v.transferencia + v.cheque, ''], ['shield-plus', 'Seguro y otros', v.seguro + v.otro, ''],
    ...(mueve ? [['arrow-left-right', 'Entradas y salidas de la caja', (v.entradas ?? 0) - (v.salidas ?? 0), `salió ${api.dinero(v.salidas ?? 0)}${v.entradas ? ` · entró ${api.dinero(v.entradas)}` : ''}`] as [string, string, number, string]] : []),
    ['archive', 'Esperado en caja', c.esperado ?? 0, mueve ? 'fondo + efectivo ± caja' : 'fondo + efectivo'],
  ];
  return <>
    <section className="ck-sec vt-pulso cj-pulso" aria-label="Turno en curso">
      {kpis.map(([ic, t, n, nota], i) => (
        <div key={t} className={`ck-card vt-kpi${i === kpis.length - 1 ? ' cj-esperado' : ''}`}><span><Icono n={ic} /></span><small>{t}</small><b>{api.dinero(n)}</b><em>{nota}</em></div>))}
    </section>
    <section className="ck-card ck-sec vt-sec" aria-label="Cobros del turno">
      <h2><Icono n="list" /> Cobros del turno <span className="ck-tag">{api.dinero(v.total)}</span></h2>
      {!c.cobros.length ? <p className="ck-hint">Todavía no hay cobros en este turno: cobra desde cada factura.</p> : c.cobros.map((x) => {
        const m = METODOS_COBRO.find(([k]) => k === x.metodo);
        return <Link key={x.id} to={x.id < 0 ? `/agenda?cita=${x.numero.replace('AGENDA-', '')}` : `/ventas/${x.documento_id}`} className={`vt-cobro cj-cobro${x.anulado && !x.devolucion ? ' is-off' : ''}`}><span className="vt-cli__av"><Icono n={m?.[2] ?? 'wallet'} /></span>
          <span className="vt-cobro__t"><b className="vt-num">{x.devolucion ? '−' : ''}{api.dinero(x.monto)}</b><small>{[x.numero, m?.[1], x.documento, x.cliente, hora(x.fecha), x.devolucion ? 'Devolución (cobro de un turno cerrado)' : x.anulado ? 'Anulado' : ''].filter(Boolean).join(' · ')}</small></span></Link>;
      })}
    </section>
    {!!c.movs?.length && <section className="ck-card ck-sec vt-sec" aria-label="Gastos y depósitos de la caja">
      <h2><Icono n="arrow-left-right" /> Gastos y depósitos de la caja</h2>
      <p className="ck-hint">Movimientos de la caja física en Tesorería mientras el turno está abierto: cambian lo esperado.</p>
      {c.movs.map((m) => <div key={m.id} className="vt-cobro cj-cobro"><span className="vt-cli__av"><Icono n={m.salida ? 'trending-down' : 'trending-up'} /></span>
        <span className="vt-cobro__t"><b className="vt-num">{m.salida ? '−' : '+'}{api.dinero(m.monto)}</b><small>{[TIPO[m.tipo] ?? m.tipo, m.descripcion, hora(m.fecha)].filter(Boolean).join(' · ')}</small></span></div>)}
    </section>}
  </>;
}
