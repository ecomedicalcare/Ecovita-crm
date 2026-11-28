import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { BurbujaEstado, type DatosBurbuja } from './BurbujaEstado';
import type { Vista } from './useVista3D';

/**
 * Mapa de calor 2D / 3D (filas × columnas, p. ej. día × hora) con la burbuja de estado (regla de Carlos, §1i).
 * 2D: cuadrícula (más acento = más valor). 3D (Calor3D, cargado solo al elegirlo): la misma cuadrícula en isométrico,
 * donde la ALTURA de cada columna también dice el valor, así no depende solo del color (daltonismo).
 * La burbuja arranca en la celda mayor; flechas recorren, Esc cierra; pasar o tocar también. Más de 400 celdas: agrúpalas
 * antes (por semana o por hora).
 */
export interface PropsCalor {
  filas: string[];
  columnas: string[];
  /** valores[fila][columna] */
  valores: number[][];
  vista: Vista;
  giro?: boolean;
  etiqueta: string;
  formato?: (v: number) => string;
  /** Etiquetas cortas para el eje (« 7a », « 9a »); la burbuja usa `columnas`. */
  ejeColumnas?: string[];
  /** Cada cuántas columnas se escribe la etiqueta (por defecto, una sí y una no). */
  pasoColumnas?: number;
  etiquetaPico?: string;
  detalle?: (f: number, c: number) => Partial<DatosBurbuja>;
  /** En 2D, la cifra dentro de cada celda (como el mapa de Reportes del PHP). */
  cifras?: boolean;
}

const Calor3D = lazy(() => import('./Calor3D'));
const val = (m: number[][], f: number, c: number) => m[f]?.[c] ?? 0;

export function MapaCalor(p: PropsCalor) {
  const { filas, columnas, valores, vista, etiqueta, formato = (v) => String(v), pasoColumnas = 2, etiquetaPico = 'Pico' } = p;
  const todos = valores.flat(), max = Math.max(1, ...todos);
  const pf = Math.max(0, valores.findIndex((f) => f.includes(max))), pc = Math.max(0, valores[pf]?.indexOf(max) ?? 0);
  const hay = todos.some((v) => v > 0);
  const [act, setAct] = useState<[number, number] | null>(hay ? [pf, pc] : null);
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e?.contentRect.width ?? 0)));
    if (caja.current) ro.observe(caja.current);
    return () => ro.disconnect();
  }, [vista]);
  useEffect(() => setAct(hay ? [pf, pc] : null), [pf, pc, hay]);
  const con = todos.filter(Boolean), prom = con.reduce((s, x) => s + x, 0) / Math.max(1, con.length);

  const tecla = (e: KeyboardEvent) => {
    const m: Partial<Record<string, [number, number]>> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
    const paso = m[e.key];
    if (paso) {
      e.preventDefault();
      setAct((a) => {
        const [f, c] = a ?? [pf, pc];
        return [Math.min(filas.length - 1, Math.max(0, f + paso[0])), Math.min(columnas.length - 1, Math.max(0, c + paso[1]))];
      });
    } else if (e.key === 'Escape' && act !== null) { e.preventDefault(); setAct(null); }
    else if (e.key === 'Enter') setAct((a) => a ?? [pf, pc]);
  };

  const burbuja = (x: number, y: number) => {
    if (!act) return null;
    const [f, c] = act, v = val(valores, f, c);
    return (
      <BurbujaEstado x={x} y={y} onCerrar={() => setAct(null)} d={{
        etiqueta: `${filas[f]} · ${columnas[c]}`,
        valor: formato(v),
        comparacion: `${(v / (prom || 1)).toLocaleString('es-DO', { maximumFractionDigits: 1 })}× el promedio`,
        pico: hay && f === pf && c === pc && etiquetaPico,
        ...p.detalle?.(f, c),
      }} />
    );
  };
  const comun = { tabIndex: 0, onKeyDown: tecla, 'aria-label': `${etiqueta}. Flechas para recorrer, Esc para cerrar.` };

  if (vista === '3d') {
    return (
      <div ref={caja} className="ck-calor3d" role="group" {...comun}>
        <Suspense fallback={<div className="ck-calor3d__carga" />}>
          <Calor3D {...p} max={max} act={act} onAct={setAct} burbuja={burbuja} ancho={ancho} />
        </Suspense>
        <Leyenda />
        <TablaCalor {...p} formato={formato} />
      </div>
    );
  }
  return (
    <div className="ck-calor" role="group" {...comun}>
      <div className="ck-calor__fila is-cab" style={{ ['--cols' as string]: columnas.length } as CSSProperties} aria-hidden="true">
        <span />
        {columnas.map((c, j) => <span key={c}>{j % pasoColumnas === 0 ? (p.ejeColumnas?.[j] ?? c) : ''}</span>)}
      </div>
      {valores.map((fila, f) => (
        <div key={filas[f]} className="ck-calor__fila" style={{ ['--cols' as string]: columnas.length } as CSSProperties}>
          <span aria-hidden="true">{filas[f]}</span>
          {fila.map((v, c) => (
            <span key={c} aria-hidden="true" className={`ck-celda ${v ? '' : 'is-cero'} ${act?.[0] === f && act?.[1] === c ? 'is-on' : ''} ${v / max > 0.55 ? 'is-fuerte' : ''}`}
              style={{ ['--i' as string]: (v / max).toFixed(2) } as CSSProperties}
              onPointerEnter={() => setAct([f, c])} onClick={() => setAct([f, c])}>{p.cifras && v ? v : null}</span>
          ))}
        </div>
      ))}
      {act && burbuja(((act[1] + 1.5) / (columnas.length + 1)) * 100, ((act[0] + 1) / (filas.length + 1)) * 100)}
      <Leyenda />
      <TablaCalor {...p} formato={formato} />
    </div>
  );
}

function TablaCalor({ filas, columnas, valores, etiqueta, formato }: PropsCalor & { formato: (v: number) => string }) {
  return (
    <div className="ck-sr"><table>
      <caption>{etiqueta}</caption>
      <thead><tr><th />{columnas.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{filas.map((f, i) => <tr key={f}><th>{f}</th>{columnas.map((c, j) => <td key={c}>{formato(val(valores, i, j))}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

export function Leyenda() {
  return (
    <div className="ck-calor__ley" aria-hidden="true">
      <span>Menos</span>{[0, 0.25, 0.5, 0.75, 1].map((x) => <i key={x} style={{ ['--i' as string]: x } as CSSProperties} />)}<span>Más</span>
    </div>
  );
}
