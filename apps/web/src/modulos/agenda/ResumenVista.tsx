import { lazy, Suspense, useState } from 'react';
import { Boton, Cargando, FalloLinea, Panel, TarjetaCifra } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { claveResumen, resumen } from './api';
import { etiquetaPeriodo } from './util';
import { cifras } from './resumen/datos';
import { PieResumen } from './resumen/PieResumen';

/**
 * «Resumen» de lo que estás mirando (el día, la semana, el mes, el año o la lista). Auditoría de la Agenda (Carlos,
 * 29-dic-2026: «debe ser panel lateral con gráficas»): pasó de tarjeta emergente con cuatro cartas que se voltean a panel
 * lateral del kit. Arriba, las cifras con su cambio frente al período anterior de igual largo; abajo, la serie (2D · 3D),
 * el mapa de calor de días y horas, estados, cobros, estudios, médicos, pacientes y tiempos. Sin «Ver facturas», el
 * servidor manda los montos en 0 y aquí no se muestran.
 */
interface Props { vista: string; fecha: string; desde?: string; hasta?: string; medico: number }

const Graficas = lazy(() => import('./resumen/GraficasResumen'));
const COMPARADO: Record<string, string> = { day: 'el día anterior', week: 'la semana anterior', month: 'el período anterior', year: 'el año anterior' };

export function ResumenVista({ vista, fecha, desde, hasta, medico }: Props) {
  const [ab, setAb] = useState(false);
  const uid = useAuth().usuario?.id ?? 0;
  const [d, h] = vista === 'year' ? [`${fecha.slice(0, 4)}-01-01`, `${fecha.slice(0, 4)}-12-31`] : [desde || fecha, hasta || fecha];
  const clave = claveResumen(d, h, medico);
  const { datos: r, error, recargar } = useConsulta(clave, () => resumen(clave), { activa: ab, mantener: true, cadaMs: 60_000 });
  const periodo = vista === 'sala' ? 'Hoy' : etiquetaPeriodo(vista === 'list' ? 'list' : vista === 'medicos' ? 'day' : vista, fecha, d, h);
  const comparado = COMPARADO[d === h ? 'day' : vista] ?? 'el período anterior';
  return (
    <>
      <Boton variante="ghost" icono="sparkles" aria-expanded={ab} aria-haspopup="dialog" onClick={() => setAb(true)}>Resumen</Boton>
      <Panel abierto={ab} onCerrar={() => setAb(false)} sinAvisoCambios ancho antetitulo="Resumen" iconoAntetitulo="sparkles" nombre={periodo}
        meta={r ? `Comparado con ${comparado}${medico ? ' · filtrado por médico' : ''}` : undefined}
        pie={r ? <PieResumen key={r.meta_dia} r={r} periodo={periodo} medico={medico} /> : undefined}>
        {!r && error ? <FalloLinea mensaje="No se pudo cargar el resumen" onReintentar={recargar} /> : !r ? <Cargando n={3} /> : (
          <div className="@container flex flex-col gap-4">
            <div role="group" className="grid gap-2 @lg:grid-cols-2 @3xl:grid-cols-3" aria-label="Cifras del período">
              {cifras(r, comparado).map((c, i) => <TarjetaCifra key={i} c={c} />)}
            </div>
            {!r.montos && <p className="m-0 text-sm text-muted-foreground">Los montos se muestran con el permiso «Ver facturas».</p>}
            <Suspense fallback={<Cargando n={2} />}><Graficas r={r} clave={`agenda:resumen:${uid}`} /></Suspense>
          </div>
        )}
      </Panel>
    </>
  );
}
