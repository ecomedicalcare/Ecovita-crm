import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Burbuja } from './Burbuja';
import { CALOR, DIAS_CALOR, HORAS_CALOR } from './datos';

/**
 * Boceto del MapaCalor 2D/3D (día × hora). 2D: la cuadrícula del PHP (más color = más citas). 3D: la misma cuadrícula
 * vista en isométrico, donde cada celda es una columna cuya ALTURA también dice el valor (no depende solo del color:
 * sirve con daltonismo). La burbuja arranca en la hora pico; flechas recorren las celdas, Esc cierra.
 */
const hora = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const CW = 17, CH = 9.5, ZMAX = 58;

export function Calor({ modo, giro = false }: { modo: '2d' | '3d'; giro?: boolean }) {
  const max = Math.max(...CALOR.flat());
  const picoD = CALOR.findIndex((f) => f.includes(max)), picoH = CALOR[picoD]!.indexOf(max);
  const [act, setAct] = useState<[number, number] | null>([picoD, picoH]);
  const total = CALOR.flat().reduce((s, x) => s + x, 0), prom = total / CALOR.flat().filter(Boolean).length;

  const tecla = (e: KeyboardEvent) => {
    const m: Partial<Record<string, [number, number]>> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
    const paso = m[e.key];
    if (paso) {
      e.preventDefault();
      setAct((a) => {
        const [d, h] = a ?? [picoD, picoH];
        return [Math.min(5, Math.max(0, d + paso[0])), Math.min(11, Math.max(0, h + paso[1]))];
      });
    }
    if (e.key === 'Escape') setAct(null);
  };

  const burbuja = (x: number, y: number) => {
    if (!act) return null;
    const [d, h] = act, v = CALOR[d]?.[h] ?? 0;
    return (
      <Burbuja x={x} y={y} onCerrar={() => setAct(null)} d={{
        etiqueta: `${DIAS_CALOR[d]} · ${hora(HORAS_CALOR[h] ?? 7)}`,
        valor: `${v} citas`,
        comparacion: `${(v / prom).toFixed(1)}× el promedio de una hora`,
        pico: d === picoD && h === picoH && 'Hora pico',
        desglose: v ? [{ n: 'Sonografía', v: Math.ceil(v * 0.45) }, { n: 'Doppler', v: Math.ceil(v * 0.3) }, { n: 'EKG', v: Math.floor(v * 0.25) }] : [],
        accion: 'Ver la agenda de ese bloque',
      }} />
    );
  };

  if (modo === '2d') {
    return (
      <div className="bd-calor" role="grid" tabIndex={0} onKeyDown={tecla} aria-label="Citas por día y hora">
        <div className="bd-calor__fila is-cab" role="row">
          <span />
          {HORAS_CALOR.map((h, j) => <span key={h} role="columnheader" aria-label={hora(h)}>{j % 2 === 0 ? `${h % 12 || 12}${h < 12 ? 'a' : 'p'}` : ''}</span>)}
        </div>
        {CALOR.map((fila, d) => (
          <div key={d} className="bd-calor__fila" role="row">
            <span role="rowheader">{DIAS_CALOR[d]}</span>
            {fila.map((v, h) => (
              <span key={h} role="gridcell" aria-label={`${DIAS_CALOR[d]}, ${hora(HORAS_CALOR[h] ?? 7)}: ${v} citas`}
                className={`bd-celda ${v ? '' : 'is-cero'} ${act?.[0] === d && act?.[1] === h ? 'is-on' : ''}`}
                style={{ ['--i' as string]: (v / max).toFixed(2) } as CSSProperties}
                onPointerEnter={() => setAct([d, h])} onClick={() => setAct([d, h])} />
            ))}
          </div>
        ))}
        {act && burbuja(((act[1] + 1.5) / 13) * 100, ((act[0] + 1) / 7) * 100)}
        <Leyenda />
      </div>
    );
  }

  const s = giro ? -1 : 1, ox = 6 * CW + 22, oy = 30 + ZMAX;
  const pos = (d: number, h: number) => ({ cx: ox + s * (h - d) * CW, cy: oy + (h + d) * CH });
  const W = ox * 2 + 12 * CW, H = oy + 18 * CH + 20;
  const celdas = CALOR.flatMap((f, d) => f.map((v, h) => ({ d, h, v }))).sort((a, b) => a.d + a.h - (b.d + b.h));
  const a = act ? pos(act[0], act[1]) : null;
  return (
    <div className="bd-calor3d" tabIndex={0} onKeyDown={tecla} role="group" aria-label="Mapa de calor en 3D. Flechas para recorrer, Esc para cerrar.">
      <svg viewBox={`0 0 ${W} ${H}`} className="bd-graf__svg" aria-hidden="true">
        {celdas.map(({ d, h, v }) => {
          const { cx, cy } = pos(d, h), z = (v / max) * ZMAX, on = act?.[0] === d && act?.[1] === h;
          const P = (pts: number[][]) => `M${pts.map((p) => p.join(' ')).join(' L')} Z`;
          return (
            <g key={`${d}-${h}`} className={`bd-iso ${on ? 'is-on' : ''} ${v ? '' : 'is-cero'}`} style={{ ['--i' as string]: (v / max).toFixed(2) } as CSSProperties}
              onPointerEnter={() => setAct([d, h])} onClick={() => setAct([d, h])}>
              <path className="bd-iso__izq" d={P([[cx - CW, cy - z], [cx, cy - z + CH], [cx, cy + CH], [cx - CW, cy]])} />
              <path className="bd-iso__der" d={P([[cx, cy - z + CH], [cx + CW, cy - z], [cx + CW, cy], [cx, cy + CH]])} />
              <path className="bd-iso__tapa" d={P([[cx, cy - z - CH], [cx + CW, cy - z], [cx, cy - z + CH], [cx - CW, cy - z]])} />
            </g>
          );
        })}
        {DIAS_CALOR.map((n, d) => { const p = pos(d, -0.9); return <text key={n} className="bd-eje" x={p.cx} y={p.cy + 4} textAnchor="middle">{n}</text>; })}
        {HORAS_CALOR.map((h, j) => { if (j % 3) return null; const p = pos(6.1, j); return <text key={h} className="bd-eje" x={p.cx} y={p.cy + 4} textAnchor="middle">{hora(h)}</text>; })}
      </svg>
      {a && act && burbuja((a.cx / W) * 100, ((a.cy - ((CALOR[act[0]]?.[act[1]] ?? 0) / max) * ZMAX - CH) / H) * 100)}
      <Leyenda />
    </div>
  );
}

function Leyenda() {
  return (
    <div className="bd-leyenda" aria-hidden="true">
      <span>Menos</span>{[0, 0.25, 0.5, 0.75, 1].map((x) => <i key={x} style={{ ['--i' as string]: x } as CSSProperties} />)}<span>Más</span>
    </div>
  );
}
