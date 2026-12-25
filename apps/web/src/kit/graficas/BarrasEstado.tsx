import { useAncho } from './useAncho';
import { lazy, Suspense, useEffect, useState, type KeyboardEvent } from 'react';
import { BotonIcono } from '../Boton';
import { BurbujaEstado, type DatosBurbuja } from './BurbujaEstado';
import type { Vista } from './useVista3D';

/**
 * Gráfica de barras con su vista 3D y la burbuja de estado (regla de Carlos, 28-nov-2026 · §1i). Un solo SVG:
 * - 2D: barras redondeadas; detrás, la barra fantasma del período anterior; el promedio y la meta punteados; un punto en
 *   los días con `nota` (fuera de lo normal).
 * - 3D: las mismas barras como columnas isométricas (Barras3D, cargado solo al elegir 3D). `giro` cambia el lado visible.
 * La barra mayor queda marcada (chip «Pico» en la burbuja); la burbuja se abre al pasar, tocar o con el teclado; flechas la mueven, Enter la abre, Esc la
 * cierra; pasar o tocar también. «Repetir el período» hace crecer las barras en orden (quieto con «reducir movimiento»).
 * Lleva una tabla equivalente oculta para lectores de pantalla. Si no caben todas las barras a escala (22 px cada una),
 * muestra las últimas que caben (como mínimo 7, y nunca más de `angostoMax` en < 560 px); la tabla las trae todas.
 */
export interface PuntoBarra {
  clave: string;
  etiqueta: string;
  valor: number;
  previo?: number;
  nota?: string;
  /** Anotación del día (feriado, ausencia, campaña): marca bajo la barra y una línea en la burbuja. */
  anotacion?: string;
  desglose?: { n: string; v: number }[];
  personas?: string[];
}
interface Props {
  datos: PuntoBarra[];
  vista: Vista;
  giro?: boolean;
  meta?: number;
  /** Texto del valor en la burbuja y la tabla: (v) => `${v} citas`. */
  formato?: (v: number) => string;
  etiqueta: string;
  etiquetaPico?: string;
  accion?: (p: PuntoBarra) => DatosBurbuja['accion'];
  angostoMax?: number;
  /** 2D como línea (el «Líneas» del PHP); en 3D siempre son columnas. */
  linea?: boolean;
  /** «Ver como tabla» (menú ⋯ de la gráfica): la tabla a la vista en lugar del dibujo. */
  tabla?: boolean;
  /** Alto de las barras en px (220 por defecto); la TV del panel usa más. */
  alto?: number;
}

const Columnas3D = lazy(() => import('./Barras3D'));
export const GEO = { ALTO: 220, PISO: 248, SLOT: 26, ANCHO: 16, DX: 9, DY: 6 };
const nf = (v: number) => v.toLocaleString('es-DO', { maximumFractionDigits: 1 });

