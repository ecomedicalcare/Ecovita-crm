import { memo, useCallback } from 'react';
import { pdfHc } from './abrir';
import type { Chart, ChartConfiguration } from 'chart.js';
import type { DatosFicha } from '@ecovita/shared';
import { BotonEnlace, Icono, usePaleta } from '@/kit';
import { cn } from '@/lib/utils';
import { Insignia } from '@/components/ecognia/Insignias';
import { Lienzo } from '@/kit/graficas/Lienzo';
import { enCrm, rutaHistoria } from '../api';
import { Btn, GRANDE, TARJETA, TEXTO, Titulo, cuando, diasA, fechaPv } from './piezas';

/**
 * Pestaña Resumen (pac_render_tab_resumen): salud del expediente (anillo y lo que falta con su peso), próxima cita,
 * última evaluación con signos vitales, tendencia de signos vitales (Chart.js), último certificado, empresa,
 * tratamientos activos y acciones rápidas.
 */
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
  const P = usePaleta();
  // arq-1: el Lienzo del kit la crea una vez y la actualiza en su lugar
  const cfg = useCallback((): ChartConfiguration => ({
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
    }), [v, P]);
  return <div className="relative h-70"><Lienzo cfg={cfg} etiqueta="Presión arterial y peso por evaluación" /></div>;
});

/** Tarjeta del resumen: fondo gris, forma orgánica y su título pequeño con el ícono del tono (data-tono). */
const ANCHA = 'col-span-full';

