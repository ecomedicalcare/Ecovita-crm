import type { CSSProperties } from 'react';
import { CLASIF_RS, ESCALA_INDICE, ORDEN_CLASIF, type AnteriorRs, type DatosRs } from '@ecovita/shared';
import { Anillo, CeldaResumen, Icono, Resumen, nf } from '@/kit';
import { cn } from '@/lib/utils';
import type { EmpresaRs } from './api';
import { ATAJO } from './clases';
import { contador } from './cuenta';
import { Delta, txtAnterior } from './Tendencia';

/**
 * «Estado de salud del personal»: índice de salud empresarial con su escala, personal evaluado con la distribución por
 * clasificación, y seguimiento (cobertura de la plantilla, urgentes, en seguimiento y con estudios pendientes). Los
 * atajos bajan a la sección o filtran el listado. Con un período elegido, cada dato se compara con el período anterior
 * de la misma duración (M7). Parte B M1: el medidor es un SVG y el resto piezas del kit (sin reporte-salud.css).
 */
const k = (c: string) => ({ '--k': c }) as CSSProperties;

/** Medidor circular del índice (0–100) con el color de su nivel. */
function Medidor({ valor, color, nivel }: { valor: number | null; color: string; nivel: string }) {
  const r = 52, largo = 2 * Math.PI * r, v = Math.max(0, Math.min(100, valor ?? 0));
  return (
    <div className="relative grid aspect-square w-44 max-w-full place-items-center" role="img"
      aria-label={valor != null ? `Índice de salud ${valor} de 100: ${nivel}` : 'Índice sin datos'}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className="stroke-muted" />
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" strokeLinecap="round" stroke={color}
          strokeDasharray={`${(v / 100) * largo} ${largo}`} className="transition-all duration-700 motion-reduce:transition-none" />
      </svg>
      <span className="relative grid place-items-center gap-1 text-center">
        <b className="text-4xl leading-none font-extrabold tabular-nums">{valor ?? '—'}</b>
        <span className="text-xs font-bold text-muted-foreground">{nivel}</span>
      </span>
    </div>
  );
}

export function PulsoRs({ d, empresa, anterior, irPrioritarios, irPendientes }: { d: DatosRs; empresa: EmpresaRs | null; anterior?: AnteriorRs | null; irPrioritarios: () => void; irPendientes: () => void }) {
  const pct = (n: number) => (d.total ? Math.round((n * 100) / d.total) : 0);
  const c = contador(d), ind = d.indice, seguimiento = d.prioritarios.length - d.urgentes;
  const p1 = (n: number) => (d.total ? Math.round((n * 1000) / d.total) / 10 : 0), dp = (a: number, b: number) => Math.round((a - b) * 10) / 10;
  const cob = d.cobertura;
  return (
    <Resumen>
      <CeldaResumen titulo="Índice de salud empresarial">
        <div className="flex flex-col items-center gap-4">
          <Medidor valor={ind?.valor ?? null} color={ind?.color ?? 'var(--ck-muted)'} nivel={ind?.nivel ?? 'Sin datos'} />
          <ol className="m-0 flex list-none flex-wrap justify-center gap-1 p-0" aria-label="Escala del índice"
            title="Combina la proporción de personal sano, tratado, referido y enfermo sin tratamiento en un indicador de 0 a 100 (los pesos se ajustan en «Umbrales»).">
            {[...ESCALA_INDICE].reverse().map(([, n, r, col]) => (
              <li key={n} style={k(col)} aria-current={ind?.nivel === n || undefined}
                className={cn('grid rounded-md border border-border px-2 py-1 text-center text-2xs text-muted-foreground', ind?.nivel === n && 'border-k bg-k/10 text-foreground')}>
                <b className="text-xs">{n}</b><small>{r}</small></li>))}
          </ol>
          {anterior && ind && anterior.indice != null && <p className="m-0 flex flex-wrap items-center justify-center gap-1 text-center text-xs text-muted-foreground">
            <Delta v={dp(ind.valor, anterior.indice)} /> {txtAnterior(anterior)} (índice {nf(anterior.indice)}, {nf(anterior.total)} evaluados)</p>}
        </div>
      </CeldaResumen>
      <CeldaResumen titulo="Personal evaluado">
        <span className="text-4xl leading-none font-extrabold tabular-nums">{nf(d.total)}</span>
        <div className="my-4 flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Distribución por clasificación">
          {ORDEN_CLASIF.map((x) => <i key={x} className="block h-full" style={{ width: `${pct(d.kpi[x])}%`, background: CLASIF_RS[x].color }} title={`${CLASIF_RS[x].plural}: ${c.txt(d.kpi[x])}`} />)}
        </div>
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 xxs:grid-cols-1">
          {ORDEN_CLASIF.map((x) => <li key={x} style={k(CLASIF_RS[x].color)} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-k/8 px-2 py-2 [&>svg]:size-4 [&>svg]:text-k">
            <Icono n={CLASIF_RS[x].ico} /><b className="text-lg tabular-nums">{c.txt(d.kpi[x])}</b>
            <small className="ml-auto font-bold tabular-nums">{c.oculto(d.kpi[x]) ? '' : `${pct(d.kpi[x])}%`}</small>
            <span className="basis-full text-xs wrap-break-word text-muted-foreground">{CLASIF_RS[x].plural}</span>
            {anterior && !c.oculto(d.kpi[x]) && <span className="basis-full"><Delta v={dp(p1(d.kpi[x]), anterior.pct[x])} bueno={x === 'sano' || x === 'tratado'} sufijo=" pp" /></span>}</li>)}
        </ul>
      </CeldaResumen>
      <CeldaResumen titulo="Seguimiento">
        <div className="flex flex-col gap-2">
          {cob != null && <Anillo pct={Math.min(100, Math.round(cob))} tono={cob > 100 ? 'aviso' : 'ok'} centro={`${Math.round(cob)}%`} titulo="Cobertura"
            detalle={`${empresa?.plantilla ? `${nf(d.total)} de ${nf(empresa.plantilla)} empleados evaluados` : 'de la plantilla de la empresa'}${cob > 100 ? ' · revisa la plantilla de la empresa' : ''}`} />}
          <button type="button" className={cn(ATAJO, d.urgentes > 0 && 'border-destructive/40 bg-destructive/10')} onClick={irPrioritarios}>
            <Icono n="siren" className="text-destructive-texto" /><b>{c.txt(d.urgentes)}</b><span>urgente{d.urgentes === 1 ? '' : 's'}</span></button>
          <button type="button" className={ATAJO} onClick={irPrioritarios}><Icono n="search-check" className="text-aviso-texto" /><b>{c.txt(seguimiento)}</b><span>en seguimiento</span></button>
          <button type="button" className={ATAJO} onClick={irPendientes}><Icono n="flask-conical" className="text-info-texto" /><b>{c.txt(d.kpi.pendientes)}</b><span>con estudios pendientes</span></button>
        </div>
      </CeldaResumen>
    </Resumen>
  );
}