export function BarrasEstado({ datos: todos, vista, giro = false, meta, formato = nf, etiqueta, etiquetaPico = 'Pico', accion, angostoMax = 14, linea = false, tabla = false, alto: altoBarras = GEO.ALTO }: Props) {
  const [caja, ancho] = useAncho<HTMLDivElement>();
  const angosto = ancho > 0 && ancho < 560;
  const caben = ancho > 0 ? Math.max(7, Math.floor((ancho - 24) / 22)) : todos.length;
  const datos = todos.slice(-Math.min(caben, angosto ? angostoMax : caben));
  // Se dibuja a escala 1:1 con el ancho real de la caja: los textos no crecen ni se encogen con la pantalla.
  const ALTO = altoBarras, PISO = ALTO + (GEO.PISO - GEO.ALTO);
  const W = Math.max(datos.length * GEO.SLOT + 24, ancho || 0);
  const SLOT = (W - 24) / Math.max(1, datos.length), ANCHO = Math.min(30, SLOT * 0.62), DX = ANCHO * 0.56, DY = ANCHO * 0.37;
  const max = Math.max(1, ...datos.map((d) => Math.max(d.valor, d.previo ?? 0)), meta ?? 0);
  // Sin ningún valor (todo en 0) no hay pico: ni chip ni burbuja abierta
  const pico0 = datos.reduce((m, d, i) => (d.valor > (datos[m]?.valor ?? 0) ? i : m), 0), pico = (datos[pico0]?.valor ?? 0) > 0 ? pico0 : -1;
  const [act, setAct] = useState<number | null>(null);
  const [ronda, setRonda] = useState(0);
  useEffect(() => setAct(null), [pico, datos.length]);
  const con = datos.filter((d) => d.valor > 0);
  const prom = con.reduce((s, d) => s + d.valor, 0) / Math.max(1, con.length);
  const H = PISO + 30, tres = vista === '3d';
  const alto = (v: number) => (v / max) * ALTO;
  const xb = (i: number) => 12 + i * SLOT + (SLOT - ANCHO) / 2;
  const paso = Math.max(1, Math.ceil(datos.length / (angosto ? 5 : 8)));

  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setAct((a) => Math.min(datos.length - 1, Math.max(0, (a ?? pico0) + d)));
    } else if (e.key === 'Escape' && act !== null) { e.preventDefault(); setAct(null); }
    else if (e.key === 'Enter') setAct((a) => a ?? pico0);
  };

  const d = act != null ? datos[act] : undefined;
  const burbuja = (p: PuntoBarra, i: number): DatosBurbuja => ({
    etiqueta: p.etiqueta,
    valor: formato(p.valor),
    comparacion: [`${nf(p.valor / (prom || 1))}× el promedio`,
      p.previo ? `${p.valor >= p.previo ? '+' : ''}${Math.round(((p.valor - p.previo) / p.previo) * 100)} % contra el período anterior` : '',
      meta != null ? (p.valor >= meta ? 'meta cumplida' : `faltan ${formato(meta - p.valor)} para la meta`) : '']
      .filter(Boolean).join(' · '),
    pico: i === pico && etiquetaPico,
    nota: p.nota,
    anotacion: p.anotacion,
    desglose: p.desglose,
    personas: p.personas,
    accion: accion?.(p),
  });

  const filasTabla = todos.map((x) => <tr key={x.clave}><td>{x.etiqueta}</td><td>{formato(x.valor)}</td><td>{x.previo != null ? formato(x.previo) : '—'}</td></tr>);
  if (tabla) {
    return (
      <div ref={caja} className="ck-graf__tabla">
        <table><caption className="ck-sr">{etiqueta}</caption>
          <thead><tr><th>Período</th><th>Valor</th><th>Período anterior</th></tr></thead><tbody>{filasTabla}</tbody></table>
      </div>
    );
  }
  return (
    <div ref={caja} className={`ck-barras ${tres ? 'is-3d' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="ck-graf__svg" role="group" tabIndex={0} onKeyDown={tecla}
        aria-label={`${etiqueta}. Flechas para recorrer, Enter para ver el detalle, Esc para cerrar.`}>
        {tres && <path className="ck-graf__piso" d={`M8 ${PISO} L${W - 8} ${PISO} L${W - 8 + DX} ${PISO - DY} L${8 + DX} ${PISO - DY} Z`} />}
        {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} className="ck-graf__guia" x1="8" x2={W - 8} y1={PISO - ALTO * f} y2={PISO - ALTO * f} />)}
        {linea && !tres && (
          <>
            {datos.some((x) => x.previo != null) && <path className="ck-linea__prev" d={datos.map((x, i) => `${i ? 'L' : 'M'}${xb(i) + ANCHO / 2} ${PISO - alto(x.previo ?? 0)}`).join(' ')} />}
            <path className="ck-linea" d={datos.map((x, i) => `${i ? 'L' : 'M'}${xb(i) + ANCHO / 2} ${PISO - alto(x.valor)}`).join(' ')} />
          </>
        )}
        <g key={ronda} className={ronda ? 'is-crece' : ''}>
          {datos.map((x, i) => {
            const h = alto(x.valor), hp = alto(x.previo ?? 0), bx = xb(i);
            return (
              <g key={x.clave} className={`ck-barra ${act === i ? 'is-on' : ''} ${i === pico ? 'is-pico' : ''}`} style={{ ['--k' as string]: i }}
                onPointerEnter={() => setAct(i)} onClick={() => setAct(i)}>
                {tres ? (
                  <Suspense fallback={null}><Columnas3D x={bx} piso={PISO} h={h} hp={hp} giro={giro} w={ANCHO} dx={DX} dy={DY} /></Suspense>
                ) : linea ? (
                  <circle className="ck-linea__p" cx={bx + ANCHO / 2} cy={PISO - h} r={act === i || i === pico ? 4.5 : 3} />
                ) : (
                  <>
                    {hp > 0 && <rect className="ck-barra__fantasma" x={bx - 3} y={PISO - hp} width={ANCHO + 6} height={hp} rx={Math.min(5, ANCHO / 3)} />}
                    {h > 0 && <rect className="ck-barra__r" x={bx} y={PISO - h} width={ANCHO} height={h} rx={Math.min(5, ANCHO / 3)} />}
                  </>
                )}
                {x.nota && <circle className="ck-barra__nota" cx={bx + ANCHO / 2 + (tres ? DX / 2 : 0)} cy={PISO - h - (tres ? DY : 0) - 9} r="3.5" />}
                {x.anotacion && <path className="ck-barra__marca" d={`M${bx + ANCHO / 2 - 4} ${PISO + 7} l4 -5 l4 5 Z`}><title>{x.anotacion}</title></path>}
                {i % paso === 0 && <text className="ck-graf__eje" x={bx + ANCHO / 2} y={PISO + 18} textAnchor="middle">{x.etiqueta}</text>}
                <rect className="ck-graf__hit" x={bx - (SLOT - ANCHO) / 2} y="0" width={SLOT} height={PISO} />
              </g>
            );
          })}
        </g>
        <line className="ck-graf__prom" x1="8" x2={W - 8} y1={PISO - alto(prom)} y2={PISO - alto(prom)} />
        {/* A la izquierda: a la derecha lo tapaba el botón ▷. La meta va bajo su línea, así no se pisan si están cerca. */}
        <text className="ck-graf__rot" x="12" y={PISO - alto(prom) - 5}>Promedio {formato(prom)}</text>
        {meta != null && (
          <>
            <line className="ck-graf__meta" x1="8" x2={W - 8} y1={PISO - alto(meta)} y2={PISO - alto(meta)} />
            <text className="ck-graf__rot is-meta" x="12" y={PISO - alto(meta) + 14}>Meta {formato(meta)}</text>
          </>
        )}
      </svg>
      {d && act != null && (
        <BurbujaEstado d={burbuja(d, act)} x={((xb(act) + ANCHO / 2) / W) * 100} y={((PISO - alto(d.valor) - (tres ? DY : 0)) / H) * 100}
          onCerrar={() => setAct(null)} />
      )}
      <BotonIcono icono="play" etiqueta="Repetir el período" className="ck-barras__rep print:hidden" onClick={() => setRonda((r) => r + 1)} />
      <div className="ck-sr"><table>
        <caption>{etiqueta}</caption>
        <thead><tr><th>Período</th><th>Valor</th><th>Período anterior</th></tr></thead>
        <tbody>{filasTabla}</tbody>
      </table></div>
    </div>
  );
}