export function Resumen({ d, puede }: { d: DatosFicha; puede: { editar: boolean; eval: boolean; cert: boolean; hc: boolean } }) {
  const p = d.paciente;
  const prox = d.proxima;
  const dp = prox ? diasA(prox.fecha) ?? 0 : 0;
  const ue = d.ultimaEval;
  const cert = d.certs.find((c) => c.estado === 'activo');
  const dv = cert?.vence ? diasA(cert.vence) : null;
  const tonoCert = dv === null ? 'acc' : dv < 0 ? 'danger' : dv < 15 ? 'warn' : 'ok';
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <article className={TARJETA} data-tono="acc">
        <Titulo ico="list-checks">Salud del expediente</Titulo>
        <div className="flex items-center gap-4">
          <div className="pac-anillo ficha-anillo relative grid size-23 flex-none place-items-center rounded-full drop-shadow-md" style={{ ['--p' as string]: p.completitud }}><b className="relative text-xl font-extrabold">{p.completitud}%</b></div>
          <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
            {!p.faltan.length ? <><strong className="text-sm text-foreground">Expediente completo</strong><span>Todos los datos de identificación, contacto e historia clínica están registrados.</span></> : (
              <>
                <strong className="text-sm text-foreground">Faltan {p.faltan.length} dato{p.faltan.length === 1 ? '' : 's'}</strong>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">{p.faltan.map((f) => <li key={f.k} className="flex items-center gap-1.5 text-xs"><Icono n="circle-dot" className="text-aviso" /> {f.txt} <em className="ml-auto font-extrabold text-primary not-italic">+{f.peso}%</em></li>)}</ul>
                {puede.editar && <Btn to={`/pacientes/${p.id}/editar`} ico="arrow-right" txt="Completar datos" />}
              </>
            )}
          </div>
        </div>
      </article>

      <article className={cn(TARJETA, 'bg-ficha-cita')} data-tono="acc">
        <Titulo ico="calendar-clock">Próxima cita</Titulo>
        {prox ? (
          <>
            <div className={GRANDE}>{prox.estudio ?? 'Cita médica'}</div>
            <div className={TEXTO}>{fechaPv(prox.fecha, true)} <Insignia tono={dp <= 1 ? 'aviso' : 'info'} icono={dp <= 1 ? 'bell-ring' : 'timer'}>{cuando(dp)}</Insignia></div>
          </>
        ) : (
          <><div className={TEXTO}>Sin citas programadas.</div><div className="mt-3"><Btn to={`/agenda?paciente_id=${p.id}`} ico="calendar-plus" txt="Agendar cita" v="soft" /></div></>
        )}
      </article>

      <article className={TARJETA} data-tono="acc">
        <Titulo ico="stethoscope">Última evaluación</Titulo>
        {ue ? (
          <>
            <div className={GRANDE}>{fechaPv(ue.fecha)}</div>
            {ue.dx && <div className={TEXTO}>Dx: {ue.dx}</div>}
            {!!ue.sis && (
              <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {([[`${ue.sis}/${ue.dia}`, 'TA mmHg'], [ue.fc ?? '—', 'FC lpm'], [ue.peso ?? '—', 'Peso kg'], [ue.talla ?? '—', 'Talla cm']] as const).map(([v, t]) => (
                  <div key={t} className="flex flex-col items-center rounded-xl border border-border bg-card px-1 py-2"><b className="text-sm">{v}</b><small className="text-2xs text-muted-foreground">{t}</small></div>
                ))}
              </div>
            )}
          </>
        ) : <div className={TEXTO}>Sin evaluaciones registradas.</div>}
      </article>

      <article className={cn(TARJETA, ANCHA)} data-tono="acc">
        <Titulo ico="activity" nota="últimas evaluaciones">Tendencia de signos vitales</Titulo>
        {d.vitales.length >= 2 ? <Vitales v={d.vitales} />
          : <div className={cn(TEXTO, 'flex items-center justify-center gap-2 px-2 py-6 text-center')}><Icono n="activity" /> Hacen falta al menos dos evaluaciones con signos vitales para dibujar la tendencia.</div>}
      </article>

      <article className={cn(TARJETA, tonoCert === 'ok' && 'border-ok/30', tonoCert === 'warn' && 'border-aviso/35', tonoCert === 'danger' && 'border-destructive/35')} data-tono={tonoCert}>
        <Titulo ico="scroll-text">Último certificado</Titulo>
        {cert ? (
          <>
            <div className={GRANDE}>{cert.numero}</div>
            <div className={TEXTO}>{TIPOS[cert.tipo] ?? cert.tipo.replace(/_/g, ' ')}{dv !== null && <> · <strong>{dv < 0 ? 'Vencido' : dv === 0 ? 'Vence hoy' : `Vence en ${dv} días`}</strong></>}</div>
            <div className="mt-3"><Btn to={`/certificados/${cert.id}?pdf=1`} ico="file-text" txt="Ver PDF" v="soft" /></div>
          </>
        ) : <div className={TEXTO}>Sin certificados emitidos.</div>}
      </article>

      <article className={TARJETA} data-tono="acc">
        <Titulo ico="building-2">Empresa</Titulo>
        {p.empresa ? (
          <>
            <div className={GRANDE}>{p.empresa.nombre}</div>
            {p.empresa.sector && <div className={TEXTO}>{p.empresa.sector}</div>}
            <div className="mt-3"><Btn to={`/empresas/${p.empresaId}`} ico="building-2" txt="Ver empresa" v="soft" /></div>
          </>
        ) : <div className={TEXTO}>Sin empresa vinculada.</div>}
      </article>

      {!!d.tratamientos.length && (
        <article className={cn(TARJETA, ANCHA)} data-tono="acc">
          <Titulo ico="pill">Tratamientos activos</Titulo>
          <div className="grid grid-cols-auto-tratamiento gap-2.5">{d.tratamientos.map((t, k) => (
            <div key={k} className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5">
              <span data-tono="rosa" className="pac-tono inline-grid size-8 place-items-center rounded-full bg-tono-suave text-tono"><Icono n="pill" /></span>
              <div className="flex min-w-0 flex-col"><b>{t.medicamento}</b><small className="text-xs text-muted-foreground">{t.dosis} · {t.frecuencia}</small></div>
            </div>
          ))}</div>
        </article>
      )}

      <article className={cn(TARJETA, ANCHA)} data-tono="acc">
        <Titulo ico="zap">Acciones rápidas</Titulo>
        <div className="flex flex-wrap gap-2">
          {puede.cert && <Btn to={`/certificados?nuevo=1&pid=${p.id}`} ico="scroll-text" txt="Nuevo certificado" v="primary" />}
          {puede.eval && <Btn to={`/evaluacion_medica/nueva?paciente_id=${p.id}`} ico="stethoscope" txt="Nueva evaluación" />}
          <Btn to={`/agenda?paciente_id=${p.id}`} ico="calendar-plus" txt="Agendar cita" />
          {puede.hc && p.hc && <BotonEnlace icono="clipboard-list" href={rutaHistoria(p.id)}>Historia clínica</BotonEnlace>}
          {p.hc && <Btn onClick={() => pdfHc(p.id)} ico="file-down" txt="Exportar HC (PDF)" />}
          {puede.editar && <Btn to={`/pacientes/${p.id}/editar`} ico="pencil" txt="Editar datos" />}
        </div>
      </article>
    </div>
  );
}
