import { cn } from '@/lib/utils';
import type { Mapa } from './useMapa';

/**
 * map-2a · etapas del lado actual con su avance (maqueta map-0, M2/M3). Fila deslizable en pantallas angostas; cada una
 * es un botón de 48 px. El lado se cambia con el selector de la tarjeta.
 */
export function Etapas({ mp }: { mp: Mapa }) {
  const lado = mp.paso.lado, del = mp.pasos.map((p, i) => ({ p, i })).filter(({ p }) => p.lado === lado);
  return (
    <nav aria-label="Etapas del recorrido" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {del.map(({ p, i }, n) => {
        const a = mp.avance(p), on = i === mp.iPaso, hecho = a.total > 0 && a.hechos === a.total;
        const sub = p.etapa === 'conclusion' ? (mp.datos.conclusion[lado] ? 'Escrita' : 'Por lado') : p.opcional ? 'Opcional' : a.total ? `${a.hechos} de ${a.total}` : '';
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
