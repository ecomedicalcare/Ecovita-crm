import { useRef, useState, type ReactNode } from 'react';
import type { TotalesVenta } from '@ecovita/shared';
import { BotonIcono, Icono, useFlip } from '@/kit';
import { Cifras, fmt } from './Cifras';
import type { LineaPos } from './api';

/**
 * Recibo en vivo (estilo «Encargo»): cada servicio entra con un resorte y las demás líneas se reacomodan (FLIP); los
 * importes ruedan cifra a cifra. Deslizar una línea a la izquierda la quita (con «Deshacer» en el aviso); tocarla abre
 * su edición. Arriba van el cliente y los datos del comprobante (`cabeza`); abajo, los totales y el botón de cobrar (`pie`).
 */
const UMBRAL = 90;

function Linea({ l, total, onCantidad, onQuitar, onEditar }: { l: LineaPos; total: number; onCantidad: (n: number) => void; onQuitar: () => void; onEditar: () => void }) {
  const [dx, setDx] = useState(0), ini = useRef<{ x: number; y: number; libre: boolean } | null>(null);
  const fin = () => { const d = dx; ini.current = null; if (d < -UMBRAL) onQuitar(); else setDx(0); };
  return (
    <li className="pos-lin" data-flip={l.k} style={{ ['--dx' as string]: `${dx}px` }}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') ini.current = { x: e.clientX, y: e.clientY, libre: false }; }}
      onPointerMove={(e) => {
        const s = ini.current; if (!s) return;
        const mx = e.clientX - s.x;
        if (!s.libre && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(e.clientY - s.y)) s.libre = true;
        if (s.libre) setDx(Math.min(0, mx));
      }}
      onPointerUp={fin} onPointerCancel={() => { ini.current = null; setDx(0); }}>
      <span className="pos-lin__fondo" aria-hidden="true"><Icono n="trash-2" /> Quitar</span>
      <div className={`pos-lin__c${dx ? ' is-arrastra' : ''}`}>
        <button type="button" className="pos-lin__t" onClick={onEditar} aria-label={`Editar ${l.item.nombre}`}>
          <b>{l.item.nombre}</b>
          <small>{l.cantidad % 1 ? l.cantidad.toFixed(2) : l.cantidad} × RD$ {fmt(l.precio)}{l.descuento_pct > 0 ? ` · −${l.descuento_pct}%` : ''}{l.item.itbis > 0 ? ` · ITBIS ${l.item.itbis}%` : ''}</small>
        </button>
        <div className="pos-lin__cant" role="group" aria-label={`Cantidad de ${l.item.nombre}`}>
          <BotonIcono icono="minus" etiqueta="Una menos" onClick={() => (l.cantidad > 1 ? onCantidad(l.cantidad - 1) : onQuitar())} />
          <output aria-live="polite">{l.cantidad % 1 ? l.cantidad.toFixed(2) : l.cantidad}</output>
          <BotonIcono icono="plus" etiqueta="Una más" onClick={() => onCantidad(l.cantidad + 1)} />
        </div>
        <Cifras valor={total} prefijo="" className="pos-lin__tot" />
      </div>
    </li>
  );
}

export function Recibo({ lineas, totales, totalDe, cabeza, pie, onCantidad, onQuitar, onEditar }: {
  lineas: LineaPos[]; totales: TotalesVenta; totalDe: (k: string) => number; cabeza: ReactNode; pie: ReactNode;
  onCantidad: (k: string, n: number) => void; onQuitar: (k: string) => void; onEditar: (k: string) => void;
}) {
  const lista = useRef<HTMLOListElement>(null);
  useFlip(lista, lineas.map((l) => l.k).join());
  const piezas = lineas.reduce((s, l) => s + l.cantidad, 0);
  return (
    <aside className="pos-rec" aria-label="Recibo de la venta">
      <div className="pos-rec__hoja">
        {cabeza}
        {!lineas.length ? <p className="pos-rec__vacio"><Icono n="hand" /> Toca un servicio del catálogo para agregarlo.</p> : (
          <ol ref={lista} className="pos-rec__lineas" aria-label={`${lineas.length} servicios en el recibo`}>
            {lineas.map((l) => <Linea key={l.k} l={l} total={totalDe(l.k)} onCantidad={(n) => onCantidad(l.k, n)} onQuitar={() => onQuitar(l.k)} onEditar={() => onEditar(l.k)} />)}
          </ol>
        )}
        <dl className="pos-rec__tot">
          <div><dt>Subtotal <small>· {piezas % 1 ? piezas.toFixed(2) : piezas} {piezas === 1 ? 'pieza' : 'piezas'}</small></dt><dd><Cifras valor={totales.subtotal} prefijo="" /></dd></div>
          {totales.descuento > 0 && <div><dt>Descuento</dt><dd>− <Cifras valor={totales.descuento} prefijo="" /></dd></div>}
          {totales.porTasa.filter((x) => x.tasa > 0).map((x) => <div key={x.tasa}><dt>ITBIS {x.tasa}%</dt><dd><Cifras valor={x.impuesto} prefijo="" /></dd></div>)}
          <div className="pos-rec__total"><dt>Total</dt><dd><Cifras valor={totales.total} /></dd></div>
        </dl>
      </div>
      {pie}
    </aside>
  );
}
