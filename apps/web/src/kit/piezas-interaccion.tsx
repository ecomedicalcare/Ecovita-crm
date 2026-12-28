import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Boton, BotonIcono } from './Boton';
import { Icono } from './Icono';
import { abrirMenu } from './Menu';
import { usePad } from './usePad';

/* Clases con Tailwind (antes kit/estilos/14-piezas-galeria.css). `ck-dock` queda como nombre: Inicio lo busca. */
const DOCK = 'ck-dock inline-flex max-w-full flex-wrap items-end gap-[.45rem] rounded-pz-20 bg-hondo px-[.65rem] py-2 shadow-hondo pointer-coarse:items-start';
const DOCK_B =
  'group/dk relative grid size-[calc(2.6rem*var(--dk,1))] flex-none cursor-pointer place-items-center rounded-pz-14 border border-border bg-card text-foreground animable:transition-[width,height,scale] animable:duration-150 active:scale-94 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca [&_.crm-ico]:size-[calc(1.1rem*var(--dk,1))] pointer-coarse:h-auto pointer-coarse:min-h-[2.9rem] pointer-coarse:w-[4.2rem] pointer-coarse:grid-rows-[auto_auto] pointer-coarse:gap-1 pointer-coarse:px-0.75 pointer-coarse:pt-1.75 pointer-coarse:pb-1.5 pointer-coarse:[&_.crm-ico]:size-[1.1rem]';
const DOCK_N = 'absolute -top-[.35rem] -right-[.35rem] grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-tl-danger px-1 text-pz-62 font-extrabold text-white';
const DOCK_T =
  'pointer-events-none absolute bottom-[calc(100%+.45rem)] left-1/2 -translate-x-1/2 rounded-md bg-foreground px-2 py-0.75 text-pz-68 font-bold whitespace-nowrap text-card opacity-0 animable:transition-opacity animable:duration-150 pointer-fine:group-hover/dk:opacity-100 pointer-coarse:static pointer-coarse:translate-none pointer-coarse:bg-transparent pointer-coarse:p-0 pointer-coarse:text-center pointer-coarse:text-pz-64 pointer-coarse:leading-[1.2] pointer-coarse:font-semibold pointer-coarse:whitespace-normal pointer-coarse:text-muted-foreground pointer-coarse:opacity-100 pointer-coarse:hyphens-auto pointer-coarse:[overflow-wrap:anywhere] pointer-coarse:line-clamp-2';
const FIRMA_CAB =
  'flex min-h-8 items-center justify-between gap-2 text-pz-80 font-bold text-foreground [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5';
const FIRMA_LIENZO =
  'relative touch-none overflow-hidden rounded-pz-14 border-[1.5px] border-dashed border-[color-mix(in_srgb,var(--ck-acc)_40%,var(--ck-line))] bg-white [&.is-signed]:border-solid [&_canvas]:block [&_canvas]:w-full [&_canvas]:cursor-crosshair';

/**
 * Piezas de interacción elegidas por Carlos en la galería (22-nov-2026): Dock (accesos rápidos), PadFirma (la firma de
 * Médico-legales hecha pieza del kit) y columnas a elegir para las tablas (useColumnas + SelectorColumnas).
 */

