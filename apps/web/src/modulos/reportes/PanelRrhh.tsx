import { Suspense, lazy } from 'react';
import { tienePermiso } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';

/**
 * nom-9 (D1): la sección RR. HH. y nómina del módulo Reportes es la misma pieza de la pestaña Reportes de Nómina. Se
 * carga aparte para no sumar Nómina al peso de Reportes. D5: lo de cada persona, solo quien calcula o aprueba.
 */
const ReportesNomina = lazy(() => import('../nomina/reportes/ReportesNomina').then((m) => ({ default: m.ReportesNomina })));
// hon-4c (P10): los reportes de honorarios, solo con «Ver honorarios médicos»
const ReportesHonorarios = lazy(() => import('../nomina/honorarios/ReportesHonorarios').then((m) => ({ default: m.ReportesHonorarios })));

export function PanelRrhh() {
  const { usuario } = useAuth();
  const p = (x: Parameters<typeof tienePermiso>[2]) => tienePermiso(usuario?.permisos ?? [], usuario?.rol, x);
  return (
    <Suspense fallback={<div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}>
      <div className="ck-apilado">
        {p('puede_ver_nomina') && <ReportesNomina detalle={p('puede_calcular_nomina') || p('puede_aprobar_nomina')} />}
        {p('puede_ver_honorarios') && <ReportesHonorarios />}
      </div>
    </Suspense>
  );
}
