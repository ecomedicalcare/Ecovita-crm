import { cn } from '@/lib/utils';
import { REJ } from './clases';
import { anchoColumna, apilar, carrilesQueCaben } from './pila';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useArrastre } from './arrastre';
import type { CitaAgenda } from '@ecovita/shared';
import { Icono } from '@/kit';
import { h12, hhmm, minutos, solapes } from '../util';
import { Bloque, type MarcaMedico } from './Bloque';

/**
 * Rejilla de horas (Semana, Día y Día por médico): una columna por día o por médico, las citas en su hora con su duración
 * (las que se cruzan, lado a lado), la línea de «ahora», las horas fuera del horario y la pausa sombreadas.
 */
export interface Columna { clave: string; fecha: string; medico?: number | null; titulo: React.ReactNode; sub?: React.ReactNode; citas: CitaAgenda[]; inactiva?: boolean; marca?: 'festivo' | 'nolab'; esHoy?: boolean; rango?: [string, string]; pausa?: readonly [string, string] | null }
interface Props {
  columnas: Columna[]; inicio: string; fin: string; slot: number; abrir: (c: CitaAgenda, el?: HTMLElement) => void; clase?: string;
  /** Clic (o arrastrar para marcar el rango) en un hueco: nueva cita a esa hora (y con ese médico en la vista Médicos). */
  crear?: (fecha: string, hora: string, medico: number | null, dur?: number) => void;
  /** Soltar una cita arrastrada en otra hora / día / médico, o estirarla (dur). */
  mover?: (c: CitaAgenda, fecha: string, hora: string, medico: number | null, dur?: number) => Promise<boolean> | void;
  /** Soltar una cita en el zafacón. */
  papelera?: (c: CitaAgenda) => void;
  marcas?: Map<number, MarcaMedico>;
  /** Día: filas más altas y el bloque con costo, método de pago, médico y origen (como el CRM). */
  detalle?: boolean;
  /** Abre la ventana con todas las citas del día (pastilla «+N» cuando no caben). */
  verDia?: (fecha: string) => void;
  /** Fila «Tareas» bajo la cabecera (Día y Semana, como agenda-tareas.js): los chips de cada día; null si no hay. */
  tareas?: { hay: boolean; dia: (fecha: string) => React.ReactNode };
}

/**
 * Carril de una cita (pedido de Carlos, 20-nov-2026): cada cita mide lo que necesita su información (hasta «Admin») y no
 * todo el ancho; siempre queda una franja libre a la derecha para tocar y agendar otra cita a la misma hora. Cuando se
 * solapan varias, se reparten el ancho y cada una muestra menos.
 */
const LIBRE = '2.75rem';
const carril = (top: number, alto: number, l: { col: number; cols: number }): React.CSSProperties => {
  if (l.cols === 1) return { top, height: alto, left: 2, width: 'fit-content', maxWidth: `calc(100% - ${LIBRE} - 4px)`, minWidth: `min(calc(100% - ${LIBRE} - 4px), 7.5rem)` };
  // Varias a la vez: una al lado de la otra (sin huecos en medio), cada una hasta 20rem y se encogen al llegar más
  const ancho = `min((100% - ${LIBRE}) / ${l.cols}, 20rem)`;
  return { top, height: alto, left: `calc(${ancho} * ${l.col} + 2px)`, width: `calc(${ancho} - 4px)` };
};

