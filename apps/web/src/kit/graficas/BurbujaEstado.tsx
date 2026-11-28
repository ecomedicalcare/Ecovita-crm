import { useLayoutEffect, useRef, useState } from 'react';
import { Icono } from '../Icono';
import { GrupoAvatares } from '../piezas-movimiento';

/**
 * Burbuja de estado (regla de Carlos, 28-nov-2026 · docs/flujo-migracion.md §1i): tarjeta flotante oscura de alto contraste,
 * igual en claro y en oscuro, sobre la barra o celda elegida. Lleva la etiqueta, el valor, la comparación, el chip «Pico»
 * (acento del módulo), una nota opcional (día fuera de lo normal), el desglose de los 4 mayores, quiénes participaron y
 * una acción «Ver detalle». Flota arriba de la barra si cabe, si no abajo; si no cabe flotando o la gráfica es angosta
 * (< 560 px), se acomoda debajo de la gráfica, dentro de su tarjeta (nunca tapa otra tarjeta). `x` e `y` en % de la caja de la gráfica.
 */
export interface DatosBurbuja {
  etiqueta: string;
  valor: string;
  comparacion?: string;
  /** true → «Pico»; un texto → ese texto en el chip («Día pico», «Hora pico»). */
  pico?: boolean | string;
  nota?: string;
  anotacion?: string;
  desglose?: { n: string; v: number }[];
  personas?: string[];
  accion?: { texto: string; onClick: () => void };
}

export function BurbujaEstado({ d, x, y, onCerrar }: { d: DatosBurbuja; x: number; y: number; onCerrar?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ clase: string; top: string }>({ clase: '', top: `${y}%` });
  useLayoutEffect(() => {
    const el = ref.current, caja = el?.parentElement;
    if (!el || !caja) return;
    const H = caja.clientHeight, h = el.offsetHeight + 14, py = (y / 100) * H;
    if (caja.clientWidth < 560) setPos({ clase: 'is-debajo', top: 'auto' });
    else if (py >= h) setPos({ clase: '', top: `${y}%` });
    else if (H - py >= h) setPos({ clase: 'is-abajo', top: `${y}%` });
    else setPos({ clase: 'is-debajo', top: 'auto' }); // no cabe flotando: va debajo de la gráfica, dentro de su tarjeta
  }, [x, y, d.etiqueta]);

  const desglose = (d.desglose ?? []).slice(0, 4);
  const max = Math.max(1, ...desglose.map((r) => r.v));
  const lado = pos.clase === 'is-fija' ? `is-fija ${x > 50 ? 'is-lado-izq' : ''}` : `${x > 70 ? 'is-der' : x < 30 ? 'is-izq' : ''} ${pos.clase}`;
  return (
    <div ref={ref} className={`ck-burb ${lado}`} role="status" aria-live="polite"
      style={pos.clase === 'is-debajo' ? undefined : { left: `${x}%`, top: pos.top }}>
      <div className="ck-burb__cab">
        <span className="ck-burb__etq">{d.etiqueta}</span>
        {d.pico && <span className="ck-burb__pico"><Icono n="flame" /> {typeof d.pico === 'string' ? d.pico : 'Pico'}</span>}
        {onCerrar && <button type="button" className="ck-burb__x" aria-label="Cerrar la burbuja" onClick={onCerrar}><Icono n="x" /></button>}
      </div>
      <div className="ck-burb__val">
        <b>{d.valor}</b>
        {d.comparacion && <span>{d.comparacion}</span>}
      </div>
      {d.nota && <p className="ck-burb__nota"><Icono n="sparkles" /> {d.nota}</p>}
      {d.anotacion && <p className="ck-burb__nota is-anot"><Icono n="calendar" /> {d.anotacion}</p>}
      {!!desglose.length && (
        <ul className="ck-burb__des">
          {desglose.map((r) => (
            <li key={r.n}><span>{r.n}</span><i style={{ ['--w' as string]: (r.v / max).toFixed(2) }} aria-hidden="true" /><b>{r.v}</b></li>
          ))}
        </ul>
      )}
      {(!!d.personas?.length || d.accion) && (
        <div className="ck-burb__pie">
          {!!d.personas?.length && <GrupoAvatares personas={d.personas.map((nombre) => ({ nombre }))} max={3} tamano={24} />}
          {d.accion && <button type="button" className="ck-burb__acc" onClick={d.accion.onClick}>{d.accion.texto} <Icono n="arrow-right" /></button>}
        </div>
      )}
    </div>
  );
}
