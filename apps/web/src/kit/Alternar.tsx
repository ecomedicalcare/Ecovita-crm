import { useLayoutEffect, useRef, useState } from 'react';
import { Icono } from './Icono';

/**
 * Alternar (.ck-alt): para elegir entre 2 o 3 opciones (Buscar / Crear, 12 semanas / 6 meses / 12 meses…). Es una
 * pastilla compacta del tamaño de sus opciones, con un indicador que se desliza; nunca una barra a lo ancho.
 * Regla del kit: con 2–3 opciones dentro de una tarjeta o un modal se usa Alternar; PestanasGoo es para navegar
 * entre secciones de una página o de un editor (3 o más). Teclado: flechas izquierda / derecha.
 */
export interface OpcionAlt { valor: string; etiqueta: string; icono?: string }

export function Alternar({ opciones, valor, onCambiar, etiqueta, className = '' }: { opciones: OpcionAlt[]; valor: string; onCambiar: (v: string) => void; etiqueta: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const medir = () => {
      const b = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      if (b) setInd({ x: b.offsetLeft, w: b.offsetWidth });
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [valor, opciones.length]);
  const mover = (d: number) => {
    const i = opciones.findIndex((o) => o.valor === valor);
    const j = (i + d + opciones.length) % opciones.length, o = opciones[j];
    if (!o) return;
    onCambiar(o.valor);
    // Patrón radiogroup: el foco va con la opción elegida (BTN-1 de doc-4a), para que Tab y el lector la sigan.
    ref.current?.querySelectorAll<HTMLElement>('[role="radio"]')[j]?.focus();
  };
  return (
    <div ref={ref} className={`ck-alt ${className}`} role="radiogroup" aria-label={etiqueta}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') (e.preventDefault(), mover(1)); if (e.key === 'ArrowLeft') (e.preventDefault(), mover(-1)); }}>
      {ind && <i className="ck-alt__ind" style={{ transform: `translateX(${ind.x}px)`, width: ind.w }} aria-hidden="true" />}
      {opciones.map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} tabIndex={o.valor === valor ? 0 : -1}
          className={`pointer-coarse:min-h-12 pointer-coarse:min-w-12 ${o.valor === valor ? 'is-active' : ''}`} onClick={() => onCambiar(o.valor)}>
          {o.icono && <Icono n={o.icono} />} {o.etiqueta}
        </button>
      ))}
    </div>
  );
}
