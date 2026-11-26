import { memo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CategoryScale, Chart, Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js';
import type { DatosFicha } from '@ecovita/shared';
import { Icono, aplicarTemaChart, usePaleta } from '@/kit';
import { enCrm, rutaHistoria } from '../api';
import { Btn, cuando, diasA, fechaPv } from './piezas';
import '@/kit/estilos/modulos/historia.css';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/**
 * Pestaña Resumen (pac_render_tab_resumen): salud del expediente (anillo y lo que falta con su peso), próxima cita,
 * última evaluación con signos vitales, tendencia de signos vitales (Chart.js), último certificado, empresa,
 * tratamientos activos y acciones rápidas.
 */
Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);
aplicarTemaChart(Chart as never);
const TIPOS: Record<string, string> = { escolar: 'Escolar', laboral: 'Laboral', viaje: 'Viaje', aptitud_fisica: 'Aptitud física', buena_salud: 'Buena salud', reposo: 'Reposo' };

/** Relleno de la sistólica: rojo suave que se desvanece hacia abajo (el crmGradient del CRM). */
const degradado = (c: { chart: Chart }) => {
  const a = c.chart.chartArea;
  if (!a) return 'rgba(220,38,38,.12)';
  const g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
  g.addColorStop(0, 'rgba(220,38,38,.28)');
  g.addColorStop(1, 'rgba(220,38,38,0)');
  return g;
};

const Vitales = memo(function Vitales({ v }: { v: DatosFicha['vitales'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const P = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const g = new Chart(ref.current, {
      type: 'line',
      data: { labels: v.map((x) => x.f), datasets: [
        { label: 'Sistólica (mmHg)', data: v.map((x) => x.sis), borderColor: '#dc2626', backgroundColor: degradado, pointBackgroundColor: '#dc2626', fill: 'start', tension: 0.4, pointRadius: 4, pointHoverRadius: 6, borderWidth: 2.5 } as never,
        { label: 'Diastólica (mmHg)', data: v.map((x) => x.dia), borderColor: '#2563eb', backgroundColor: '#2563eb', tension: 0.4, pointRadius: 3, pointHoverRadius: 5, borderWidth: 2.5, fill: false },
        { label: 'Peso (kg)', data: v.map((x) => x.peso), yAxisID: 'y1', borderColor: P.acc, backgroundColor: P.acc, borderDash: [6, 4], tension: 0.4, pointRadius: 3, borderWidth: 2, fill: false, spanGaps: true },
        { label: 'FC (lpm)', data: v.map((x) => x.fc), borderColor: '#d97706', backgroundColor: '#d97706', tension: 0.4, pointRadius: 3, borderWidth: 2, fill: false, hidden: true, spanGaps: true },
      ] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { y: { grid: { drawOnChartArea: true } }, y1: { position: 'right', grid: { display: false } }, x: { grid: { display: false } } },
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } },
    });
    return () => g.destroy();
  }, [v, P]);
  return <div className="pv-chartbox"><canvas ref={ref} aria-label="Presión arterial y peso por evaluación" role="img" /></div>;
});

