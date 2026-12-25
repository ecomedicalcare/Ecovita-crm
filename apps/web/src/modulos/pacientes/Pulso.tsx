import type { StatsPacientes } from '@ecovita/shared';
import { Contador, Icono, hace, money, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { FOCO, ROTULO, TARJETA_RESUMEN } from './clases';

/**
 * Pulso de pacientes en el panel «Resumen»: tres indicadores (receta común: activos y salud en la primera fila; lo que
 * requiere atención; la curva de crecimiento junto a la dona de seguros; las altas son la gráfica principal).
 * Pacientes activos (número, «+N este mes», «N hoy», «mes pasado», curva suave del acumulado y último ingreso) ·
 * Salud de los expedientes (anillo de completitud, con HC, incompletos → filtro) · Requieren atención (alergias graves,
 * saldos, estudios por informar, certificados por vencer, sin HC; lo que tiene filtro lleva a él).
 */
interface Props {
  s: StatsPacientes | undefined;
  irChip: (chip: string) => void;
}

const CURVA = 'pac-curva mt-auto h-15 w-full overflow-visible';
const MINI_K = 'block text-xs font-semibold text-muted-foreground';
const MINI_V = 'block text-sm font-extrabold text-foreground tabular-nums';
const ITEM = 'flex w-full items-center gap-3 rounded-2xl border border-transparent bg-tono-suave px-3 py-2 text-left text-foreground';

/** Curva Catmull-Rom → Bézier (como pmSparkline): orgánica, con área en degradado y punto que late al final. */
function Curva({ v }: { v: number[] }) {
  if (v.length < 2) return <svg className={CURVA} viewBox="0 0 220 56" aria-hidden="true" />;
  const W = 220, H = 56, n = v.length;
  const min = Math.min(...v), rango = Math.max(1, Math.max(...v) - min);
  const pts = v.map((x, i) => [i * (W / (n - 1)), H - 6 - ((x - min) / rango) * (H - 16)] as const);
  let d = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[i + 2] ?? p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const [lx, ly] = pts[n - 1]!;
  return (
    <svg className={CURVA} viewBox="0 0 220 56" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="ecoPacSpG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ck-acc)" stopOpacity=".32" /><stop offset="1" stopColor="var(--ck-acc)" stopOpacity="0" /></linearGradient></defs>
      <path data-parte="area" d={`${d} L${W} ${H} L0 ${H} Z`} fill="url(#ecoPacSpG)" />
      <path data-parte="linea" pathLength={1} d={d} />
      <circle data-parte="latido" cx={lx} cy={ly} r="3" />
      <circle data-parte="punto" cx={lx} cy={ly} r="3.4" />
    </svg>
  );
}

export function Pulso({ s, irChip }: Props) {
  if (!s) return <div className="contents" aria-busy="true">{[0, 1, 2].map((i) => <article key={i} className={cn(TARJETA_RESUMEN, 'pac-cargando min-h-58 animable:animate-pac-brilla')} />)}</div>;
  const a = s.atencion;
  const care: [string, string, string, string, string][] = [];
  if (a.alergiasCriticas) care.push(['danger', 'siren', `${nf(a.alergiasCriticas)} con alergia grave`, 'Revisar antes de indicar tratamientos', '']);
  if (a.saldoN) care.push(['danger', 'wallet', `${nf(a.saldoN)} con saldo pendiente`, `${money(a.saldoMonto)} por cobrar`, 'saldo']);
  if (a.estudiosN) care.push(['warn', 'microscope', `${nf(a.estudiosN)} con estudio por informar`, 'Solicitados o en proceso', 'estudio']);
  if (a.certPorVencer) care.push(['warn', 'scroll-text', `${nf(a.certPorVencer)} certificado${a.certPorVencer === 1 ? '' : 's'} por vencer`, 'En los próximos 15 días', '']);
  if (s.sinHc) care.push(['info', 'clipboard-x', `${nf(s.sinHc)} sin historia clínica`, 'Aún no tienen expediente clínico', 'sin_hc']);
  const dentro = (i: string, txt: string, sub: string, flecha: boolean) => <>
    <span className="pac-tono inline-grid size-8 flex-none place-items-center rounded-full bg-tono-medio text-tono"><Icono n={i} /></span>
    <span className="flex min-w-0 flex-1 flex-col leading-tight"><b className="text-sm font-bold">{txt}</b><small className="text-xs text-muted-foreground">{sub}</small></span>
    {flecha && <Icono n="arrow-right" className="text-muted-foreground" />}
  </>;
  return (
    <div className="contents">
      <article className={cn(TARJETA_RESUMEN, 'order-5 animable:animate-pac-sube')}>
        <span className={ROTULO}>Pacientes activos</span>
        <b className="pac-cifra leading-none font-extrabold tracking-tighter tabular-nums"><Contador valor={s.activos} /></b>
        <div className="flex min-h-6 flex-wrap items-center gap-1.5">
          <Insignia tono={s.nuevosMes > 0 ? 'ok' : 'neutro'} icono={s.nuevosMes > 0 ? 'trending-up' : 'minus'}>+{nf(s.nuevosMes)} este mes</Insignia>
          {s.nuevosHoy > 0 && <Insignia tono="info" icono="sparkles">{nf(s.nuevosHoy)} hoy</Insignia>}
          <small className="text-xs text-muted-foreground">mes pasado: {nf(s.nuevosMesAnt)}</small>
        </div>
        <Curva v={s.serie.acumulado} />
        <span className="flex min-h-4 flex-wrap items-center gap-1 text-xs text-muted-foreground">
          {s.ultimo ? <><Icono n="user-round-plus" /> Último ingreso: <Link to={`/pacientes/${s.ultimo.id}`} className={cn('font-bold text-primary dark:text-primary-claro no-underline hover:underline', FOCO)}>{s.ultimo.nombre}</Link> · {hace(s.ultimo.alta)}</> : 'Aún no hay pacientes'}
        </span>
      </article>

      <article className={cn(TARJETA_RESUMEN, 'order-2 animable:animate-pac-sube')}>
        <span className={ROTULO}>Salud de los expedientes</span>
        <div className="mt-2 flex flex-1 items-center gap-4 max-sm:flex-col max-sm:items-stretch">
          <div className="pac-anillo relative grid size-32 flex-none place-content-center self-center rounded-full text-center drop-shadow-lg" style={{ ['--p' as string]: s.compProm }} role="img" aria-label={`Completitud promedio ${s.compProm} %`}>
            <b className="relative text-3xl leading-none font-extrabold tracking-tight text-foreground">{s.compProm} %</b>
            <small className="relative mt-0.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase">completo</small>
          </div>
          <ul className="m-0 flex min-w-0 flex-1 list-none flex-col gap-3 p-0">
            <li>
              <span className={MINI_K}>Con historia clínica</span><span className={MINI_V}>{nf(s.conHc)} de {nf(s.activos)} · {s.pctHc} %</span>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted-foreground/15"><i className="pac-barra-hc block h-full rounded-full transition-all duration-1000" style={{ width: `${s.pctHc}%` }} /></span>
            </li>
            <li>
              <button type="button" className={cn('relative block min-h-12 w-full cursor-pointer rounded-2xl border border-dashed border-border bg-transparent py-2 pr-8 pl-3 text-left transition-all hover:border-aviso hover:bg-aviso/5 active:scale-98', FOCO)} onClick={() => irChip('incompletos')}>
                <span className={MINI_K}>Expedientes incompletos</span><span className={MINI_V}>{nf(s.incompletos)}</span><Icono n="arrow-right" className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground" />
              </button>
            </li>
          </ul>
        </div>
      </article>

      <article className={cn(TARJETA_RESUMEN, 'order-3 animable:animate-pac-sube')}>
        <span className={ROTULO}>Requieren atención</span>
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
          {care.length ? care.map(([t, i, txt, sub, chip]) => (
            <li key={txt} className="pac-tono" data-tono={t}>
              {chip ? <button type="button" className={cn(ITEM, 'min-h-12 cursor-pointer transition-all hover:borde-tono hover:bg-tono-medio active:scale-98 animable:hover:translate-x-1', FOCO)} onClick={() => irChip(chip)}>{dentro(i, txt, sub, true)}</button>
                : <div className={ITEM}>{dentro(i, txt, sub, false)}</div>}
            </li>
          )) : (
            <li className="pac-tono" data-tono="ok"><div className={ITEM}>{dentro('circle-check', 'Todo al día', 'No hay pendientes que requieran atención.', false)}</div></li>
          )}
        </ul>
      </article>
    </div>
  );
}
