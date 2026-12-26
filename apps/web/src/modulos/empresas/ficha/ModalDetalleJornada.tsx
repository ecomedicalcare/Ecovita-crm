import { Link } from 'react-router-dom';
import { APTITUD_EVAL, type JornadaEmpleado } from '@ecovita/shared';
import { Apilado, Cargando, Modal, Vacio, fecha, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveDetalle, detalleJornada } from './api-jornadas';
import { Insignia } from '@/components/ecognia/Insignias';
import { FILA, INICIALES, TONO } from '../clases';

const CITA: Record<string, [string, string]> = {
  pendiente: ['', 'Pendiente'], confirmada: ['info', 'Citado'], en_sala: ['warn', 'En sala'], en_atencion: ['warn', 'En atención'],
  completada: ['ok', 'Atendido'], cancelada: ['danger', 'Cancelada'], no_show: ['danger', 'No vino'],
};
const EVAL: Record<string, [string, string]> = { solicitada: ['', 'Por llenar'], borrador: ['warn', 'En proceso'], finalizado: ['ok', 'Firmada'], anulado: ['danger', 'Anulada'] };
const iniciales = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

function Empleado({ e }: { e: JornadaEmpleado }) {
  const c = CITA[e.cita_estado ?? ''], v = EVAL[e.eval_estado ?? ''], a = APTITUD_EVAL.find(([k]) => k === e.aptitud);
  return (
    <li className={`${FILA} flex-wrap`}>
      <span className="w-12 flex-none font-semibold tabular-nums">{e.hora || '—'}</span>
      <span className={INICIALES}>{iniciales(e.nombre)}</span>
      <span className="flex min-w-0 flex-1 basis-40 flex-col"><Link className="truncate font-semibold text-foreground no-underline hover:text-marca" to={`/pacientes/${e.paciente_id}`}>{e.nombre}</Link>
        <small className="truncate text-muted-foreground">{[e.documento, e.cargo].filter(Boolean).join(' · ')}</small></span>
      <span className="flex flex-wrap items-center gap-1.5">
        {c && <Insignia tono={TONO[c[0]]}>{c[1]}</Insignia>}
        {e.eval_id ? <Link className="rounded-full no-underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" to={`/evaluacion_medica/${e.eval_id}`}
            title={`Evaluación ${e.eval_codigo ?? ''}`}><Insignia tono={TONO[v?.[0] ?? '']} icono="clipboard-check">{a?.[1] ?? v?.[1] ?? 'Evaluación'}</Insignia></Link>
          : <Insignia tono="neutro">Sin evaluación</Insignia>}
      </span>
    </li>
  );
}

/** Detalle de una jornada (empresas-4): cada empleado con su hora, si vino y cómo va su evaluación. */
export function ModalDetalleJornada({ empresa, jornada, onCerrar }: { empresa: number; jornada: number | null; onCerrar: () => void }) {
  const { datos: d, error } = useConsulta(claveDetalle(empresa, jornada ?? 0), () => detalleJornada(empresa, jornada ?? 0), { activa: !!jornada, frescoMs: 0 });
  const j = d?.jornada;
  return (
    <Modal abierto={!!jornada} onCerrar={onCerrar} icono="calendar-range" tamano="lg" titulo={j?.nombre ?? 'Jornada'}
      subtitulo={j ? `${fecha(j.fecha)} · ${j.hora} · ${j.lugar === 'sitio' ? `En la empresa${j.direccion ? `: ${j.direccion}` : ''}` : 'En la clínica'}` : undefined}>
      {error ? <Vacio error icono="circle-x" titulo="No se pudo cargar la jornada" detalle={String(error)} />
        : !d ? <Cargando n={3} />
        : <Apilado>
          <p className="m-0 text-sm text-muted-foreground tabular-nums">{[j!.servicio, j!.medico, j!.tipo_examen].filter(Boolean).join(' · ')} — <b className="text-foreground">{nf(j!.atendidos)}</b> de {nf(j!.citados)} atendidos, {nf(j!.firmadas)} con la evaluación firmada.</p>
          {j!.notas && <p className="m-0 text-sm whitespace-pre-line">{j!.notas}</p>}
          <ul className="m-0 grid list-none gap-0.5 p-0" aria-label="Empleados de la jornada">{d.empleados.map((e) => <Empleado key={e.paciente_id} e={e} />)}</ul>
        </Apilado>}
    </Modal>
  );
}
