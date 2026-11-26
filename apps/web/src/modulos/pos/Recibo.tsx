import { useRef, type ReactNode } from 'react';
import { calcularLinea, type TotalesVenta } from '@ecovita/shared';
import { BotonIcono, CifraRueda, Icono, useFlip } from '@/kit';
import { dinero } from '../ventas/api';
import type { LineaPos } from './api';

/**
 * El recibo en vivo (estilo «Encargo»): cada servicio entra con un resorte y las líneas de abajo viajan a su lugar (FLIP);
 * importes y total ruedan cifra a cifra. Tocar una línea la edita; deslizarla a la izquierda (o el botón −) la quita,
 * y el aviso trae «Deshacer». Arriba van el cliente y las opciones de la venta (`cabeza`); abajo el total y «Cobrar».
 */
const UMBRAL = 90;

export function Recibo({ lineas, totales, cabeza, pie, onCantidad, onEditar, onQuitar }: {
  lineas: LineaPos[]; totales: TotalesVenta; cabeza: ReactNode; pie: ReactNode;
  onCantidad: (k: string, d: number) => void; onEditar: (k: string) => void; onQuitar: (k: string) => void;
}) {
  const lista = useRef<HTMLOListElement>(null), arr = useRef<{ k: string; x: number; dx: number; el: HTMLElement } | null>(null);
  useFlip(lista, lineas.map((l) => l.k).join());
  const vivas = lineas.filter((l) => !l.sale), unidades = vivas.reduce((a, l) => a + l.cantidad, 0);

  // Deslizar a la izquierda para quitar (solo el dedo o el lápiz; con mouse está el botón)
  const bajar = (k: string, e: React.PointerEvent<HTMLElement>) => { if (e.pointerType !== 'mouse') arr.current = { k, x: e.clientX, dx: 0, el: e.currentTarget }; };
  const mover = (e: React.PointerEvent) => {
    const a = arr.current;
    if (!a) return;
    a.dx = Math.min(0, e.clientX - a.x);
    a.el.style.transform = `translateX(${a.dx}px)`; a.el.style.opacity = String(1 + a.dx / 260);
  };
  const soltar = () => {
    const a = arr.current;
    arr.current = null;
    if (!a) return;
    if (a.dx < -UMBRAL) onQuitar(a.k);
    else { a.el.style.transform = ''; a.el.style.opacity = ''; }
  };

  return (
    <section className="ps-recibo" aria-label="Venta en curso">
      <div className="ps-hoja">
        {cabeza}
        <div className="ps-hoja__titulo"><span>Detalle</span><span>{vivas.length ? `${unidades} ${unidades === 1 ? 'unidad' : 'unidades'}` : ''}</span></div>
        <ol ref={lista} className="ps-lineas" aria-live="polite">
          {!vivas.length && <li className="ps-vacio"><Icono n="scan-barcode" /><b>Toca un servicio para empezar</b><small>Mantenlo pulsado para cambiar la cantidad o el precio.</small></li>}
          {lineas.map((l) => { const c = calcularLinea(l); return (
            <li key={l.k} data-flip={l.k} className={`ps-linea${l.sale ? ' is-sale' : ''}`} onPointerDown={(e) => bajar(l.k, e)} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
              <button type="button" className="ps-linea__t" onClick={() => onEditar(l.k)} aria-label={`Editar ${l.descripcion}`}>
                <b>{l.descripcion}</b>
                <small>{dinero(l.precio)}{l.descuento_pct ? ` · −${l.descuento_pct}%` : ''}{l.impuesto_tasa ? ` · ITBIS ${l.impuesto_tasa}%` : ''}</small>
              </button>
              <span className="ps-linea__cant">
                <BotonIcono icono={l.cantidad > 1 ? 'minus' : 'trash-2'} tono={l.cantidad > 1 ? undefined : 'danger'} etiqueta={l.cantidad > 1 ? `Una menos de ${l.descripcion}` : `Quitar ${l.descripcion}`}
                  onClick={() => (l.cantidad > 1 ? onCantidad(l.k, -1) : onQuitar(l.k))} />
                <CifraRueda texto={String(l.cantidad)} className="ps-linea__n" />
                <BotonIcono icono="plus" etiqueta={`Una más de ${l.descripcion}`} onClick={() => onCantidad(l.k, 1)} />
              </span>
              <CifraRueda texto={dinero(c.total)} className="ps-linea__tot" />
            </li>); })}
        </ol>
        <dl className="ps-totales">
          <div><dt>Subtotal</dt><dd><CifraRueda texto={dinero(totales.subtotal)} /></dd></div>
          {totales.descuento > 0 && <div><dt>Descuento</dt><dd><CifraRueda texto={`−${dinero(totales.descuento)}`} /></dd></div>}
          <div><dt>ITBIS</dt><dd><CifraRueda texto={dinero(totales.impuestos)} /></dd></div>
          <div className="ps-total"><dt>Total</dt><dd><CifraRueda texto={dinero(totales.total)} /></dd></div>
        </dl>
        <span className="ps-hoja__corte" aria-hidden="true" />
      </div>
      {pie}
    </section>
  );
}