/** Barra tipo «dock» (Magic UI): accesos que crecen cerca del puntero; en táctil quedan fijos y grandes. */
export interface AccesoDock { id: string; icono: string; etiqueta: string; onClick: () => void; aviso?: number }
export function Dock({ accesos, etiqueta = 'Accesos rápidos' }: { accesos: AccesoDock[]; etiqueta?: string }) {
  // Sin estado de React (28-dic-2026): antes cada movimiento del mouse volvía a pintar el dock y cada botón medía su caja
  // en el pintado, también al abrir el Dashboard, sin el mouse encima (una medida forzada por botón). Ahora se mide todo
  // junto una vez por cuadro y solo mientras el mouse está encima.
  const nav = useRef<HTMLElement>(null), cuadro = useRef(0), x = useRef(0);
  const ajustar = () => {
    cuadro.current = 0;
    const bs = [...(nav.current?.querySelectorAll<HTMLElement>(':scope > button') ?? [])];
    const cajas = bs.map((b) => b.getBoundingClientRect());
    bs.forEach((b, i) => b.style.setProperty('--dk', String(Math.max(1, 1.45 - Math.abs(x.current - (cajas[i]!.left + cajas[i]!.width / 2)) / 160))));
  };
  const mover = (e: MouseEvent<HTMLElement>) => {
    if (!window.matchMedia?.('(pointer: fine)').matches) return;
    x.current = e.clientX;
    if (!cuadro.current) cuadro.current = requestAnimationFrame(ajustar);
  };
  const salir = () => {
    cancelAnimationFrame(cuadro.current); cuadro.current = 0;
    nav.current?.querySelectorAll<HTMLElement>(':scope > button').forEach((b) => b.style.removeProperty('--dk'));
  };
  useEffect(() => () => cancelAnimationFrame(cuadro.current), []);
  return (
    <nav ref={nav} className={DOCK} aria-label={etiqueta} onMouseMove={mover} onMouseLeave={salir}>
      {accesos.map((a) => (
        <button key={a.id} type="button" className={DOCK_B} aria-label={a.etiqueta} title={a.etiqueta} onClick={a.onClick}>
          <Icono n={a.icono} />{!!a.aviso && <span className={DOCK_N}>{a.aviso > 99 ? '99+' : a.aviso}</span>}
          <span className={DOCK_T} aria-hidden="true">{a.etiqueta}</span>
        </button>))}
    </nav>
  );
}

/** Pad de firma (signature_pad): con el dedo o el lápiz, «Borrar» y el nombre de quien firma debajo. Devuelve la imagen. */
export function PadFirma({ titulo, nombre, activo = true, onCambio, alto = 130 }:
  { titulo: string; nombre?: string; activo?: boolean; onCambio?: (png: string) => void; alto?: number }) {
  // Estable: si cambiara en cada pintado, el pad se rehacía a mitad del trazo y la firma se perdía
  const altura = useCallback(() => alto, [alto]);
  const pad = usePad(activo, { min: 0.7, max: 2.4, color: '#0f172a', alto: altura, alTerminar: onCambio });
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className={FIRMA_CAB}><span><Icono n="signature" /> {titulo}</span>
        {!pad.vacio && <Boton variante="ghost" tamano="sm" icono="eraser" onClick={() => { pad.limpiar(); onCambio?.(''); }}>Borrar</Boton>}</div>
      <div className={FIRMA_LIENZO}><canvas ref={pad.ref} aria-label={`Firma: ${titulo}`} />{pad.vacio && <span className="pointer-events-none absolute inset-0 grid place-items-center text-pz-85 text-firma-ph">Firme aquí</span>}</div>
      {nombre !== undefined && <small className="border-t border-border pt-1.25 text-center text-pz-76 text-muted-foreground">{nombre || '—'}</small>}
    </div>
  );
}

/**
 * Columnas a elegir de una tabla (shadcn Data Table): cada quien oculta las que no usa y se recuerda en este equipo.
 * `clave` identifica la tabla (p. ej. 'pacientes'); las columnas `fija` no se pueden ocultar (nombre, acciones).
 */
export interface ColumnaElegible { id: string; titulo: string; fija?: boolean }
const leer = (k: string): string[] | null => { try { return JSON.parse(localStorage.getItem(`ck-cols:${k}`) ?? 'null'); } catch { return null; } };
export function useColumnas(clave: string, columnas: ColumnaElegible[]) {
  const [ocultas, setOcultas] = useState<string[]>(() => leer(clave) ?? []);
  const alternar = useCallback((id: string) => setOcultas((o) => {
    const n = o.includes(id) ? o.filter((x) => x !== id) : [...o, id];
    try { localStorage.setItem(`ck-cols:${clave}`, JSON.stringify(n)); } catch { /* sin almacenamiento: solo esta sesión */ }
    return n;
  }), [clave]);
  const visible = useCallback((id: string) => !ocultas.includes(id) || !!columnas.find((c) => c.id === id)?.fija, [ocultas, columnas]);
  return { visible, alternar, ocultas, columnas };
}
export function SelectorColumnas({ c }: { c: ReturnType<typeof useColumnas> }) {
  return (
    <BotonIcono icono="columns-2" etiqueta={`Columnas${c.ocultas.length ? ` (${c.ocultas.length} ocultas)` : ''}`}
      onClick={(e) => abrirMenu(e.currentTarget, c.columnas.filter((x) => !x.fija).map((x) => ({ txt: x.titulo, ico: c.visible(x.id) ? 'square-check' : 'square', fn: () => c.alternar(x.id) })))} />
  );
}
