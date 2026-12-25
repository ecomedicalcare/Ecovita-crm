import { useAncho } from './useAncho';
import { lazy, Suspense, useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { BurbujaEstado, type DatosBurbuja } from './BurbujaEstado';
import type { Vista } from './useVista3D';

/**
 * Barras de VARIAS series con 2D · 3D y burbuja (dash-7 · regla de Carlos §1i): apiladas (citas por estado) o agrupadas
 * (entradas y salidas), verticales u horizontales, y una o más líneas encima (utilidad). La burbuja arranca en la
 * categoría con mayor total y muestra el desglose por serie. En 3D las barras son columnas isométricas (Prisma, cargado al
 * elegirlo); las horizontales se ven como columnas. Teclado: flechas, Enter, Esc. Tabla equivalente para lectores.
 */
export interface SerieBarras { nombre: string; valores: number[]; color?: string; tipo?: 'barra' | 'linea' }
interface Props {
  etiquetas: string[];
  series: SerieBarras[];
  vista: Vista;
  giro?: boolean;
  apilado?: boolean;
  horizontal?: boolean;
  etiqueta: string;
  formato?: (v: number) => string;
  /** Números del eje; por defecto cortos (1.2k). En modo privado el módulo pasa uno que los oculta. */
  formatoEje?: (v: number) => string;
  etiquetaPico?: string;
  accion?: (i: number) => DatosBurbuja['accion'];
}

const Prisma3D = lazy(() => import('./Barras3D').then((m) => ({ default: m.Prisma })));
const PAL = ['var(--ck-acc)', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899'];
const nf = (v: number) => v.toLocaleString('es-DO', { maximumFractionDigits: 1 });
/** Números del eje: redondos y cortos (1.2k, 35k). */
const escala = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('es-DO', { maximumFractionDigits: Math.abs(v) >= 10_000 ? 0 : 1 })}k` : nf(Math.round(v * 10) / 10));

export function BarrasSeries({ etiquetas, series, vista, giro = false, apilado = false, horizontal = false, etiqueta, formato = nf, formatoEje = escala, etiquetaPico = 'Pico', accion }: Props) {
  const [caja, ancho] = useAncho<HTMLDivElement>();
  const barras = series.filter((s) => s.tipo !== 'linea'), lineas = series.filter((s) => s.tipo === 'linea');
  const color = (s: SerieBarras, i: number) => s.color ?? PAL[i % PAL.length]!;
  // Apiladas: el total de la categoría; agrupadas: la primera serie (las demás van en el desglose de la burbuja)
  const total = (i: number) => (apilado ? barras.reduce((a, s) => a + (s.valores[i] ?? 0), 0) : barras[0]?.valores[i] ?? 0);
  const n = etiquetas.length, pico0 = etiquetas.reduce((m, _, i) => (total(i) > total(m) ? i : m), 0), pico = total(pico0) > 0 ? pico0 : -1;
  const [act, setAct] = useState<number | null>(null);
  useEffect(() => setAct(null), [pico, n]);
  const tres = vista === '3d';

  const tecla = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); setAct((a) => Math.min(n - 1, Math.max(0, (a ?? pico0) + d))); }
    else if (e.key === 'Escape' && act !== null) { e.preventDefault(); setAct(null); }
    else if (e.key === 'Enter') setAct((a) => a ?? pico0);
  };
  const conTotal = etiquetas.map((_, i) => total(i)).filter((v) => v > 0), prom = conTotal.reduce((a, b) => a + b, 0) / Math.max(1, conTotal.length);
  const datosBurbuja = (i: number): DatosBurbuja => ({
    etiqueta: etiquetas[i] ?? '',
    valor: formato(total(i)),
    comparacion: `${nf(total(i) / (prom || 1))}× el promedio`,
    pico: i === pico && etiquetaPico,
    desglose: [...barras, ...lineas].map((s) => ({ n: s.nombre, v: Math.round((s.valores[i] ?? 0) * 100) / 100, t: formato(s.valores[i] ?? 0) })).filter((x) => x.v !== 0).slice(0, 4),
    accion: accion?.(i),
  });
  const tabla = (
    <div className="ck-sr"><table><caption>{etiqueta}</caption>
      <thead><tr><th />{series.map((s) => <th key={s.nombre}>{s.nombre}</th>)}</tr></thead>
      <tbody>{etiquetas.map((l, i) => <tr key={`${l}${i}`}><th>{l}</th>{series.map((s) => <td key={s.nombre}>{formato(s.valores[i] ?? 0)}</td>)}</tr>)}</tbody>
    </table></div>
  );

  // Leyenda: con más de una serie, qué es cada color (como la de Chart.js que reemplaza)
  const leyenda = series.length > 1 && (
    <ul className="ck-leyenda" aria-hidden="true">
      {series.map((s, j) => <li key={s.nombre}><i className={s.tipo === 'linea' ? 'is-linea' : ''} style={{ background: color(s, s.tipo === 'linea' ? barras.length + lineas.indexOf(s) : barras.indexOf(s)) }} />{s.nombre}</li>)}
    </ul>
  );

  // Horizontal en 2D: filas (la etiqueta a la izquierda, los segmentos a la derecha)
  if (horizontal && !tres) {
    const max = Math.max(1, ...etiquetas.map((_, i) => (apilado ? total(i) : Math.max(...barras.map((s) => s.valores[i] ?? 0)))));
    return (
      <div ref={caja} className="ck-hbarras" role="group" tabIndex={0} onKeyDown={tecla} aria-label={`${etiqueta}. Flechas para recorrer, Esc para cerrar.`}>
        {etiquetas.map((l, i) => (
          <div key={`${l}${i}`} className={`ck-hbarras__f ${act === i ? 'is-on' : ''}`} onPointerEnter={() => setAct(i)} onClick={() => setAct(i)}>
            <span className="ck-hbarras__l" title={l}>{l}</span>
            <span className={`ck-hbarras__p ${apilado ? 'is-apilada' : ''}`}>
              {barras.map((s, j) => <i key={s.nombre} style={{ ['--w' as string]: ((s.valores[i] ?? 0) / max).toFixed(3), background: color(s, j) } as CSSProperties} />)}
            </span>
            <b>{formato(total(i))}</b>
          </div>
        ))}
        {act != null && <BurbujaEstado d={datosBurbuja(act)} x={50} y={((act + 0.5) / n) * 100} onCerrar={() => setAct(null)} />}
        {leyenda}
        {tabla}
      </div>
    );
  }

  const ALTO = 200, PISO = 228, H = PISO + 30;
  const W = Math.max(n * 26 + 24, ancho || 0), SLOT = (W - 24) / Math.max(1, n);
  const grupos = apilado ? 1 : Math.max(1, barras.length), AN = Math.min(30, (SLOT * 0.7) / grupos), DX = AN * 0.56, DY = AN * 0.37;
  const crudo = Math.max(1, ...etiquetas.map((_, i) => (apilado ? total(i) : Math.max(0, ...barras.map((s) => s.valores[i] ?? 0)))), ...lineas.flatMap((s) => s.valores));
  // Conteos (todo entero): el tope sube al múltiplo de 4 para que las 4 líneas guía sean enteras (nada de «0.25 citas»)
  const enteros = [...barras, ...lineas].every((s) => s.valores.every((v) => Number.isInteger(v ?? 0)));
  const max = enteros ? Math.ceil(crudo / 4) * 4 : crudo;
  const alto = (v: number) => (Math.max(0, v) / max) * ALTO;
  const x0 = (i: number) => 12 + i * SLOT + (SLOT - AN * grupos) / 2;
  const paso = Math.max(1, Math.ceil(n / (ancho && ancho < 560 ? 5 : 9)));
  const topAct = act != null ? PISO - (apilado ? alto(total(act)) : Math.max(...barras.map((s) => alto(s.valores[act] ?? 0)))) : 0;
  return (
    <div ref={caja} className={`ck-barras ${tres ? 'is-3d' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="ck-graf__svg" role="group" tabIndex={0} onKeyDown={tecla} aria-label={`${etiqueta}. Flechas para recorrer, Enter para ver el detalle, Esc para cerrar.`}>
        {tres && <path className="ck-graf__piso" d={`M8 ${PISO} L${W - 8} ${PISO} L${W - 8 + DX} ${PISO - DY} L${8 + DX} ${PISO - DY} Z`} />}
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line className="ck-graf__guia" x1="8" x2={W - 8} y1={PISO - ALTO * f} y2={PISO - ALTO * f} />
            <text className="ck-graf__rot is-escala" x="10" y={PISO - ALTO * f - 3}>{formatoEje(max * f)}</text>
          </g>
        ))}
        {etiquetas.map((l, i) => {
          let base = PISO;
          return (
            <g key={`${l}${i}`} className={`ck-barra ${act === i ? 'is-on' : ''} ${i === pico ? 'is-pico' : ''}`} onPointerEnter={() => setAct(i)} onClick={() => setAct(i)}>
              {barras.map((s, j) => {
                const h = alto(s.valores[i] ?? 0), x = apilado ? x0(i) : x0(i) + j * AN, y = base;
                if (apilado) base -= h;
                if (h <= 0) return null;
                return (
                  <g key={s.nombre} style={{ ['--ck-acc' as string]: color(s, j) } as CSSProperties}>
                    {tres ? <Suspense fallback={null}><Prisma3D x={x} y={y} h={h} giro={giro} w={AN} dx={DX} dy={DY} /></Suspense>
                      : <rect className="ck-barra__r" x={x} y={y - h} width={Math.max(1, AN - (apilado ? 0 : 2))} height={h} rx={apilado ? 2 : Math.min(5, AN / 3)} />}
                  </g>
                );
              })}
              {i % paso === 0 && <text className="ck-graf__eje" x={x0(i) + (AN * grupos) / 2} y={PISO + 18} textAnchor="middle">{l.length > 12 ? `${l.slice(0, 11)}…` : l}</text>}
              <rect className="ck-graf__hit" x={12 + i * SLOT} y="0" width={SLOT} height={PISO} />
            </g>
          );
        })}
        {!tres && lineas.map((s, j) => (
          <path key={s.nombre} className="ck-linea" style={{ stroke: color(s, barras.length + j) }}
            d={s.valores.map((v, i) => `${i ? 'L' : 'M'}${x0(i) + (AN * grupos) / 2} ${PISO - alto(v)}`).join(' ')} />
        ))}
      </svg>
      {act != null && <BurbujaEstado d={datosBurbuja(act)} x={((x0(act) + (AN * grupos) / 2) / W) * 100} y={(topAct / H) * 100} onCerrar={() => setAct(null)} />}
      {leyenda}
      {tabla}
    </div>
  );
}