export function Rejilla({ columnas, inicio, fin, slot, abrir, clase = '', crear, mover, papelera, marcas, detalle, tareas, verDia }: Props) {
  const PX = detalle ? 96 : 64; // alto de una hora
  // Rango visible: el horario, ampliado si hay citas antes o después
  const todas = columnas.flatMap((c) => c.citas).filter((c) => c.hora);
  let ini = Math.floor(minutos(inicio) / 60) * 60;
  let finM = Math.max(20 * 60, Math.ceil(minutos(fin) / 60) * 60); // siempre visible hasta las 8:00 p. m. (pedido de Carlos)
  for (const c of todas) { ini = Math.min(ini, Math.floor(minutos(c.hora!) / 60) * 60); finM = Math.max(finM, Math.ceil((minutos(c.hora!) + c.duracion) / 60) * 60); }
  const horas = Array.from({ length: (finM - ini) / 60 }, (_, i) => ini + i * 60);
  const y = (min: number) => ((min - ini) / 60) * PX;
  const [ahora, setAhora] = useState(() => minutosRd());
  useEffect(() => { const t = window.setInterval(() => setAhora(minutosRd()), 60_000); return () => window.clearInterval(t); }, []);
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0); // ancho del cuerpo: cuántos carriles caben (pila.ts)
  useLayoutEffect(() => {
    const el = caja.current; if (!el) return;
    setAncho(el.clientWidth);
    const ro = new ResizeObserver(() => setAncho(el.clientWidth)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const maxL = carrilesQueCaben(ancho, columnas.length, detalle);
  // Al abrir, se desplaza a la hora actual (o al inicio del horario)
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const destino = columnas.some((c) => c.esHoy) ? y(ahora) - 120 : y(minutos(inicio)) - 16;
    el.scrollTop = Math.max(0, destino);
  }, [columnas.length, inicio]); // eslint-disable-line react-hooks/exhaustive-deps
  const sinHora = columnas.some((c) => c.citas.some((x) => !x.hora));
  const arr = useArrastre({ ini, finM, slot, px: PX, columnas, mover, crear, papelera });
  // El hueco que se insinúa al pasar el puntero por un espacio libre: «+ 10:15 a. m.» del tamaño de una cita. Empieza a la
  // derecha de las citas que ya ocupan esa franja (nunca queda debajo de una); si casi no queda espacio, es una pastilla
  // compacta encima. La hora se marca además en la columna de horas (Carlos, 20-nov-2026).
  const [sitio, setSitio] = useState<{ col: string; min: number; izq: number; compacto: boolean } | null>(null);
  const hueco = (e: React.PointerEvent<HTMLDivElement>, col: Columna) => {
    if (!crear || e.pointerType !== 'mouse' || arr.fant || col.inactiva || (e.target as HTMLElement).closest('.ag-bloque')) return setSitio(null);
    const r = e.currentTarget.getBoundingClientRect();
    const min = Math.max(ini, Math.min(finM - slot, ini + Math.floor((((e.clientY - r.top) / PX) * 60) / slot) * slot));
    const arriba = y(min), abajo = arriba + (slot / 60) * PX;
    let izq = 0;
    e.currentTarget.querySelectorAll<HTMLElement>(':scope > .ag-bloque').forEach((b) => {
      if (b.offsetTop < abajo && b.offsetTop + b.offsetHeight > arriba) izq = Math.max(izq, b.offsetLeft + b.offsetWidth);
    });
    const compacto = izq > 0 && r.width - izq < 76;
    if (sitio?.col !== col.clave || sitio.min !== min || sitio.izq !== izq) setSitio({ col: col.clave, min, izq, compacto });
  };
  const editable = (c: CitaAgenda) => !!mover && ['pendiente', 'confirmada'].includes(c.estado) && !c.hora_inicio_atencion;
  return (
    <div className={cn(REJ.raiz, clase)} style={{ ['--cols' as string]: columnas.length, ['--px' as string]: `${PX}px` }}>
      <div className={REJ.fila}>
        <span />
        {columnas.map((c) => <div key={c.clave} data-col={c.clave} className={cn(REJ.colH(c.esHoy, c.inactiva, c.marca === 'festivo'), c.marca && `is-${c.marca}`)}>{c.titulo}{c.sub && <small>{c.sub}</small>}{!c.sub && c.marca === 'nolab' && <small>No laborable</small>}</div>)}
      </div>
      {tareas?.hay && (
        <div className={REJ.tareas(columnas.length === 1)}>
          <span className={REJ.gutTareas}><Icono n="list-checks" />Tareas</span>
          {columnas.map((c) => <div key={c.clave}>{tareas.dia(c.fecha)}</div>)}
        </div>
      )}
      {sinHora && (
        <div className={cn(REJ.fila, REJ.sinHora)}>
          <span className={REJ.gut}>Sin hora</span>
          {columnas.map((c) => <div key={c.clave}>{c.citas.filter((x) => !x.hora).map((x) => <Bloque key={x.id} c={x} abrir={abrir} plano marcas={marcas} />)}</div>)}
        </div>
      )}
      <div className={REJ.cuerpo} ref={caja} tabIndex={0} role="region" aria-label="Calendario de citas (se desliza)">
        <div className={REJ.horas} style={{ height: horas.length * PX }}>
          {horas.map((h) => <span key={h} style={{ top: y(h) }}>{h12(hhmm(h)).replace(':00', '')}</span>)}
          {sitio && !arr.fant && <b className={REJ.pista} aria-hidden="true" style={{ top: y(sitio.min) }}>{h12(hhmm(sitio.min))}</b>}
        </div>
        {columnas.map((col) => {
          const lay = solapes(col.citas, detalle ? 45 : 15);
          const pila = apilar(col.citas, lay, maxL, slot);
          const r: [number, number] | null = col.rango ? [minutos(col.rango[0]), minutos(col.rango[1])] : null;
          return (
            <div key={col.clave} data-col={col.clave} className={cn(REJ.col({ off: col.inactiva, festivo: col.marca === 'festivo', hoy: col.esHoy, creable: !!crear }), col.marca && `is-${col.marca}`)} style={{ height: horas.length * PX }}
              title={crear ? 'Clic en un espacio libre para agendar (o arrastra para marcar el rango)' : undefined}
              onPointerMove={(e) => hueco(e, col)} onPointerLeave={() => setSitio(null)}
              onPointerDown={(e) => { setSitio(null); if (crear && !(e.target as HTMLElement).closest('.ag-bloque')) arr.empezar(e, 'crear', null, col, arr.minDe(e.clientY, e.currentTarget.getBoundingClientRect().top)); }}
              onClick={(e) => { if (crear && !arr.recienArrastro() && !(e.target as HTMLElement).closest('.ag-bloque')) crear(col.fecha, hhmm(arr.minDe(e.clientY, e.currentTarget.getBoundingClientRect().top)), col.medico ?? null); }}>
              {sitio?.col === col.clave && !arr.fant && <i className={REJ.sitio(sitio.compacto)} aria-hidden="true"
                style={{ top: y(sitio.min) + 1, height: Math.max(18, (slot / 60) * PX - 2), ...(sitio.izq && !sitio.compacto ? { left: sitio.izq + 4 } : {}) }}>+ {h12(hhmm(sitio.min))}</i>}
              {arr.fant?.col === col.clave && <i className={REJ.fant(arr.fant.bloq)} style={{ top: y(arr.fant.min), height: Math.max(14, (arr.fant.dur / 60) * PX - 2) }}>{arr.fant.txt}</i>}
              {horas.map((h) => <i key={h} className={REJ.linea} style={{ top: y(h) }} />)}
              {r && r[0] > ini && <i className={REJ.fuera} style={{ top: 0, height: y(r[0]) }} />}
              {r && r[1] < finM && <i className={REJ.fuera} style={{ top: y(r[1]), height: y(finM) - y(r[1]) }} />}
              {col.pausa && <i className={REJ.pausa} style={{ top: y(minutos(col.pausa[0])), height: y(minutos(col.pausa[1])) - y(minutos(col.pausa[0])) }} title="Pausa" />}
              {col.esHoy && ahora >= ini && ahora <= finM && <i className={REJ.ahora} style={{ top: y(ahora) }} />}
              {pila.mas.map((m) => (
                <button key={`mas${m.min}`} type="button" className={REJ.mas} style={{ top: y(m.min), height: Math.max(14, (slot / 60) * PX - 2), right: 2, width: `calc(${LIBRE} - 4px)` }} title={`${m.n} cita${m.n === 1 ? '' : 's'} más a esta hora: ver todas las del día`}
                  onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); verDia?.(col.fecha); }}>+{m.n}</button>
              ))}
              {pila.visibles.map(({ c, l }) => {
                const top = y(minutos(c.hora!));
                const alto = Math.max(detalle ? 70 : 22, (Math.max(15, c.duracion) / 60) * PX - 2);
                return <Bloque key={c.id} c={c} abrir={(x, el) => { if (!arr.recienArrastro()) abrir(x, el); }} corto={alto < 46} detalle={detalle && anchoColumna(ancho, columnas.length) / l.cols >= 220} marcas={marcas} medico={col.medico} arrastrable={editable(c)}
                  estado={arr.hueco === c.id ? 'hueco' : arr.provisional === c.id ? 'provisional' : undefined}
                  agarrar={(e, modo) => arr.empezar(e, modo, c, col, minutos(c.hora!))} estilo={carril(top, alto, l)} />;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Minutos del día en Santo Domingo (UTC−4). */
function minutosRd() {
  const d = new Date(Date.now() - 4 * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}
