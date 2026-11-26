import { Link, useSearchParams } from 'react-router-dom';
import { Icono, PestanasGoo, PulsoDinero } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { useAuth } from '@/auth/AuthContext';
import { Asientos } from './Asientos';
import { Catalogos } from './Catalogos';
import { Mayor } from './Mayor';
import { Periodos } from './Periodos';
import { PlanCuentas } from './PlanCuentas';
import { Reportes } from './Reportes';
import { Resumen } from './Resumen';
import '../tesoreria/tesoreria.css';
import '../compras/compras.css';
import './contabilidad.css';
import './periodos.css';
import './reportes.css';

/**
 * Finanzas › Contabilidad (fin-8a; contabilidad.php del CRM reorganizado): Resumen (pulso y salud contable) · Asientos
 * (libro diario, manuales y automáticos) · Plan de cuentas · Mayor · Catálogos. Pestaña en ?tab=. Los Gastos, Caja y bancos
 * y la Conciliación del CRM viven en Tesorería; Períodos (fin-8b1) y Reportes (fin-8b2).
 */
const TABS = [['resumen', 'Resumen', 'layout-dashboard'], ['asientos', 'Asientos', 'book-open'], ['cuentas', 'Plan de cuentas', 'list-tree'], ['mayor', 'Mayor', 'library'], ['periodos', 'Períodos', 'calendar-range'], ['reportes', 'Reportes', 'chart-column'], ['catalogos', 'Catálogos', 'tags']] as const;

export default function PaginaContabilidad() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'resumen', { puede } = useAuth();
  const pulso = useConsulta('/api/contabilidad/pulso', api.pulso, { mantener: true, cadaMs: 60_000 });
  return (
    <div className="ck-page ck-apilado ctb-page">
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="calculator" /></span> Contabilidad</h1>
        <p className="ck-sub">El libro de la clínica: asientos automáticos de cobros, gastos, compras y bancos, y los tuyos.</p></div>
        {puede('puede_cfg_contabilidad') && <div className="ck-actions"><Link className="ck-btn ck-btn--ghost" to="/configuracion/finanzas?s=contabilidad"><Icono n="settings" /> Ajustes contables</Link></div>}
      </header>
      <PulsoDinero celdas={pulso.datos} error={pulso.error} onReintentar={pulso.recargar} />
      <PestanasGoo etiqueta="Secciones de Contabilidad" activa={tab} onCambiar={(v) => setSp(v === 'resumen' ? {} : { tab: v }, { replace: true })}
        pestanas={TABS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
      {tab === 'resumen' ? <Resumen /> : tab === 'asientos' ? <Asientos /> : tab === 'cuentas' ? <PlanCuentas /> : tab === 'mayor' ? <Mayor /> : tab === 'periodos' ? <Periodos /> : tab === 'reportes' ? <Reportes /> : <Catalogos />}
    </div>
  );
}
