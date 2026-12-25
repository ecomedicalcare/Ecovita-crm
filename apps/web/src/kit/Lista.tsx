import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';
import { hayCapaAbierta } from './Modal';

/**
 * Piezas de la lista de Órdenes (Parte B, M1 de Nómina, 23-dic-2026): para que los módulos no escriban las clases `ck-*`
 * de la tabla a mano. Por dentro siguen las clases del kit (mismo aspecto); `tw-fin` las pasa a Tailwind en un solo lugar.
 *   <Lista><BarraLista>…filtros…</BarraLista><Tabla …><Fila>…</Fila></Tabla></Lista>
 */
export function Lista({ clase, etiqueta, children }: { clase?: string; etiqueta?: string; children: ReactNode }) {
  return <section className={cn('ck-card ck-lista', clase)} aria-label={etiqueta}>{children}</section>;
}

/** Barra de búsqueda y filtros de la lista. En el celular cada control ocupa el ancho completo (nada se corta). */
export function BarraLista({ etiqueta = 'Buscar y filtrar', clase, children }: { etiqueta?: string; clase?: string; children: ReactNode }) {
  return (
    <div className={cn('ck-lista__tools max-sm:*:w-full max-sm:*:basis-full', clase)} role="search" aria-label={etiqueta}>
      {children}
    </div>
  );
}

/** Campo de búsqueda con su lupa. Con `atajo`, la tecla «/» lleva el foco al campo y se muestra a la derecha. */
export function Buscador({ valor, onCambiar, placeholder, etiqueta, clase, atajo }: {
  valor: string; onCambiar: (v: string) => void; placeholder: string; etiqueta: string; clase?: string; atajo?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!atajo) return;
    const alPulsar = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      // Escribiendo en otro campo o con una ventana abierta, «/» es solo una letra
      if (e.key !== '/' || e.ctrlKey || e.metaKey || a?.isContentEditable || /input|textarea|select/i.test(a?.tagName ?? '') || hayCapaAbierta()) return;
      e.preventDefault();
      ref.current?.focus();
    };
    document.addEventListener('keydown', alPulsar);
    return () => document.removeEventListener('keydown', alPulsar);
  }, [atajo]);
  return (
    <label className={cn('ck-search min-w-0 flex-1 basis-56', clase)}>
      <Icono n="search" />
      <input ref={ref} type="search" className="ck-input" placeholder={placeholder} value={valor} onChange={(e) => onCambiar(e.target.value)}
        aria-label={etiqueta} aria-keyshortcuts={atajo ? '/' : undefined} autoComplete="off" />
      {atajo && <span className="ck-kbd max-md:hidden" aria-hidden="true">/</span>}
    </label>
  );
}

/** Caja de búsqueda con la lupa para un campo propio (un Autocompletar): el mismo aspecto que `Buscador`. */
export function CajaBusqueda({ clase, children }: { clase?: string; children: ReactNode }) {
  return <div className={cn('ck-search relative', clase)}><Icono n="search" />{children}</div>;
}

/** Barra de la lista sin búsqueda: título y botones (Nuevo, Exportar…). */
export function BarraHerramientas({ clase, children }: { clase?: string; children: ReactNode }) {
  return <div className={cn('ck-lista__tools', clase)}>{children}</div>;
}

/** Celda principal de solo texto: nombre en negrita y, debajo, el detalle en pequeño. */
export function CeldaTitulo({ clase, children }: { clase?: string; children: ReactNode }) {
  return <div className={cn('ck-fila__main ck-fila__t', clase)} role="cell">{children}</div>;
}

/** Fila de la `Tabla` (en el celular pasa a tarjeta). `color` pinta la marca de la izquierda; `elegida`, su fondo. */
export function Fila({ clase, color, elegida, indice, children }: {
  clase?: string; color?: string; elegida?: boolean; /** Lugar en la lista: escalona la entrada. */ indice?: number; children: ReactNode;
}) {
  const estilo = color || indice !== undefined ? ({ '--k': color, '--i': indice } as CSSProperties) : undefined;
  return <div role="row" className={cn('ck-fila', elegida && 'is-sel', clase)} style={estilo}>{children}</div>;
}

/** Celda principal: iniciales o ícono, el nombre (botón que abre el registro) y una línea de datos debajo o al lado. */
export function CeldaPrincipal({ inicio, nombre, onAbrir, detalle, junto }: {
  inicio?: ReactNode; nombre: ReactNode; onAbrir?: () => void; detalle?: ReactNode;
  /** Datos cortos que van en la misma línea del nombre (código, socio…), en gris pequeño. */
  junto?: ReactNode;
}) {
  const n = onAbrir
    ? <button type="button" className="ck-rec__name ck-link inline text-left" onClick={onAbrir}>{nombre}</button>
    : <span className="ck-rec__name inline">{nombre}</span>;
  return (
    <div className="ck-fila__main ck-rec" role="cell">
      {inicio}
      <div className="ck-rec__t">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">{n}{junto}</div>
        {detalle && <span className="ck-rec__sub">{detalle}</span>}
      </div>
    </div>
  );
}

/** Columna «Acciones» de la fila. */
export function CeldaAcciones({ children }: { children: ReactNode }) {
  return <div className="ck-fila__acts" role="cell">{children}</div>;
}
