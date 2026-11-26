import { useSearchParams } from 'react-router-dom';
import { Icono, PestanasGoo, PulsoDinero } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Conciliacion } from './Conciliacion';
import { Cuentas } from './Cuentas';
import { CuentasPorCobrar, CuentasPorPagar } from './CxP';
import { Gastos } from './Gastos';
import { Tasas } from './Tasas';
import './tesoreria.css';

/** Finanzas › Tesorería (fin-7): Cuentas (bancos y cajas chicas) · Gastos · Por pagar · Por cobrar (fin-7c2) · Conciliación (fin-7d1) · Tasas de cambio (fin-7d2). Pestaña en ?tab=. */
const TABS = [['cuentas', 'Cuentas', 'landmark'], ['gastos', 'Gastos', 'receipt'], ['cxp', 'Por pagar', 'hourglass'], ['cxc', 'Por cobrar', 'hand-coins'], ['conciliacion', 'Conciliación', 'scale'], ['tasas', 'Tasas de cambio', 'trending-up']] as const;

export default function PaginaTesoreria() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'cuentas';
  const pulso = useConsulta('/api/tesoreria/pulso', api.pulso, { mantener: true, cadaMs: 60_000 });
  return (
    <div className="ck-page ck-apilado ts-page">
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="landmark" /></span> Tesorería</h1>
        <p className="ck-sub">Bancos y cajas chicas, gastos, lo que la clínica debe y lo que le deben.</p></div></header>
      <PulsoDinero celdas={pulso.datos} error={pulso.error} onReintentar={pulso.recargar} />
      <PestanasGoo etiqueta="Secciones de Tesorería" activa={tab} onCambiar={(v) => setSp(v === 'cuentas' ? {} : { tab: v }, { replace: true })}
        pestanas={TABS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
      {tab === 'cuentas' ? <Cuentas /> : tab === 'gastos' ? <Gastos /> : tab === 'cxc' ? <CuentasPorCobrar /> : tab === 'conciliacion' ? <Conciliacion /> : tab === 'tasas' ? <Tasas /> : <CuentasPorPagar />}
    </div>
  );
}
