import { useLayoutEffect, useRef, useState } from 'react';
import { GrupoAvatares, Icono } from '@/kit';

/**
 * Boceto de BurbujaEstado (dash-1 la sube al kit). Tarjeta flotante oscura de alto contraste, igual en claro y en oscuro:
 * etiqueta, valor, comparación, chip «Pico», desglose de los 4 mayores, quiénes participaron y la acción «Ver detalle».
 * Se posiciona en % dentro de la gráfica (x de 0 a 100) y se voltea hacia abajo si no cabe arriba.
 */
export interface DatosBurbuja {
  etiqueta: string;
  valor: string;
  comparacion: string;
  pico?: boolean | string;
  fuera?: string;
  desglose?: { n: string; v: number }[];
  equipo?: string[];
  accion?: string;
}

export function Burbuja({ d, x, y, onCerrar }: { d: DatosBurbuja; x: number; y: number; onCerrar?: () => void }) {
  const max = Math.max(1, ...(d.desglose ?? []).map((r) => r.v));
  // Arriba de la barra si cabe; si no, debajo; si tampoco, pegada al borde de arriba de la gráfica (nunca tapa la
  // cabecera de la tarjeta ni se sale de ella).
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ clase: string; top: string }>({ clase: '', top: `${y}%` });
  useLayoutEffect(() => {
    const el = ref.current, caja = el?.parentElement;
    if (!el || !caja) return;
    const H = caja.clientHeight, h = el.offsetHeight + 14, py = (y / 100) * H;
    if (caja.clientWidth < 560) setPos({ clase: 'is-debajo', top: 'auto' });
    else if (py >= h) setPos({ clase: '', top: `${y}%` });
    else if (H - py >= h) setPos({ clase: 'is-abajo', top: `${y}%` });
    else setPos({ clase: 'is-fija', top: '0px' });
  }, [x, y, d.etiqueta]);
  const lado = `${x > 70 ? 'is-der' : x < 30 ? 'is-izq' : ''} ${pos.clase}`;
  return (
    <div ref={ref} className={`bd-burb ${lado}`} role="status" style={pos.clase === 'is-debajo' ? undefined : { left: `${x}%`, top: pos.top }}>
      <div className="bd-burb__cab">
        <span className="bd-burb__etq">{d.etiqueta}</span>
        {d.pico && <span className="bd-burb__pico"><Icono n="flame" /> {typeof d.pico === 'string' ? d.pico : 'Día pico'}</span>}
        {onCerrar && (
          <button type="button" className="bd-burb__x" aria-label="Cerrar la burbuja" onClick={onCerrar}><Icono n="x" /></button>
        )}
      </div>
      <div className="bd-burb__val">
        <b>{d.valor}</b>
        <span>{d.comparacion}</span>
      </div>
      {d.fuera && <p className="bd-burb__fuera"><Icono n="sparkles" /> {d.fuera}</p>}
      {!!d.desglose?.length && (
        <ul className="bd-burb__des">
          {d.desglose.map((r) => (
            <li key={r.n}>
              <span>{r.n}</span>
              <i style={{ ['--w' as string]: (r.v / max).toFixed(2) }} aria-hidden="true" />
              <b>{r.v}</b>
            </li>
          ))}
        </ul>
      )}
      {(d.equipo?.length || d.accion) && (
        <div className="bd-burb__pie">
          {!!d.equipo?.length && <GrupoAvatares personas={d.equipo.map((nombre) => ({ nombre }))} max={3} tamano={24} />}
          {d.accion && <button type="button" className="bd-burb__acc">{d.accion} <Icono n="arrow-right" /></button>}
        </div>
      )}
    </div>
  );
}
