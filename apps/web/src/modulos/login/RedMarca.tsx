import { cn } from '@/lib/utils';

/**
 * Red neuronal de Ecognia en la esquina superior derecha del panel de marca del login (Carlos, 1-ene-2027: «tal cual»
 * la imagen para compartir enlaces). Es un dibujo fijo: los nodos salen de una semilla, así se ve igual en cada visita,
 * no se mueve (nada que pausar con movimiento reducido) y se desvanece hacia el nombre para no tapar el texto.
 */
const W = 400;
const H = 240;

function armar() {
  let s = 11;
  const azar = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const nodos = Array.from({ length: 30 }, () => [W * (0.16 + azar() * 0.82), H * (0.04 + azar() * 0.92)] as const);
  const hilos: { x1: number; y1: number; x2: number; y2: number; o: number }[] = [];
  nodos.forEach((a, i) =>
    nodos.slice(i + 1).forEach((b) => {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      // Más opacos los hilos cortos y los de la derecha; hacia el nombre (izquierda) se apagan
      const o = (0.62 - d / 190) * Math.min(1, (a[0] + b[0]) / W);
      if (d < 118 && o > 0.04) hilos.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], o: Math.round(o * 100) / 100 });
    }),
  );
  return { nodos: nodos.map(([x, y]) => ({ x, y, o: Math.round(Math.min(0.9, 0.2 + x / W) * 100) / 100 })), hilos };
}
const RED = armar();

export function RedMarca({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMin slice" aria-hidden="true" focusable="false" className={cn('pointer-events-none', className)}>
      <defs>
        <linearGradient id="redMarcaHilo" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--color-red-1)" />
          <stop offset="1" stopColor="var(--color-red-2)" />
        </linearGradient>
      </defs>
      <g stroke="url(#redMarcaHilo)" strokeWidth="1" vectorEffect="non-scaling-stroke">
        {RED.hilos.map((h, i) => (
          <line key={i} x1={h.x1} y1={h.y1} x2={h.x2} y2={h.y2} strokeOpacity={h.o} />
        ))}
      </g>
      <g fill="var(--color-red-nodo)">
        {RED.nodos.map((n, i) => (
          <circle key={i} cx={n.x} cy={n.y} r="2.2" opacity={n.o} />
        ))}
      </g>
    </svg>
  );
}
