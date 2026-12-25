import { memo, useCallback, useMemo, type ReactNode } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { StatsPacientes } from '@ecovita/shared';
import { Alternar, Icono, Vacio, usePaleta, type Paleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { Lienzo } from '@/kit/graficas/Lienzo';
import { cn } from '@/lib/utils';
import { TARJETA_RESUMEN } from './clases';

const CAJA = 'relative h-60 min-h-0 min-w-0 flex-none';
const TARJETA = cn(TARJETA_RESUMEN, 'animable:animate-pac-sube');

/**
 * Gráficas de pacientes en el panel «Resumen» (receta común, Carlos 9-dic-2026): altas por periodo con el total acumulado
 * (12 semanas, 6 o 12 meses; el periodo va en su cabecera) y la pirámide de edad y sexo, a lo ancho; y la cobertura de
 * seguro (top 5 + otros + sin seguro, con el % que tiene seguro en el centro), en media fila. Chart.js con el tema del kit.
 */
const C = { azul: '#3b82f6', rosa: '#ec4899', gris: '#94a3b8', ambar: '#d97706', morado: '#7c3aed', verde: '#059669' };
const suma = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** dash-7 (§1i): las barras van con 2D · 3D y burbuja; las demás siguen en Chart.js. */
function Grafica({ cfg, vacia, etiqueta }: { cfg: ChartConfiguration; vacia: boolean; etiqueta: string }) {
  const fija = useCallback(() => cfg, [cfg]);
  if (!vacia && cfg.type === 'bar') return <GraficaBarras cfg={fija} clave={`pa:${etiqueta}`} etiqueta={etiqueta} />;
  return <GraficaCanvas cfg={cfg} vacia={vacia} etiqueta={etiqueta} />;
}
function GraficaCanvas({ cfg, vacia, etiqueta }: { cfg: ChartConfiguration; vacia: boolean; etiqueta: string }) {
  return vacia ? <Vacio icono="chart-no-axes-combined" titulo="Aún no hay datos para mostrar" /> : <Lienzo cfg={cfg} etiqueta={etiqueta} />;
}

/** Configuraciones de las gráficas (arq-1: se memorizan en Analisis). */
function configs(s: StatsPacientes, P: Paleta) {
  const sr = s.serie;
  const es = s.edadSexo;
  const sg = s.seguros;
  const totS = suma(sg.map((x) => x.c));
  const conSeg = suma(sg.filter((x) => x.nombre !== 'Sin seguro registrado').map((x) => x.c));
  const pal = [P.acc, C.azul, C.morado, C.ambar, C.rosa, C.verde, C.gris];
  const altas: ChartConfiguration = {
    type: 'bar',
    data: { labels: sr.labels, datasets: [
      { type: 'bar', label: 'Nuevos pacientes', data: sr.altas, backgroundColor: P.acc, borderRadius: 8, maxBarThickness: 34, order: 2, crmGradient: true } as never,
    ] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } } },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } },
  };
  const edad: ChartConfiguration = {
    type: 'bar',
    data: { labels: es.labels, datasets: [
      { label: 'Masculino', data: es.M.map((v) => -v), backgroundColor: C.azul, borderRadius: 6, maxBarThickness: 18 },
      { label: 'Femenino', data: es.F, backgroundColor: C.rosa, borderRadius: 6, maxBarThickness: 18 },
      { label: 'Otro', data: es.Otro, backgroundColor: C.gris, borderRadius: 6, maxBarThickness: 18 },
    ] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      scales: { x: { stacked: true, ticks: { callback: (v) => Math.abs(Number(v)) } }, y: { stacked: true, grid: { display: false } } },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${Math.abs(Number(c.parsed.x))}` } } } },
  };
  const seguro = {
    type: 'doughnut',
    data: { labels: sg.map((x) => x.nombre), datasets: [{ data: sg.map((x) => x.c), backgroundColor: sg.map((x, i) => (x.nombre === 'Sin seguro registrado' ? '#cbd5e1' : pal[i % pal.length]!)), borderWidth: 0, hoverOffset: 8 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} (${totS ? Math.round((Number(c.parsed) / totS) * 100) : 0}%)` } } } },
 } as ChartConfiguration<'doughnut'>;
  return { sr, es, totS, conSeg, altas, edad, seguro };
}

