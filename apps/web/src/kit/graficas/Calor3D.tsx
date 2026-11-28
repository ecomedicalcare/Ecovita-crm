import type { CSSProperties, ReactNode } from 'react';
import type { PropsCalor } from './MapaCalor';

/**
 * Vista 3D del MapaCalor (se carga solo al elegir 3D): cuadrícula isométrica donde cada celda es una columna con tapa,
 * lado izquierdo y lado derecho. Se dibuja de atrás hacia adelante para que las columnas no se tapen mal. `giro` mira
 * la cuadrícula desde la otra esquina.
 */
const P = (pts: number[][]) => `M${pts.map((p) => p.join(' ')).join(' L')} Z`;

export default function Calor3D({ filas, columnas, valores, giro = false, max, act, onAct, burbuja, pasoColumnas = 3, ancho }: PropsCalor & {
  max: number; act: [number, number] | null; onAct: (a: [number, number]) => void; burbuja: (x: number, y: number) => ReactNode; ancho: number;
}) {
  // A escala 1:1 con el ancho de la caja (hasta 640 px): el tamaño de cada celda se ajusta, los textos no.
  const nf = filas.length, nc = columnas.length, s = giro ? -1 : 1, M = 44;
  const W = Math.min(640, Math.max(260, ancho || 520));
  const CW = Math.max(8, Math.min(24, (W - 2 * M) / (nf + nc))), CH = CW * 0.56, ZMAX = CW * 3.4;
  const ox = M + (giro ? nc : nf) * CW, oy = 20 + ZMAX;
  const pos = (f: number, c: number) => ({ cx: ox + s * (c - f) * CW, cy: oy + (c + f) * CH });
  const H = oy + (nf + nc + 1) * CH + 22;
  const celdas = valores.flatMap((fila, f) => fila.map((v, c) => ({ f, c, v }))).sort((a, b) => a.f + a.c - (b.f + b.c));
  const a = act ? pos(act[0], act[1]) : null;
  const za = act ? ((valores[act[0]]?.[act[1]] ?? 0) / max) * ZMAX : 0;
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} className="ck-graf__svg" aria-hidden="true">
        {celdas.map(({ f, c, v }) => {
          const { cx, cy } = pos(f, c), z = (v / max) * ZMAX, on = act?.[0] === f && act?.[1] === c;
          return (
            <g key={`${f}-${c}`} className={`ck-iso ${on ? 'is-on' : ''} ${v ? '' : 'is-cero'}`} style={{ ['--i' as string]: (v / max).toFixed(2) } as CSSProperties}
              onPointerEnter={() => onAct([f, c])} onClick={() => onAct([f, c])}>
              <path className="ck-iso__izq" d={P([[cx - CW, cy - z], [cx, cy - z + CH], [cx, cy + CH], [cx - CW, cy]])} />
              <path className="ck-iso__der" d={P([[cx, cy - z + CH], [cx + CW, cy - z], [cx + CW, cy], [cx, cy + CH]])} />
              <path className="ck-iso__tapa" d={P([[cx, cy - z - CH], [cx + CW, cy - z], [cx, cy - z + CH], [cx - CW, cy - z]])} />
            </g>
          );
        })}
        {filas.map((n, f) => {
          if (CH < 9 && f % 2) return null; // en pantallas angostas, una fila sí y una no (no se pisan)
          const p = pos(f, -1.7); return <text key={n} className="ck-graf__eje is-halo" x={p.cx} y={p.cy + 4} textAnchor="middle">{n}</text>; })}
        {columnas.map((n, c) => {
          if (c % pasoColumnas) return null;
          const p = pos(nf + 0.7, c);
          return <text key={n} className="ck-graf__eje is-halo" x={p.cx} y={p.cy + 4} textAnchor="middle">{n}</text>;
        })}
      </svg>
      {a && burbuja((a.cx / W) * 100, ((a.cy - za - CH) / H) * 100)}
    </>
  );
}
