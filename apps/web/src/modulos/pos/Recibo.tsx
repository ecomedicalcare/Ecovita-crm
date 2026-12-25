import { useRef, useState, type ReactNode } from 'react';
import type { TotalesVenta } from '@ecovita/shared';
import { BotonIcono, Icono, useFlip } from '@/kit';
import { cn } from '@/lib/utils';
import { FOCO } from '@/components/ecognia/tonos';
import { Cifras, fmt } from './Cifras';
import type { LineaPos } from './api';

/**
 * Recibo en vivo (estilo «Encargo»): cada servicio entra con un resorte y las demás líneas se reacomodan (FLIP); los
 * importes ruedan cifra a cifra. Deslizar una línea a la izquierda la quita (con «Deshacer» en el aviso); tocarla abre
 * su edición. Arriba van el cliente y los datos del comprobante (`cabeza`); abajo, los totales y el botón de cobrar (`pie`).
 */
const UMBRAL = 90;

function Linea({ l, total, bloqueado, onCantidad, onQuitar, onEditar }: { l: LineaPos; total: number; bloqueado: boolean; onCantidad: (n: number) => void; onQuitar: () => void; onEditar: () => void }) {
  const [dx, setDx] = useState(0), ini = useRef<{ x: number; y: number; libre: boolean } | null>(null);
  const fin = () => { const d = dx; ini.current = null; if (d < -UMBRAL) onQuitar(); else setDx(0); };
  return (
    <li className="relative touch-pan-y overflow-hidden border-b border-dashed border-border animable:animate-pos-entra" data-flip={l.k} style={{ ['--dx' as string]: `${dx}px` }}
      onPointerDown={(e) => { if (!bloqueado && e.pointerType !== 'mouse') ini.current = { x: e.clientX, y: e.clientY, libre: false }; }}
      onPointerMove={(e) => {
        const s = ini.current; if (!s) return;
        const mx = e.clientX - s.x;
        if (!s.libre && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(e.clientY - s.y)) s.libre = true;
        if (s.libre) setDx(Math.min(0, mx));
      }}
      onPointerUp={fin} onPointerCancel={() => { ini.current = null; setDx(0); }}>
      <span className="absolute inset-0 flex items-center justify-end gap-2 bg-destructive pr-4 font-bold text-white" aria-hidden="true"><Icono n="trash-2" /> Quitar</span>
      <div className={cn('relative grid grid-cols-pos-linea items-center gap-2 bg-card py-2 pos-deslizar max-xs:grid-cols-vt-par', !dx && 'transition-transform duration-300 ease-suave motion-reduce:transition-none')}>
        <button type="button" className={cn('flex min-w-0 cursor-pointer flex-col gap-1 rounded-sm disabled:cursor-default border-0 bg-transparent p-2 text-left text-inherit', FOCO)} onClick={onEditar} disabled={bloqueado} aria-label={`Editar ${l.item.nombre}`}>
          <b className="wrap-anywhere">{l.item.nombre}</b>
          <small className="text-muted-foreground tabular-nums">{l.cantidad % 1 ? l.cantidad.toFixed(2) : l.cantidad} × RD$ {fmt(l.precio)}{l.descuento_pct > 0 ? ` · −${l.descuento_pct}%` : ''}{l.item.itbis > 0 ? ` · ITBIS ${l.item.itbis}%` : ''}</small>
        </button>
        <div className="flex items-center gap-1" role="group" aria-label={`Cantidad de ${l.item.nombre}`}>
          <BotonIcono icono="minus" etiqueta="Una menos" disabled={bloqueado} onClick={() => (l.cantidad > 1 ? onCantidad(l.cantidad - 1) : onQuitar())} />
          <output aria-live="polite" className="min-w-7 text-center font-bold tabular-nums">{l.cantidad % 1 ? l.cantidad.toFixed(2) : l.cantidad}</output>
          <BotonIcono icono="plus" etiqueta="Una más" disabled={bloqueado} onClick={() => onCantidad(l.cantidad + 1)} />
        </div>
        <Cifras valor={total} prefijo="" className="min-w-22 justify-end font-bold max-xs:col-span-full" />
      </div>
    </li>
  );
}

export function Recibo({ lineas, totales, totalDe, cabeza, pie, ver, bloqueado = false, onCantidad, onQuitar, onEditar }: {
  /** En el celular el recibo va en lugar del catálogo: se ve solo cuando lo eligen en la barra de abajo. */
  ver: boolean; /** Venta ya emitida: el recibo queda como se cobró (BTN-001). */ bloqueado?: boolean; lineas: LineaPos[]; totales: TotalesVenta; totalDe: (k: string) => number; cabeza: ReactNode; pie: ReactNode;
  onCantidad: (k: string, n: number) => void; onQuitar: (k: string) => void; onEditar: (k: string) => void;
}) {
  const lista = useRef<HTMLOListElement>(null);
  useFlip(lista, lineas.map((l) => l.k).join());
  const piezas = lineas.reduce((s, l) => s + l.cantidad, 0);
  return (
    <aside className={cn('flex min-w-0 flex-col gap-4 md:sticky md:top-4 md:pos-recibo-alto md:self-start', !ver && 'max-md:hidden')} aria-label="Recibo de la venta">
      <div className="scroll-oculto flex min-h-0 flex-col overflow-auto rounded-2xl border border-border bg-card p-6 shadow-elev-1 max-sm:p-4">
        {cabeza}
        {!lineas.length ? <p className="m-0 flex items-center justify-center gap-2 px-2 py-8 text-center text-muted-foreground"><Icono n="hand" /> Toca un servicio del catálogo para agregarlo.</p> : (
          <ol ref={lista} className="m-0 mt-2 list-none border-t border-dashed border-border p-0" aria-label={`${lineas.length} servicios en el recibo`}>
            {lineas.map((l) => <Linea key={l.k} l={l} bloqueado={bloqueado} total={totalDe(l.k)} onCantidad={(n) => onCantidad(l.k, n)} onQuitar={() => onQuitar(l.k)} onEditar={() => onEditar(l.k)} />)}
          </ol>
        )}
        <dl className="m-0 mt-4 grid gap-2 [&_dd]:m-0 [&_dd]:tabular-nums [&_dt]:text-muted-foreground [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
          <div><dt>Subtotal <small>· {piezas % 1 ? piezas.toFixed(2) : piezas} {piezas === 1 ? 'pieza' : 'piezas'}</small></dt><dd><Cifras valor={totales.subtotal} prefijo="" /></dd></div>
          {totales.descuento > 0 && <div><dt>Descuento</dt><dd>− <Cifras valor={totales.descuento} prefijo="" /></dd></div>}
          {totales.porTasa.filter((x) => x.tasa > 0).map((x) => <div key={x.tasa}><dt>ITBIS {x.tasa}%</dt><dd><Cifras valor={x.impuesto} prefijo="" /></dd></div>)}
          <div className="mt-2 border-t-2 border-foreground pt-2 text-2xl font-extrabold [&_dt]:text-foreground"><dt>Total</dt><dd><Cifras valor={totales.total} /></dd></div>
        </dl>
      </div>
      {pie}
    </aside>
  );
}