interface Props {
  s: StatsPacientes | undefined;
  /** Selector de periodo de la gráfica de altas. */
  periodo?: ReactNode;
}
const PERIODOS: [string, string][] = [['12s', '12 semanas'], ['6m', '6 meses'], ['12m', '12 meses']];

/** Periodo de la gráfica de altas: va en la cabecera de esa misma gráfica. */
export function Periodo({ valor, poner }: { valor: string; poner: (p: string) => void }) {
  return <Alternar etiqueta="Periodo de la gráfica de altas" valor={valor} onCambiar={poner} opciones={PERIODOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />;
}

function Cabeza({ ico, t, hint, extra }: { ico: string; t: string; hint: string; extra?: ReactNode }) {
  return (
    <header className="mb-2 flex flex-col items-start gap-0.5">
      <h3 className="m-0 inline-flex items-center gap-2 text-sm font-extrabold text-foreground">
        <span className="inline-grid size-6.5 place-items-center rounded-full bg-marca-suave text-sm text-primary"><Icono n={ico} /></span> {t}
      </h3>
      <span className="text-xs text-muted-foreground">{hint}</span>{extra}
    </header>
  );
}

/** memo: las gráficas solo se rehacen cuando cambian los datos (no al escribir en el buscador). */
export const Analisis = memo(function Analisis({ s, periodo }: Props) {
  // El color principal sale de la paleta de «Personalizar» (y cambia con ella)
  const P = usePaleta();
  // arq-1: las configuraciones se arman solo si cambian los datos o la paleta (antes, en cada render: la gráfica se rehacía)
  const c = useMemo(() => (s ? configs(s, P) : null), [s, P]);
  if (!s || !c) return <div className="contents" aria-busy="true">{[0, 1, 2].map((i) => <article key={i} className={cn(TARJETA_RESUMEN, 'pac-cargando min-h-82 animable:animate-pac-brilla')} />)}</div>;
  const { sr, es, totS, conSeg, altas, edad, seguro } = c;
  return (
    <div className="contents">
      <article className={cn(TARJETA, 'order-1 @xl:col-span-full')}>
        <Cabeza ico="chart-column" t="Altas de pacientes" hint="Nuevos por periodo (el total está en «Activos»)" extra={periodo} />
        <div className={CAJA}><Grafica cfg={altas} vacia={suma(sr.altas) === 0 && s.activos === 0} etiqueta="Altas de pacientes por periodo" /></div>
      </article>
      <article className={cn(TARJETA, 'order-6 @xl:col-span-full')}>
        <Cabeza ico="users-round" t="Edad y sexo" hint="Quiénes son nuestros pacientes" />
        <div className={CAJA}><Grafica cfg={edad} vacia={suma([...es.M, ...es.F, ...es.Otro]) === 0} etiqueta="Pirámide de edad y sexo" /></div>
      </article>
      <article className={cn(TARJETA, 'order-4')}>
        <Cabeza ico="shield-check" t="Cobertura de seguro" hint="Aseguradoras con más pacientes" />
        <div className={CAJA}>
          <Grafica cfg={seguro as unknown as ChartConfiguration} vacia={totS === 0} etiqueta="Pacientes por seguro médico" />
          {totS > 0 && <div className="pac-centro-dona pointer-events-none absolute left-1/2 flex -translate-1/2 flex-col items-center leading-tight"><b className="text-3xl font-extrabold text-foreground">{Math.round((conSeg / totS) * 100)} %</b><span className="text-xs text-muted-foreground">con seguro</span></div>}
        </div>
      </article>
    </div>
  );
});
