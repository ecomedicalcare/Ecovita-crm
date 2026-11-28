import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Burbuja } from './Burbuja';
import { promedio, type DiaBoceto } from './datos';

/**
 * Boceto de la gráfica de barras con su vista 3D (regla de Carlos, 28-nov). Un solo SVG para las dos vistas:
 * - 2D: barras redondeadas, la barra fantasma del período anterior detrás, el promedio y la meta punteados, un punto en
 *   los días fuera de lo normal.
 * - 3D: las mismas barras como columnas isométricas (frente, lado y tapa con el acento), sobre un piso. «Girar» cambia el
 *   lado que se ve. Sin WebGL: es SVG, se imprime y se exporta igual.
 * La burbuja arranca fijada en el día pico; flechas, Enter y Esc la mueven, abren y cierran; pasar o tocar también.
 */
const ALTO = 200, PISO = 228, SLOT = 26, ANCHO = 16, DX = 9, DY = 6;

export function Barras({ dias: todos, modo, giro = false, meta }: { dias: DiaBoceto[]; modo: '2d' | '3d'; giro?: boolean; meta?: number }) {
  // En pantallas angostas se ven las últimas 2 semanas (las etiquetas no bajan de un tamaño legible); el resto, en la tabla.
  const caja = useRef<HTMLDivElement>(null);
  const [angosto, setAngosto] = useState(false);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setAngosto((e?.contentRect.width ?? 999) < 560));
    if (caja.current) ro.observe(caja.current);
    return () => ro.disconnect();
  }, []);
  const dias = angosto ? todos.slice(-14) : todos;
  const max = Math.max(...dias.map((d) => Math.max(d.v, d.prev)), meta ?? 0);
  const pico = dias.reduce((m, d, i) => (d.v > (dias[m]?.v ?? 0) ? i : m), 0);
  const [act, setAct] = useState<number | null>(pico);
  useEffect(() => setAct(pico), [pico]);
  const prom = promedio(dias.map((d) => d.v));
  const W = dias.length * SLOT + 24, H = PISO + 30;
  const alto = (v: number) => (v / max) * ALTO;
  const yProm = PISO - alto(prom), yMeta = meta ? PISO - alto(meta) : null;
  const tres = modo === '3d';

  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setAct((a) => Math.min(dias.length - 1, Math.max(0, (a ?? pico) + d)));
    }
    if (e.key === 'Escape') setAct(null);
    if (e.key === 'Enter') setAct((a) => a ?? pico);
  };

  const d = act != null ? dias[act] : null;
  const xb = (i: number) => 12 + i * SLOT + (SLOT - ANCHO) / 2;
  return (
    <div ref={caja} className={`bd-graf ${tres ? 'is-3d' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="bd-graf__svg" role="group" tabIndex={0} onKeyDown={tecla}
        aria-label="Citas por día. Flechas para recorrer, Enter para ver el detalle, Esc para cerrar.">
        {tres && <path className="bd-piso" d={`M8 ${PISO} L${W - 8} ${PISO} L${W - 8 + DX} ${PISO - DY} L${8 + DX} ${PISO - DY} Z`} />}
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} className="bd-guia" x1="8" x2={W - 8} y1={PISO - ALTO * f} y2={PISO - ALTO * f} />
        ))}
        {dias.map((x, i) => {
          const h = alto(x.v), hp = alto(x.prev), bx = xb(i), on = act === i;
          const cls = `bd-bar ${on ? 'is-on' : ''} ${i === pico ? 'is-pico' : ''}`;
          return (
            <g key={x.k} className={cls} onPointerEnter={() => setAct(i)} onClick={() => setAct(i)}>
              {tres ? (
                <>
                  {hp > 0 && <Prisma x={bx + DX * 0.9} y={PISO - DY * 0.9} h={hp} giro={giro} fantasma />}
                  {h > 0 && <Prisma x={bx} y={PISO} h={h} giro={giro} />}
                </>
              ) : (
                <>
                  {hp > 0 && <rect className="bd-fantasma" x={bx - 3} y={PISO - hp} width={ANCHO + 6} height={hp} rx="5" />}
                  {h > 0 && <rect className="bd-bar__r" x={bx} y={PISO - h} width={ANCHO} height={h} rx="5" />}
                </>
              )}
              {x.fuera && <circle className="bd-fuera" cx={bx + ANCHO / 2 + (tres ? DX / 2 : 0)} cy={PISO - h - (tres ? DY : 0) - 9} r="3.5" />}
              {(angosto ? i % 3 === 0 : i % 7 === 1) && <text className="bd-eje" x={bx + ANCHO / 2} y={PISO + 18} textAnchor="middle">{x.etq}</text>}
              <rect className="bd-hit" x={bx - (SLOT - ANCHO) / 2} y="0" width={SLOT} height={PISO} />
            </g>
          );
        })}
        <line className="bd-prom" x1="8" x2={W - 8} y1={yProm} y2={yProm} />
        <text className="bd-prom__t" x={W - 10} y={yProm - 5} textAnchor="end">Promedio {prom.toFixed(1)}</text>
        {yMeta != null && (
          <>
            <line className="bd-meta" x1="8" x2={W - 8} y1={yMeta} y2={yMeta} />
            <text className="bd-meta__t" x="12" y={yMeta - 5}>Meta {meta}</text>
          </>
        )}
      </svg>
      {d && act != null && (
        <Burbuja
          x={((xb(act) + ANCHO / 2) / W) * 100}
          y={((PISO - alto(d.v) - (tres ? DY : 0)) / H) * 100}
          onCerrar={() => setAct(null)}
          d={{
            etiqueta: d.etq,
            valor: `${d.v} citas`,
            comparacion: `${(d.v / prom).toFixed(1)}× el promedio · ${d.prev ? `${d.v >= d.prev ? '+' : ''}${Math.round(((d.v - d.prev) / d.prev) * 100)} %` : '—'} contra el período anterior`,
            pico: act === pico,
            fuera: d.fuera,
            desglose: d.desglose,
            equipo: d.equipo,
            accion: 'Ver las citas de ese día',
          }}
        />
      )}
      <div className="bd-sr"><table>
        <caption>Citas por día del período y del período anterior</caption>
        <thead><tr><th>Día</th><th>Citas</th><th>Período anterior</th></tr></thead>
        <tbody>{todos.map((x) => <tr key={x.k}><td>{x.etq}</td><td>{x.v}</td><td>{x.prev}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

/** Columna isométrica: frente, lado (derecho o izquierdo según el giro) y tapa. */
export function Prisma({ x, y, h, giro, fantasma, w = ANCHO, dx = DX, dy = DY }:
  { x: number; y: number; h: number; giro: boolean; fantasma?: boolean; w?: number; dx?: number; dy?: number }) {
  const s = giro ? -1 : 1, lx = giro ? x : x + w;
  const top = `M${x} ${y - h} L${x + w} ${y - h} L${x + w + dx * s} ${y - h - dy} L${x + dx * s} ${y - h - dy} Z`;
  const lado = `M${lx} ${y - h} L${lx + dx * s} ${y - h - dy} L${lx + dx * s} ${y - dy} L${lx} ${y} Z`;
  return (
    <g className={`bd-prisma ${fantasma ? 'is-fantasma' : ''}`}>
      <path className="bd-prisma__lado" d={lado} />
      <rect className="bd-prisma__frente" x={x} y={y - h} width={w} height={h} />
      <path className="bd-prisma__tapa" d={top} />
    </g>
  );
}
