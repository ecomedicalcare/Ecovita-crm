import { useId } from 'react';

/**
 * Mini gráfica de una cifra (Carlos, 9-dic-2026): la tendencia en una línea suave con su área, para las pastillas y las
 * cifras grandes del «Resumen». Solo se dibuja si hay al menos dos puntos; es decorativa (la cifra ya se lee al lado).
 */
export function MiniSerie({ v, className, punto = true }: { v: number[]; className?: string; /** Sin el punto final: la gráfica ancha se estira y lo volvería óvalo. */ punto?: boolean }) {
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
      {punto && <circle cx={ux} cy={uy} r="1.8" fill="currentColor" />}
    </svg>
  );
}

/** Mini barras de una cifra (conteos por día): la última, la de hoy, va llena y las demás más suaves. */
export function MiniBarras({ v, className }: { v: number[]; className?: string }) {
  if (v.length < 2) return null;
  const max = Math.max(1, ...v), W = 4, G = 2, H = 26;
  return (
    <svg viewBox={`0 0 ${v.length * (W + G) - G} ${H}`} aria-hidden="true" className={className ?? 'h-6.5 w-20 flex-none text-marca'}>
      {v.map((x, i) => {
        const h = Math.max(2, (x / max) * H);
        return <rect key={i} x={i * (W + G)} y={H - h} width={W} height={h} rx="1.5" fill="currentColor" opacity={i === v.length - 1 ? 1 : 0.32} />;
      })}
    </svg>
  );
}

/** Medidor de una cifra (parte de un total): una barra fina con el porcentaje. */
export function MiniMedidor({ valor, total, className }: { valor: number; total: number; className?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((valor / total) * 100)) : 0;
  return (
    <span className={className ?? 'flex w-full items-center gap-2 text-2xs text-muted-foreground'} aria-hidden="true">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-marca" style={{ width: `${pct}%` }} /></span>
      <b className="font-semibold text-foreground tabular-nums">{pct}%</b>
    </span>
  );
}
