import { useCallback, useEffect, useRef, useState } from 'react';
import { Icono } from '@/kit';
import { PAPEL_MM, type FormatoCierre } from './recibo';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Vista previa del recibo de cierre: el papel al tamaño real (ticket 58/80 mm, media carta, carta) escalado para caber,
 * con el borde de abajo perforado como el CRM (máscara, para que el papel recortado no lo pierda). Al imprimir, el sello
 * «VALIDADO» cae en su espacio bajo el TOTAL (dentro del recibo, así sale igual en papel): la vista lo lleva a la vista.
 * La escala se mide cuando la caja de verdad tiene ancho (al abrir el modal, mientras entra, mide 0: antes el papel
 * quedaba en blanco hasta tocar «Ticket»).
 */
const MM = 3.7795;

export function Previa({ doc, formato, anchoTicket, clave, sellado }: { doc: string; formato: FormatoCierre; anchoTicket: number; clave: string; sellado: boolean }) {
  const mm = formato === 'ticket' ? anchoTicket : PAPEL_MM[formato];
  const px = mm * MM + (formato === 'ticket' ? 12 : 0); // el ticket con un margen para la barra: sin scroll horizontal
  const [esc, setEsc] = useState(1);
  const obs = useRef<ResizeObserver | null>(null);
  const caja = useCallback((el: HTMLDivElement | null) => {
    obs.current?.disconnect(); obs.current = null;
    if (!el) return;
    const medir = () => { const w = el.clientWidth; if (w > 40) setEsc(Math.max(0.2, Math.min(1, (w - 24) / px))); };
    medir();
    obs.current = new ResizeObserver(medir); obs.current.observe(el);
  }, [px]);
  useEffect(() => () => obs.current?.disconnect(), []);
  return (
    <div className="ag-cz__prev" ref={caja}>
      <p className="ag-cz__prev-t"><Icono n="eye" /> Vista previa · {formato === 'carta' ? 'carta (8½ × 11)' : formato === 'media' ? 'media carta (5½ × 8½)' : `ticket ${anchoTicket} mm`}</p>
      <div className={`ag-cz__papel is-${formato}${sellado ? ' is-sellado' : ''}`} key={clave + formato}
        style={{ ['--papel' as string]: formato === 'ticket' ? `calc(${mm}mm + 12px)` : `${mm}mm`, ['--esc' as string]: esc, ['--alto' as string]: formato === 'ticket' ? 'auto' : `${formato === 'carta' ? 279.4 : 215.9}mm` }}>
        {doc ? <iframe title="Vista previa del recibo de cierre" srcDoc={doc}
          onLoad={(e) => { if (sellado) e.currentTarget.contentDocument?.querySelector('.rc-sello')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }} />
          : <div className="eco-esqueleto"><i /><i /></div>}
      </div>
    </div>
  );
}
