import { Link, useNavigate } from 'react-router-dom';
import { ESTADO_ASIENTO } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Alertas } from './Alertas';

/**
 * Contabilidad › Resumen (fin-8a): el mes según los asientos (ingresos, gastos y resultado contra el mes pasado a la misma
 * fecha), las alertas contables (fin-8c), los saldos que importan (efectivo, bancos, por cobrar, por pagar), la «salud contable» con lo que falta para que
 * los asientos automáticos salgan solos (cada punto lleva a donde se arregla) y los últimos asientos.
 */
const varia = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);

export function Resumen() {
  const { puede } = useAuth(), ir = useNavigate();
  const { datos: d, error, recargar } = useConsulta('/api/contabilidad/resumen', api.resumen, { mantener: true });
  const base = async () => { try { toast('ok', (await api.catalogoBase()).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); } };
  if (error && !d) return <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const m = d.mes, vi = varia(m.ingresos, m.ant_ingresos), vg = varia(m.gastos, m.ant_gastos), pend = d.salud.filter((x) => !x.ok);
  return (
    <div className="ck-apilado">
      {!d.cuentas && <section className="ck-card ctb-vacio"><span className="ctb-vacio__ico"><Icono n="list-tree" /></span>
        <div><h2>Empieza por el plan de cuentas</h2><p>Carga el catálogo base para clínicas dominicanas: crea las cuentas, los diarios y elige las cuentas de los asientos automáticos. Luego lo ajustas con tu contador.</p></div>
        {puede('puede_crear_contabilidad') && <Boton variante="primary" icono="sparkles" onClick={() => void base()}>Cargar catálogo base</Boton>}</section>}
      <section className="ck-sec ts-pulso" aria-label="Este mes">
        {([['trending-up', 'Ingresos del mes', m.ingresos, vi, false], ['trending-down', 'Gastos y costos del mes', m.gastos, vg, true], ['sigma', 'Resultado del mes', m.resultado, null, false]] as const).map(([ic, t, v, p, inv]) => (
          <div key={t} className={`ck-card ts-kpi${ic === 'sigma' && v < 0 ? ' is-neg' : ''}`}><span><Icono n={ic} /></span><small>{t}</small><b>{api.dinero(v)}</b>
            {p !== null && <em className={`ctb-var ${(p > 0) !== inv ? 'is-bien' : 'is-mal'}`}>{p > 0 ? '▲' : '▼'} {Math.abs(p)}% vs. el mes pasado</em>}</div>))}
        <div className="ck-card ts-kpi"><span><Icono n="book-open" /></span><small>Asientos del mes</small><b>{m.asientos}</b>{m.borradores > 0 && <em className="ctb-var is-mal">{m.borradores} en borrador</em>}</div>
      </section>
      <div className="ctb-dos">
        <section className="ck-card ctb-card" aria-labelledby="ctb-salud-t">
          <h2 className="ts-h2" id="ctb-salud-t"><Icono n="circle-check" /> Salud contable {pend.length ? <small className="ctb-cuenta">{pend.length} por revisar</small> : <small className="ctb-cuenta is-ok">todo listo</small>}</h2>
          <ul className="ctb-salud">{d.salud.map((x) => <li key={x.clave} className={x.ok ? 'is-ok' : 'is-pend'}>
            <Icono n={x.ok ? 'circle-check' : 'circle-alert'} /><span>{x.texto}</span>{!x.ok && <Link to={x.ruta} className="ctb-ir">Arreglar <Icono n="arrow-right" /></Link>}</li>)}</ul>
        </section>
        <section className="ck-card ctb-card" aria-labelledby="ctb-saldos-t">
          <h2 className="ts-h2" id="ctb-saldos-t"><Icono n="wallet" /> Saldos de hoy</h2>
          <ul className="ctb-saldos">
            {([['coins', 'Efectivo en cajas', d.saldos.efectivo, '/tesoreria'], ['landmark', 'En bancos', d.saldos.bancos, '/tesoreria'], ['hand-coins', 'Por cobrar a clientes', d.saldos.por_cobrar, '/tesoreria?tab=cxc'],
              ['hourglass', 'Por pagar a proveedores', d.saldos.por_pagar, '/tesoreria?tab=cxp']] as const).map(([ic, t, v, r]) => <li key={t}><Link to={r}><Icono n={ic} /><span>{t}</span><b>{api.dinero(v)}</b></Link></li>)}
          </ul>
        </section>
      </div>
      {/* Debajo de las tarjetas (Carlos, 8-dic-2026): llegan después del resumen y así no empujan nada al aparecer */}
      <Alertas />
      <section className="ck-card ctb-card" aria-labelledby="ctb-ult-t">
        <h2 className="ts-h2" id="ctb-ult-t"><Icono n="history" /> Últimos asientos <Link className="ctb-ir" to="/contabilidad?tab=asientos">Libro diario <Icono n="arrow-right" /></Link></h2>
        {!d.ultimos.length ? <p className="ck-hint">Todavía no hay asientos. Salen solos al cobrar citas, pagar gastos, registrar compras o mover dinero en Tesorería.</p>
          : <ul className="ctb-ult">{d.ultimos.map((a) => { const [t, tono] = ESTADO_ASIENTO[a.estado]; return (
            <li key={a.id}><button type="button" onClick={() => ir(`/contabilidad?tab=asientos&ver=${a.id}`)}>
              <span className="ctb-ult__n"><b>{a.numero}</b><small>{api.fd(a.fecha)}</small></span><span className="ctb-ult__d">{a.descripcion}<small>{a.origen}</small></span>
              <b className="vt-num">{api.dinero(a.total)}</b><span className={`ck-tag ck-tag--${tono}`}>{t}</span></button></li>); })}</ul>}
      </section>
    </div>
  );
}
