import type { AnteriorRs, PuntoTendRs } from '@ecovita/shared';
import { Icono, Tarjeta, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { APOYO } from './clases';

/**
 * Tendencia del índice de salud por trimestre (M7, reporte-salud-3): los 8 trimestres que terminan en el filtro «hasta»
 * (o hoy), con el mismo filtro de empresa, sexo y edad. Una barra por trimestre (alto = índice, color = su nivel); sin
 * evaluados, o con menos del mínimo en el modo empresa, la barra queda vacía. Se lee también como lista (lectores).
 */
export function TendenciaRs({ puntos }: { puntos: PuntoTendRs[] }) {
  const con = puntos.filter((p) => p.indice != null);
  if (con.length < 2) return <p className={APOYO}><Icono n="info" /> Hace falta al menos dos trimestres con evaluaciones para ver la tendencia{con.length ? ` (por ahora solo ${con[0]!.etiqueta}: ${nf(con[0]!.indice!)})` : ''}.</p>;
  const [a, b] = [con[con.length - 2]!, con[con.length - 1]!], dif = Math.round((b.indice! - a.indice!) * 10) / 10;
  return (
    <Tarjeta clase="gap-4">
      <p className="m-0 flex flex-wrap items-center gap-2 text-sm"><Delta v={dif} /> {dif === 0 ? 'Igual' : dif > 0 ? 'Mejoró' : 'Bajó'} de {a.etiqueta} a {b.etiqueta}
        <span className="text-muted-foreground">({nf(a.indice!)} → <b className="text-foreground">{nf(b.indice!)}</b>)</span></p>
      <ol className="m-0 grid h-48 list-none grid-cols-8 items-end gap-2 p-0 max-sm:h-auto max-sm:grid-cols-4 max-sm:gap-y-4" aria-label="Índice de salud por trimestre">
        {puntos.map((p) => (
          <li key={p.t} className="flex h-full min-w-0 flex-col items-center text-center max-sm:h-32"
            title={p.indice == null ? `${p.etiqueta}: sin datos` : `${p.etiqueta}: índice ${p.indice} · ${p.total} evaluado(s) · ${p.referidos}% referidos`}>
            <b className="text-xs tabular-nums">{p.indice == null ? '—' : nf(p.indice)}</b>
            <span className="flex w-full flex-1 items-end justify-center" aria-hidden="true">
              <i className={cn('block w-full max-w-10 origin-bottom rounded-t-lg rounded-b-sm animable:animate-crecer', p.indice == null && 'h-1 bg-muted')}
                style={p.indice == null ? undefined : { height: `${Math.max(2, p.indice)}%`, background: p.color ?? undefined }} />
            </span>
            <span className="mt-1 text-2xs font-bold wrap-break-word text-muted-foreground">{p.etiqueta}</span>
            <small className="min-h-4 text-2xs text-muted-foreground">{p.total ? `${nf(p.total)} ev.` : ''}</small>
          </li>))}
      </ol>
    </Tarjeta>
  );
}

const TONO_DELTA = { mejor: 'text-ok-texto', peor: 'text-destructive-texto', igual: 'text-muted-foreground' } as const;
/** ▲/▼ con su valor; `bueno` dice si subir es bueno (el índice, sanos) o malo (referidos, sin tratamiento). */
export function Delta({ v, bueno = true, sufijo = '' }: { v: number; bueno?: boolean; sufijo?: string }) {
  const tono = v === 0 ? 'igual' : (v > 0) === bueno ? 'mejor' : 'peor';
  return <span className={cn('inline-flex items-center gap-1 text-xs font-extrabold whitespace-nowrap tabular-nums [&>svg]:size-3.5', TONO_DELTA[tono])}>
    <Icono n={v === 0 ? 'equal' : v > 0 ? 'trending-up' : 'trending-down'} />{v > 0 ? '+' : ''}{nf(v)}{sufijo}</span>;
}

/** Texto del período anterior para el pulso. */
export const txtAnterior = (a: AnteriorRs) => `vs. ${a.desde.split('-').reverse().join('/')} – ${a.hasta.split('-').reverse().join('/')}`;
