import { useCallback } from 'react';
import type { ExpedienteHc } from '@ecovita/shared';
import { Boton, Icono, Vacio, corta, fecha } from '@/kit';
import { CabezaPane, fechaLarga, hora } from '../util';
import { GraficaLinea } from './Grafica';
import { Linea } from './Linea';
import '@/kit/estilos/modulos/historia.css';

/**
 * Resumen: evolución del paciente (últimas 8 consultas en línea de tiempo) y, al lado, lista de problemas, medicación
 * activa, tendencia de presión y peso, y las próximas citas.
 */
interface Props {
  d: ExpedienteHc;
  hoy: string;
  nueva: () => void;
  a: { editar: (id: number) => void; ver: (id: number) => void; comparar: (id: number) => void; todas: () => void };
}

export function TabResumen({ d, hoy, nueva, a }: Props) {
  const cons = d.consultas;
  const act = d.tratamientos.filter((t) => t.activo);
  const prob = [...d.problemas].sort((x, y) => y.veces - x.veces || String(y.ultima).localeCompare(String(x.ultima)));
  const conSv = cons.filter((c) => c.signos && c.estado === 'cerrada').reverse();
  const prox = (d.documentos.citas ?? []).filter((c) => String(c.fecha) >= hoy && !['cancelada', 'no_show'].includes(String(c.estado)))
    .sort((x, y) => String(x.fecha).localeCompare(String(y.fecha)));
  const cfg = useCallback((tc: string) => ({
    type: 'line' as const,
    data: {
      labels: conSv.map((c) => corta(c.fecha_consulta)),
      datasets: [
        { label: 'Sistólica', data: conSv.map((c) => c.signos!.presion_sistolica), borderColor: '#dc2626', backgroundColor: '#dc2626', tension: 0.35, pointRadius: 3, yAxisID: 'y' },
        { label: 'Diastólica', data: conSv.map((c) => c.signos!.presion_diastolica), borderColor: '#f97316', backgroundColor: '#f97316', tension: 0.35, pointRadius: 3, yAxisID: 'y' },
        { label: 'Peso (kg)', data: conSv.map((c) => c.signos!.peso), borderColor: '#0d9488', backgroundColor: '#0d9488', borderDash: [5, 4], tension: 0.35, pointRadius: 3, yAxisID: 'y2' },
      ],
    },
    options: {
      plugins: { legend: { labels: { color: tc, boxWidth: 10, font: { size: 10 } } } },
      scales: {
        x: { ticks: { color: tc, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: tc, font: { size: 10 } }, grid: { color: 'rgba(100,116,139,.12)' } },
        y2: { position: 'right' as const, ticks: { color: tc, font: { size: 10 } }, grid: { display: false } },
      },
    },
  }), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="hc-res">
      <div className="hc-res__tl">
        <CabezaPane ico="git-commit-vertical" titulo="Evolución del paciente"
          sub={cons.length ? `${cons.length} consulta${cons.length === 1 ? '' : 's'} · de la más reciente a la primera, con lo que cambió en cada visita` : 'Aquí se irá construyendo la historia con cada consulta'}
          cta={d.puede.consultar && <Boton variante="primary" tamano="sm" icono="plus" onClick={nueva}>Nueva consulta</Boton>} />
        <div className="hc-tlwrap">
          {cons.length ? <Linea d={d} max={8} a={a} />
            : <Vacio icono="stethoscope" titulo="Todavía no hay consultas" detalle="Registra la primera consulta: motivo, signos, diagnóstico y plan. Cada consulta nueva se suma a esta línea de tiempo." />}
        </div>
        {cons.length > 8 && <Boton variante="ghost" icono="list" className="hc-vermas" onClick={a.todas}>Ver las {cons.length} consultas</Boton>}
      </div>
      <div className="hc-res__side">
        <section className="hc-box">
          <h4><Icono n="list-checks" /> Lista de problemas</h4>
          {prob.length ? (
            <ul className="hc-prob">
              {prob.slice(0, 8).map((x) => (
                <li key={`${x.cie10}${x.nombre}`}>
                  <span className="ck-code">{x.cie10 || '—'}</span>
                  <div><b>{x.nombre}</b><small>{x.veces > 1 ? `${x.veces} consultas · ` : ''}desde {fecha(x.primera)}</small></div>
                  {x.tipo === 'definitivo' && <span className="ck-tag ck-tag--ok" title="Diagnóstico definitivo"><Icono n="check" /></span>}
                </li>
              ))}
            </ul>
          ) : <p className="hc-box__vacio">Sin diagnósticos todavía.</p>}
        </section>
        <section className="hc-box">
          <h4><Icono n="pill" /> Medicación activa</h4>
          {act.length ? (
            <ul className="hc-medmini">{act.map((t) => <li key={t.id}><b>{t.medicamento}</b><small>{[t.dosis, t.frecuencia, t.duracion].filter(Boolean).join(' · ')}</small></li>)}</ul>
          ) : <p className="hc-box__vacio">{d.hc.no_aplica.includes('tratamientos') ? 'Sin medicación habitual.' : 'No hay medicamentos activos.'}</p>}
        </section>
        <section className="hc-box">
          <h4><Icono n="chart-line" /> Tendencia · presión y peso</h4>
          {conSv.length >= 2 ? <div className="hc-minichart"><GraficaLinea cfg={cfg} etiqueta="Presión arterial y peso por consulta" /></div>
            : <p className="hc-box__vacio">{conSv.length ? 'Con la próxima toma de signos verás la tendencia.' : 'Sin signos vitales registrados.'}</p>}
        </section>
        {prox.length > 0 && (
          <section className="hc-box">
            <h4><Icono n="calendar-heart" /> Próximas citas</h4>
            <ul className="hc-medmini">
              {prox.slice(0, 3).map((c) => <li key={String(c.id)}><b>{fechaLarga(String(c.fecha))} · {hora(String(c.fecha))}</b><small>{String(c.estudio || 'Cita')}{c.medico ? ` · ${String(c.medico)}` : ''}</small></li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
