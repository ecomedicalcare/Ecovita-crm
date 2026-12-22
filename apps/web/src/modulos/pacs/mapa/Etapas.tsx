import { regionMapa } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import type { Mapa } from './useMapa';

/**
 * map-2a · etapas del lado actual con su avance (maqueta map-0, M2/M3). Fila deslizable en pantallas angostas; cada una
 * es un botón de 48 px. El lado se cambia con el selector de la tarjeta. En el abdomen (sin recorrido por lado, map-5) se
 * ve una etapa por botón, con el avance de todos sus lados, y el botón lleva a su primer paso.
 */
export function Etapas({ mp }: { mp: Mapa }) {
  const lado = mp.paso.lado, porLado = !!regionMapa(mp.datos.region)?.porLado, todos = mp.pasos.map((p, i) => ({ p, i }));
  const del = porLado ? todos.filter(({ p }) => p.lado === lado) : todos.filter(({ p }, n) => todos.findIndex((x) => x.p.etapa === p.etapa) === n);
  const avance = (etapa: string, p: (typeof todos)[number]['p']) => porLado ? mp.avance(p)
    : mp.pasos.filter((x) => x.etapa === etapa).reduce((s, x) => { const a = mp.avance(x); return { hechos: s.hechos + a.hechos, total: s.total + a.total }; }, { hechos: 0, total: 0 });
  return (
    <nav aria-label="Etapas del recorrido" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {del.map(({ p, i }, n) => {
        const a = avance(p.etapa, p), on = porLado ? i === mp.iPaso : p.etapa === mp.paso.etapa, hecho = a.total > 0 && a.hechos === a.total;
        const sub = p.etapa === 'conclusion' ? (mp.datos.conclusion[lado] ? 'Escrita' : porLado ? 'Por lado' : 'Del estudio') : p.opcional ? 'Opcional' : a.total ? `${a.hechos} de ${a.total}` : '';
        const pct = a.total ? Math.round((a.hechos / a.total) * 100) : 0;
        return (
          <button key={`${p.etapa}-${p.lado}`} type="button" aria-current={on ? 'step' : undefined} onClick={() => mp.irPaso(i)}
            className={cn('grid min-h-12 min-w-36 flex-none cursor-pointer content-start gap-1 rounded-lg border bg-card px-4 py-2 text-left text-inherit outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              on ? 'border-primary bg-muted' : 'border-border hover:bg-muted')}>
            <b className="text-sm font-semibold">{n + 1} {p.t}</b>
            <small className={cn('text-xs', hecho ? 'text-ok-texto' : 'text-muted-foreground')}>{sub}</small>
            {a.total > 0 && <progress className="h-1 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary" max={100} value={pct} aria-label={`Avance ${pct} %`} />}
          </button>
        );
      })}
    </nav>
  );
}