export function Resumen({ d, puede }: { d: DatosFicha; puede: { editar: boolean; eval: boolean; cert: boolean; hc: boolean } }) {
  const p = d.paciente;
  const prox = d.proxima;
  const dp = prox ? diasA(prox.fecha) ?? 0 : 0;
  const ue = d.ultimaEval;
  const cert = d.certs.find((c) => c.estado === 'activo');
  const dv = cert?.vence ? diasA(cert.vence) : null;
  const tonoCert = dv === null ? '' : dv < 0 ? 'danger' : dv < 15 ? 'warn' : 'ok';
  let i = 0;
  const st = () => ({ ['--i' as string]: i++ });
  return (
    <div className="pv-grid">
      <article className="pv-card pv-card--comp" style={st()}>
        <div className="pv-card__h"><Icono n="list-checks" /> Salud del expediente</div>
        <div className="pv-comp">
          <div className="pv-ring" style={{ ['--p' as string]: p.completitud }}><b>{p.completitud}%</b></div>
          <div className="pv-comp__txt">
            {!p.faltan.length ? <><strong>Expediente completo</strong><span>Todos los datos de identificación, contacto e historia clínica están registrados.</span></> : (
              <>
                <strong>Faltan {p.faltan.length} dato{p.faltan.length === 1 ? '' : 's'}</strong>
                <ul className="pv-missing">{p.faltan.map((f) => <li key={f.k}><Icono n="circle-dot" /> {f.txt} <em>+{f.peso}%</em></li>)}</ul>
                {puede.editar && <Btn to={`/pacientes/${p.id}/editar`} ico="arrow-right" txt="Completar datos" />}
              </>
            )}
          </div>
        </div>
      </article>

      <article className="pv-card pv-card--cita" style={st()}>
        <div className="pv-card__h"><Icono n="calendar-clock" /> Próxima cita</div>
        {prox ? (
          <>
            <div className="pv-big">{prox.estudio ?? 'Cita médica'}</div>
            <div className="pv-card__s">{fechaPv(prox.fecha, true)} <span className={`pv-chip pv-chip--${dp <= 1 ? 'warn' : 'info'}`}><Icono n={dp <= 1 ? 'bell-ring' : 'timer'} /> {cuando(dp)}</span></div>
          </>
        ) : (
          <><div className="pv-card__s">Sin citas programadas.</div><div className="pv-card__a"><Btn to={`agenda.php?paciente_id=${p.id}`} ico="calendar-plus" txt="Agendar cita" v="soft" /></div></>
        )}
      </article>

      <article className="pv-card" style={st()}>
        <div className="pv-card__h"><Icono n="stethoscope" /> Última evaluación</div>
        {ue ? (
          <>
            <div className="pv-big">{fechaPv(ue.fecha)}</div>
            {ue.dx && <div className="pv-card__s">Dx: {ue.dx}</div>}
            {!!ue.sis && (
              <div className="pv-vitals">
                <div><b>{ue.sis}/{ue.dia}</b><small>TA mmHg</small></div><div><b>{ue.fc ?? '—'}</b><small>FC lpm</small></div>
                <div><b>{ue.peso ?? '—'}</b><small>Peso kg</small></div><div><b>{ue.talla ?? '—'}</b><small>Talla cm</small></div>
              </div>
            )}
          </>
        ) : <div className="pv-card__s">Sin evaluaciones registradas.</div>}
      </article>

      <article className="pv-card pv-card--wide pv-card--chart" style={st()}>
        <div className="pv-card__h"><Icono n="activity" /> Tendencia de signos vitales <small>últimas evaluaciones</small></div>
        {d.vitales.length >= 2 ? <Vitales v={d.vitales} />
          : <div className="pv-card__s pv-card__s--c"><Icono n="activity" /> Hacen falta al menos dos evaluaciones con signos vitales para dibujar la tendencia.</div>}
      </article>

      <article className={`pv-card${tonoCert ? ` pv-card--${tonoCert}` : ''}`} style={st()}>
        <div className="pv-card__h"><Icono n="scroll-text" /> Último certificado</div>
        {cert ? (
          <>
            <div className="pv-big">{cert.numero}</div>
            <div className="pv-card__s">{TIPOS[cert.tipo] ?? cert.tipo.replace(/_/g, ' ')}{dv !== null && <> · <strong>{dv < 0 ? 'Vencido' : dv === 0 ? 'Vence hoy' : `Vence en ${dv} días`}</strong></>}</div>
            <div className="pv-card__a"><Btn to={`certificados-pdf.php?id=${cert.id}`} ico="file-text" txt="Ver PDF" v="soft" /></div>
          </>
        ) : <div className="pv-card__s">Sin certificados emitidos.</div>}
      </article>

      <article className="pv-card" style={st()}>
        <div className="pv-card__h"><Icono n="building-2" /> Empresa</div>
        {p.empresa ? (
          <>
            <div className="pv-big">{p.empresa.nombre}</div>
            {p.empresa.sector && <div className="pv-card__s">{p.empresa.sector}</div>}
            <div className="pv-card__a"><Btn to={`empresas.php?modo=ver&id=${p.empresaId}`} ico="building-2" txt="Ver empresa" v="soft" /></div>
          </>
        ) : <div className="pv-card__s">Sin empresa vinculada.</div>}
      </article>

      {!!d.tratamientos.length && (
        <article className="pv-card pv-card--wide" style={st()}>
          <div className="pv-card__h"><Icono n="pill" /> Tratamientos activos</div>
          <div className="pv-treats">{d.tratamientos.map((t, k) => <div key={k} className="pv-treat"><span><Icono n="pill" /></span><div><b>{t.medicamento}</b><small>{t.dosis} · {t.frecuencia}</small></div></div>)}</div>
        </article>
      )}

      <article className="pv-card pv-card--wide" style={st()}>
        <div className="pv-card__h"><Icono n="zap" /> Acciones rápidas</div>
        <div className="pv-quick">
          {puede.cert && <Btn to={`/certificados?nuevo=1&pid=${p.id}`} ico="scroll-text" txt="Nuevo certificado" v="primary" />}
          {puede.eval && <Btn to={`evaluacion-medica.php?paciente_id=${p.id}`} ico="stethoscope" txt="Nueva evaluación" />}
          <Btn to={`agenda.php?paciente_id=${p.id}`} ico="calendar-plus" txt="Agendar cita" />
          {puede.hc && p.hc && <Link className="pv-btn" to={rutaHistoria(p.id)}><Icono n="clipboard-list" /> Historia clínica</Link>}
          {p.hc && <Btn to={`hc-exportar-pdf.php?hc_id=${p.hc.id}`} ico="file-down" txt="Exportar HC (PDF)" />}
          {puede.editar && <Btn to={`/pacientes/${p.id}/editar`} ico="pencil" txt="Editar datos" />}
        </div>
      </article>
    </div>
  );
}
