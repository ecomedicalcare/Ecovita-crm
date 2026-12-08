import { cn } from '@/lib/utils';
import type { EstadoHilo } from './piezas';

/**
 * Hilo neuronal de las pantallas de acceso (id-4, Carlos 8-dic-2026): reemplaza al electrocardiograma, que hablaba de
 * salud en general y no de Ecognia (docs/marca-ecognia.md §7b). Nodos unidos por un hilo, ramas cortas y una luz que lo
 * recorre. Su estado viene de useEcg: «rapido» al escribir, «error» si falla (rojo y tiembla) y «ok» al entrar (verde).
 */
const NODOS: [number, number][] = [[0, 34], [60, 30], [120, 38], [185, 26], [250, 36], [315, 22], [380, 34], [445, 28], [510, 38], [575, 30], [640, 34]];
const RAMAS: [number, number, number, number][] = [[120, 38, 132, 52], [250, 36, 238, 12], [315, 22, 330, 8], [445, 28, 458, 48], [510, 38, 498, 14]];
const TRAZO = `M${NODOS.map((p) => p.join(' ')).join(' L')}`;
const PUNTAS = [...NODOS, ...RAMAS.map(([, , x, y]) => [x, y] as [number, number])];

function Hilo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 60" preserveAspectRatio="none" aria-hidden="true" className={cn('absolute inset-0 size-full overflow-visible', className)}>
      <g fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round">
        <path d={TRAZO} vectorEffect="non-scaling-stroke" />
        {RAMAS.map(([x1, y1, x2, y2]) => <line key={`${x2}-${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} vectorEffect="non-scaling-stroke" />)}
        {PUNTAS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill="currentColor" stroke="none" />)}
      </g>
    </svg>
  );
}

/** El contenedor tiembla con cada error (la clave cambia y la animación vuelve a empezar). */
const clave = (h?: EstadoHilo) => (h?.e === 'error' ? h.n : 'h');
const CAJA = (h?: EstadoHilo) => cn('relative', h?.e === 'error' && 'animable:animate-tiembla');

/** Panel de marca del login: el hilo tenue y encima la luz que lo recorre. */
export function HiloPanel({ hilo }: { hilo?: EstadoHilo }) {
  const e = hilo?.e;
  return (
    <div key={clave(hilo)} id="auEcg" aria-hidden="true" className={cn(CAJA(hilo), '-mx-5 h-9 text-menta lg:-mx-8 lg:h-13')}>
      <Hilo className="opacity-20" />
      <div
        className={cn(
          'absolute inset-0 transition-colors',
          e === 'error' && 'text-hilo-error',
          e === 'ok' && 'text-hilo-ok',
          e === 'rapido' ? 'animable:animate-hilo-rapido' : e === 'ok' ? 'animable:animate-hilo-ok' : 'animable:animate-hilo',
        )}
      >
        <Hilo />
      </div>
    </div>
  );
}

/** Tarjetas de acceso (recuperar, 2FA…): el hilo de base y el mismo hilo que respira encima. */
export function HiloTarjeta({ hilo }: { hilo?: EstadoHilo }) {
  const e = hilo?.e;
  return (
    <div key={clave(hilo)} id="auEcg" aria-hidden="true" className={cn(CAJA(hilo), '-mx-5 -mt-1.5 h-8 text-primary sm:-mx-7 dark:text-primary-claro')}>
      <Hilo className="opacity-20" />
      <Hilo
        className={cn(
          'opacity-70 transition-colors',
          e === 'error' && 'text-destructive',
          e === 'ok' && 'text-ok',
          e === 'rapido' ? 'animable:animate-respira-rapido' : 'animable:animate-respira',
        )}
      />
    </div>
  );
}
