import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { BotonEnlace, CabeceraPagina, Cargando, Pagina, PestanasGoo, PulsoDinero } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { useAuth } from '@/auth/AuthContext';
import { Resumen } from './Resumen';

// M4 (Parte B): cada pestaña que no es la de entrada baja sola al abrirla
const Asientos = lazy(() => import('./Asientos').then((x) => ({ default: x.Asientos })));
const Catalogos = lazy(() => import('./Catalogos').then((x) => ({ default: x.Catalogos })));
const Mayor = lazy(() => import('./Mayor').then((x) => ({ default: x.Mayor })));
const Periodos = lazy(() => import('./Periodos').then((x) => ({ default: x.Periodos })));
const PlanCuentas = lazy(() => import('./PlanCuentas').then((x) => ({ default: x.PlanCuentas })));
const Reportes = lazy(() => import('./Reportes').then((x) => ({ default: x.Reportes })));

/**
 * Finanzas › Contabilidad (fin-8a): Resumen (pulso y salud contable) · Asientos
 * (libro diario, manuales y automáticos) · Plan de cuentas · Mayor · Catálogos. Pestaña en ?tab=. Los Gastos, Caja y bancos
 * y la Conciliación del CRM viven en Tesorería; Períodos (fin-8b1) y Reportes (fin-8b2).
 */
const TABS = [['resumen', 'Resumen', 'layout-dashboard'], ['asientos', 'Asientos', 'book-open'], ['cuentas', 'Plan de cuentas', 'list-tree'], ['mayor', 'Mayor', 'library'], ['periodos', 'Períodos', 'calendar-range'], ['reportes', 'Reportes', 'chart-column'], ['catalogos', 'Catálogos', 'tags']] as const;

export default function PaginaContabilidad() {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab')! : 'resumen', { puede } = useAuth();
  const enApps = useNavegacion() === 'apps'; // map-4: «Configuración» ya está en el menú propio de arriba
  const pulso = useConsulta('/api/contabilidad/pulso', api.pulso, { mantener: true, cadaMs: 60_000 });
  return (
    <Pagina>
      <CabeceraPagina icono="calculator" titulo="Contabilidad" sub="El libro de la clínica: asientos automáticos de cobros, gastos, compras y bancos, y los tuyos."
        acciones={puede('puede_cfg_contabilidad') && !enApps && <BotonEnlace variante="ghost" icono="settings" href="/configuracion/finanzas?s=contabilidad">Ajustes contables</BotonEnlace>} />
      <PestanasGoo etiqueta="Secciones de Contabilidad" activa={tab} onCambiar={(v) => setSp(v === 'resumen' ? {} : { tab: v }, { replace: true })}
        pestanas={TABS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
      <PulsoDinero celdas={pulso.datos} error={pulso.error} onReintentar={pulso.recargar} />
      <Suspense fallback={<Cargando />}>{tab === 'resumen' ? <Resumen /> : tab === 'asientos' ? <Asientos /> : tab === 'cuentas' ? <PlanCuentas /> : tab === 'mayor' ? <Mayor /> : tab === 'periodos' ? <Periodos /> : tab === 'reportes' ? <Reportes /> : <Catalogos />}</Suspense>
    </Pagina>
  );
}
