import { useEffect, useRef, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { nf, sinMovimiento } from './formato';
import { Icono } from './Icono';
import { Vacio as VacioEcognia } from '@/components/ecognia/Vacio';

/**
 * Piezas pequeñas del kit (crm-kit.js / crm-kit.css):
 * Contador (CK.countUp), Interruptor (.ck-switch), Segmentado (.ck-seg), FilasCargando (CK.skel),
 * FilaVacia (CK.vacio), FilaError (CK.errorFila) y Vacio (.ck-empty fuera de tablas).
 */

/** Número que sube animado 750 ms (easing cúbico) desde el valor anterior. */
export function Contador({ valor, decimales }: { valor: number; decimales?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previo = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const desde = previo.current;
    previo.current = valor;
    const f = (v: number) => (decimales ? nf(v, decimales) : nf(Math.round(v)));
    if (sinMovimiento() || desde === valor) {
      el.textContent = f(valor);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const paso = (ts: number) => {
      const k = Math.min(1, (ts - t0) / 750);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = f(desde + (valor - desde) * e);
      if (k < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, decimales]);
  return <span ref={ref}>{nf(0)}</span>;
}

/** Interruptor .ck-switch (checkbox accesible con pista deslizante). `medio`: «a medias» (parte de un grupo encendida). */
export function Interruptor({ etiqueta, medio, ...input }: { etiqueta?: ReactNode; medio?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="ck-switch">
      <input type="checkbox" {...input} ref={medio === undefined ? undefined : (el) => void (el && (el.indeterminate = medio))} />
      <span className="ck-switch__track" />
      {etiqueta}
    </label>
  );
}

/** Selector segmentado .ck-seg: dos o tres modos grandes con ícono, título, detalle e insignia. */
export interface OpcionSeg {
  valor: string;
  titulo: string;
  detalle?: string;
  icono?: string;
  color?: string;
  insignia?: number | string;
}
export function Segmentado({ opciones, valor, onCambiar }: { opciones: OpcionSeg[]; valor: string; onCambiar: (v: string) => void }) {
  return (
    <div className="ck-seg" role="radiogroup">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          className={`ck-seg__btn ${o.valor === valor ? 'is-active' : ''}`}
          style={o.color ? ({ '--k': o.color } as CSSProperties) : undefined}
          onClick={() => onCambiar(o.valor)}
        >
          {o.icono && (
            <span className="ck-seg__ico">
              <Icono n={o.icono} />
            </span>
          )}
          <span>
            <b>{o.titulo}</b>
            {o.detalle && <small>{o.detalle}</small>}
          </span>
          <span className="ck-seg__badge" hidden={o.insignia == null || o.insignia === '' || o.insignia === 0}>
            {o.insignia}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Filas «cargando» con brillo (CK.skel). */
export const FilasCargando = ({ columnas, filas = 5 }: { columnas: number; filas?: number }) => (
  <>
    {Array.from({ length: filas }, (_, i) => (
      <tr key={i} className="ck-skel">
        <td colSpan={columnas}>
          <div className="ck-skel__bar" />
        </td>
      </tr>
    ))}
  </>
);

/** Estado vacío (ui-3 D4): la pieza `components/ecognia/Vacio` con la forma de uso de siempre (`error`, `extra`). */
export const Vacio = ({ icono, titulo, detalle, extra, error }: { icono: string; titulo: string; detalle?: string; extra?: ReactNode; error?: boolean }) => (
  <VacioEcognia caso={error ? 'error' : 'vacio'} icono={icono} titulo={titulo} detalle={detalle} accion={extra} />
);

/** Fila de tabla con estado vacío (CK.vacio). */
export const FilaVacia = ({ columnas, ...vacio }: { columnas: number; icono: string; titulo: string; detalle?: string; extra?: ReactNode }) => (
  <tr className="ck-row--msg">
    <td colSpan={columnas}>
      <Vacio {...vacio} />
    </td>
  </tr>
);

/** Fila de error con «Reintentar» (CK.errorFila). */
export const FilaError = ({ columnas, mensaje, onReintentar }: { columnas: number; mensaje: string; onReintentar?: () => void }) => (
  <tr className="ck-row--msg">
    <td colSpan={columnas}>
      <Vacio
        error
        icono="circle-x"
        titulo="No se pudo cargar la lista"
        detalle={mensaje}
        extra={
          onReintentar && (
            <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" data-ck-retry onClick={onReintentar}>
              <Icono n="rotate-ccw" /> Reintentar
            </button>
          )
        }
      />
    </td>
  </tr>
);
