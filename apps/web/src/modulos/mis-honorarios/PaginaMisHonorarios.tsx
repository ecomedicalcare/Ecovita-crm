import { Icono, PestanasGoo, Vacio, Reintentar } from '@/kit';
import { EsqueletoModulo } from '@/kit/EsqueletoModulo';
import { useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_ESTIMADO, estimado } from './api';
import { EsteMes } from './EsteMes';
import { MisConstancias } from './MisConstancias';
import { MisLiquidaciones } from './MisLiquidaciones';

/**
 * /mis-honorarios (hon-4b, P7 aprobada por Carlos el 17-dic-2026): el portal del médico vinculado a su usuario. Solo ve lo
 * suyo: lo estimado de este mes, sus liquidaciones (con objetar y «Conforme») y sus constancias de retención.
 */
type Pestana = 'mes' | 'liquidaciones' | 'constancias';
const PESTANAS: { valor: Pestana; etiqueta: string; icono: string }[] = [
  { valor: 'mes', etiqueta: 'Este mes', icono: 'calendar-days' }, { valor: 'liquidaciones', etiqueta: 'Liquidaciones', icono: 'file-check' },
  { valor: 'constancias', etiqueta: 'Constancias', icono: 'file-badge' },
];

export function PaginaMisHonorarios() {
  const [f, setF] = useVista('mis-honorarios', { pestana: 'mes' as Pestana });
  const { datos: est, error, recargar } = useConsulta(CLAVE_ESTIMADO, estimado);
  if (!est && !error) return <EsqueletoModulo cifras={0} />;
  const pestana = PESTANAS.some((p) => p.valor === f.pestana) ? f.pestana : 'mes';
  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="hand-coins" /></span> Mis honorarios</h1>
          <p className="ck-sub">Lo que la clínica le liquida: lo estimado de este mes, sus liquidaciones y comprobantes, y sus constancias de retención.</p>
        </div>
      </header>
      {error && !est ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar sus honorarios" detalle={String(error)} extra={<Reintentar fn={recargar} />} />
        : est && !est.medico ? <Vacio icono="user-round-x" titulo="Su usuario no está vinculado a un médico"
          detalle="Pídale a la administración que lo vincule en su ficha de médico (campo «Usuario de acceso»)." />
        : est && <>
          <PestanasGoo etiqueta="Secciones de Mis honorarios" activa={pestana} onCambiar={(v) => setF({ pestana: v as Pestana })} pestanas={PESTANAS} />
          {pestana === 'mes' && <EsteMes d={est} />}
          {pestana === 'liquidaciones' && <MisLiquidaciones />}
          {pestana === 'constancias' && <MisConstancias />}
        </>}
    </div>
  );
}
