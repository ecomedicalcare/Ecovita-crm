import { startTransition, useLayoutEffect, useOptimistic, useRef, useState } from 'react';
import { Icono } from './Icono';

/**
 * Alternar (.ck-alt): para elegir entre 2 o 3 opciones (Buscar / Crear, 12 semanas / 6 meses / 12 meses…). Es una
 * pastilla compacta del tamaño de sus opciones, con un indicador que se desliza; nunca una barra a lo ancho.
 * Regla del kit: con 2–3 opciones dentro de una tarjeta o un modal se usa Alternar; PestanasGoo es para navegar
 * entre secciones de una página o de un editor (3 o más). Teclado: flechas izquierda / derecha.
 */
export interface OpcionAlt { valor: string; etiqueta: string; icono?: string }

export function Alternar({ opciones, valor: valorProp, onCambiar, etiqueta, className = '', deshabilitado }: { opciones: OpcionAlt[]; valor: string; deshabilitado?: boolean; onCambiar: (v: string) => void; etiqueta: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Respuesta inmediata (mov-8, T2): la opción y el indicador cambian al tocar; lo que pinta la pantalla viene detrás,
  // como transición, sin congelar el toque (MOT-1: en Pacientes tardaba 1,2 s a CPU 4×)
  const [valor, ponerValor] = useOptimistic(valorProp);
  const cambiar = (v: string) => startTransition(() => { ponerValor(v); onCambiar(v); });
  const [ind, setInd] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const medir = () => {
      const b = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      setInd(b ? { x: b.offsetLeft, w: b.offsetWidth } : null);
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  // También al cambiar un nombre: «Receta (Tx) · 2» crece y el indicador se quedaba corto
  }, [valor, opciones.map((o) => o.etiqueta).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (j: number) => {
    const o = opciones[j];
    if (!o) return;
    cambiar(o.valor);
    // Patrón radiogroup: el foco va con la opción elegida (BTN-1 de doc-4a), para que Tab y el lector la sigan.
    ref.current?.querySelectorAll<HTMLElement>('[role="radio"]')[j]?.focus();
  };
  const elegida = opciones.findIndex((o) => o.valor === valor);
  const mover = (d: number) => ir((Math.max(0, elegida) + d + opciones.length) % opciones.length);
  // Teclado del patrón radiogroup (WAI-ARIA): flechas a los lados, Inicio y Fin a la primera y la última (BTN-001)
  const TECLAS: Record<string, () => void> = { ArrowRight: () => mover(1), ArrowLeft: () => mover(-1), Home: () => ir(0), End: () => ir(opciones.length - 1) };
  return (
    <div ref={ref} className={`ck-alt ${className}`} role="radiogroup" aria-label={etiqueta}
      onKeyDown={(e) => { const t = TECLAS[e.key]; if (t) (e.preventDefault(), t()); }}>
      {ind && <i className="ck-alt__ind" style={{ transform: `translateX(${ind.x}px)`, width: ind.w }} aria-hidden="true" />}
      {opciones.map((o, i) => (
        <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} disabled={deshabilitado}
          // Sin nada elegido, Tab llega a la primera (si no, el teclado no podía entrar)
          tabIndex={i === Math.max(0, elegida) ? 0 : -1}
          className={`pointer-coarse:min-h-12 pointer-coarse:min-w-12 xxs:px-2 ${o.valor === valor ? 'is-active' : ''}`} onClick={() => cambiar(o.valor)}>
          {o.icono && <Icono n={o.icono} />} {o.etiqueta}
        </button>
      ))}
    </div>
  );
}
