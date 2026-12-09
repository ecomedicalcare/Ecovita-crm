import { useId } from 'react';

/**
 * Mini gráfica de una cifra (Carlos, 9-dic-2026): la tendencia en una línea suave con su área, para las pastillas y las
 * cifras grandes del «Resumen». Solo se dibuja si hay al menos dos puntos; es decorativa (la cifra ya se lee al lado).
 */
export function MiniSerie({ v, className }: { v: number[]; className?: string }) {
  const id = useId();
  if (v.length < 2) return null;
  const W = 56, H = 22, min = Math.min(...v), rango = Math.max(1, Math.max(...v) - min);
  const pts = v.map((x, i) => [(i * W) / (v.length - 1), H - 2 - ((x - min) / rango) * (H - 5)] as const);
  const linea = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [ux, uy] = pts[pts.length - 1]!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className={className ?? 'h-5.5 w-14 flex-none overflow-visible text-marca'}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      <path d={`${linea} L${W} ${H} L0 ${H} Z`} fill={`url(#${id})`} />
      <path d={linea} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={ux} cy={uy} r="1.8" fill="currentColor" />
    </svg>
  );
}
