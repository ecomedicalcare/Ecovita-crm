import { useSearchParams } from 'react-router-dom';
import { Icono, PestanasGoo } from '@/kit';
import { Cuentas } from './Cuentas';
import { CuentasPorPagar } from './CxP';
import { Gastos } from './Gastos';
import './tesoreria.css';

/** Finanzas › Tesorería (fin-7): Cuentas (bancos y cajas chicas) · Gastos · Por pagar. Pestaña en ?tab=. */
const TABS = [['cuentas', 'Cuentas', 'landmark'], ['gastos', 'Gastos', 'receipt'], ['cxp', 'Por pagar', 'hourglass']] as const;

export default function PaginaTesoreria() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'cuentas';
  return (
    <div className="ck-page ck-apilado ts-page">
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="landmark" /></span> Tesorería</h1>
        <p className="ck-sub">Bancos y cajas chicas, gastos y lo que la clínica debe.</p></div></header>
      <PestanasGoo etiqueta="Secciones de Tesorería" activa={tab} onCambiar={(v) => setSp(v === 'cuentas' ? {} : { tab: v }, { replace: true })}
        pestanas={TABS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
      {tab === 'cuentas' ? <Cuentas /> : tab === 'gastos' ? <Gastos /> : <CuentasPorPagar />}
    </div>
  );
}
