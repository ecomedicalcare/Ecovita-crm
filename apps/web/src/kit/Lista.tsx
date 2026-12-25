import type { CSSProperties, ReactNode, Ref } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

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

/** Campo de búsqueda con su lupa. Con `atajo` muestra la tecla que lo enfoca (la pantalla la escucha y usa `refEntrada`). */
export function Buscador({ valor, onCambiar, placeholder, etiqueta, clase, refEntrada, atajo, titulo }: {
  valor: string; onCambiar: (v: string) => void; placeholder: string; etiqueta: string; clase?: string;
  refEntrada?: Ref<HTMLInputElement>; atajo?: string; titulo?: string;
}) {
  return (
    <label className={cn('ck-search min-w-0 flex-1 basis-56', clase)}>
      <Icono n="search" />
      <input ref={refEntrada} type="search" className="ck-input" placeholder={placeholder} value={valor} onChange={(e) => onCambiar(e.target.value)}
        aria-label={etiqueta} title={titulo} autoComplete="off" />
      {atajo && <span className="ck-kbd max-sm:hidden" aria-hidden="true">{atajo}</span>}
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

/** Fila de la `Tabla` (en el celular pasa a tarjeta). `elegida` la marca como seleccionada; `color` pinta su franja. */
export function Fila({ clase, elegida, color, children }: { clase?: string; elegida?: boolean; color?: string; children: ReactNode }) {
  return <div role="row" className={cn('ck-fila', elegida && 'is-sel', clase)} style={color ? ({ '--k': color } as CSSProperties) : undefined}>{children}</div>;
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
