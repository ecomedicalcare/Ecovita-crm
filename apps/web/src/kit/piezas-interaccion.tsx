import { useCallback, useState, type MouseEvent } from 'react';
import { Boton, BotonIcono } from './Boton';
import { Icono } from './Icono';
import { abrirMenu } from './Menu';
import { usePad } from './usePad';

/**
 * Piezas de interacción elegidas por Carlos en la galería (22-nov-2026): Dock (accesos rápidos), PadFirma (la firma de
 * Médico-legales hecha pieza del kit) y columnas a elegir para las tablas (useColumnas + SelectorColumnas).
 */

/** Barra tipo «dock» (Magic UI): accesos que crecen cerca del puntero; en táctil quedan fijos y grandes. */
export interface AccesoDock { id: string; icono: string; etiqueta: string; onClick: () => void; aviso?: number }
export function Dock({ accesos, etiqueta = 'Accesos rápidos' }: { accesos: AccesoDock[]; etiqueta?: string }) {
  const [x, setX] = useState<number | null>(null);
  const mover = (e: MouseEvent<HTMLElement>) => { if (window.matchMedia?.('(pointer: fine)').matches) setX(e.clientX); };
  return (
    <nav className="ck-dock" aria-label={etiqueta} onMouseMove={mover} onMouseLeave={() => setX(null)}>
      {accesos.map((a) => (
        <button key={a.id} type="button" className="ck-dock__b" aria-label={a.etiqueta} title={a.etiqueta} onClick={a.onClick}
          ref={(el) => {
            if (!el) return;
            const r = el.getBoundingClientRect(), d = x === null ? 999 : Math.abs(x - (r.left + r.width / 2));
            el.style.setProperty('--dk', String(Math.max(1, 1.45 - d / 160)));
          }}>
          <Icono n={a.icono} />{!!a.aviso && <span className="ck-dock__n">{a.aviso > 99 ? '99+' : a.aviso}</span>}
          <span className="ck-dock__t" aria-hidden="true">{a.etiqueta}</span>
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
    <div className="ck-firma">
      <div className="ck-firma__cab"><span><Icono n="signature" /> {titulo}</span>
        {!pad.vacio && <Boton variante="ghost" tamano="sm" icono="eraser" onClick={() => { pad.limpiar(); onCambio?.(''); }}>Borrar</Boton>}</div>
      <div className="ck-firma__lienzo"><canvas ref={pad.ref} aria-label={`Firma: ${titulo}`} />{pad.vacio && <span className="ck-firma__ph">Firme aquí</span>}</div>
      {nombre !== undefined && <small className="ck-firma__n">{nombre || '—'}</small>}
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
