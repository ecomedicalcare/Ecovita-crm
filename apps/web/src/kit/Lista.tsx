import type { CSSProperties, ReactNode, Ref } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

/**
 * Piezas de la lista de Órdenes (Parte B, M1 de Nómina, 23-dic-2026): para que los módulos no escriban las clases `ck-*`
 * de la tabla a mano. Por dentro siguen las clases del kit (mismo aspecto); `tw-fin` las pasa a Tailwind en un solo lugar.
 *   <Lista><BarraLista>…filtros…</BarraLista><Tabla …><Fila>…</Fila></Tabla></Lista>
 */
export function Lista({ clase, etiqueta, plana, children }: {
  clase?: string; etiqueta?: string;
  /** Dentro de una tarjeta: la misma tabla sin su propia caja (sin cajas dentro de cajas, auditoría de Configuración del 31-dic-2026). */
  plana?: boolean; children: ReactNode;
}) {
  return <section className={cn(plana ? 'ck-lista rounded-none' : 'ck-card ck-lista', clase)} aria-label={etiqueta}>{children}</section>;
}

/** Barra de búsqueda y filtros de la lista. En el celular cada control ocupa el ancho completo (nada se corta). */
export function BarraLista({ etiqueta = 'Buscar y filtrar', clase, children }: { etiqueta?: string; clase?: string; children: ReactNode }) {
  return (
    <div className={cn('ck-lista__tools max-sm:*:w-full max-sm:*:basis-full', clase)} role="search" aria-label={etiqueta}>
      {children}
    </div>
  );
}

/** Campo de búsqueda con su lupa. `refEntrada` deja a la página enfocarlo. */
export function Buscador({ valor, onCambiar, placeholder, etiqueta, clase, id, tecla, refEntrada, titulo }: {
  valor: string; onCambiar: (v: string) => void; placeholder: string; etiqueta: string; clase?: string;
  id?: string;
  /** Tecla que enfoca la búsqueda («/»): se muestra al final del campo; el atajo lo pone la página. */
  tecla?: string;
  refEntrada?: Ref<HTMLInputElement>; titulo?: string;
}) {
  return (
    <label className={cn('ck-search min-w-0 flex-1 basis-56', clase)}>
      <Icono n="search" />
      <input ref={refEntrada} id={id} type="search" className="ck-input" placeholder={placeholder} value={valor} onChange={(e) => onCambiar(e.target.value)}
        aria-label={etiqueta} aria-keyshortcuts={tecla} title={titulo} autoComplete="off" />
      {tecla && <span className="ck-kbd max-sm:hidden" aria-hidden="true">{tecla}</span>}
    </label>
  );
}

/** Caja de búsqueda con la lupa para un campo propio (un Autocompletar): el mismo aspecto que `Buscador`. */
export function CajaBusqueda({ clase, icono = 'search', children }: { clase?: string; /** Otro ícono, o una bandera. */ icono?: ReactNode; children: ReactNode }) {
  return <div className={cn('ck-search relative', clase)}>
    {typeof icono === 'string' ? <Icono n={icono} /> : <span className="pointer-events-none absolute top-1/2 left-3 z-1 flex -translate-y-1/2">{icono}</span>}{children}</div>;
}

/** Barra de la lista sin búsqueda: título y botones (Nuevo, Exportar…). */
export function BarraHerramientas({ clase, children }: { clase?: string; children: ReactNode }) {
  return <div className={cn('ck-lista__tools', clase)}>{children}</div>;
}

/** Celda principal de solo texto: nombre en negrita y, debajo, el detalle en pequeño. */
export function CeldaTitulo({ clase, children }: { clase?: string; children: ReactNode }) {
  return <div className={cn('ck-fila__main ck-fila__t', clase)} role="cell">{children}</div>;
}

export function Fila({ clase, marcada, color, onAbrir, titulo, datos, children }: {
  clase?: string;
  /** Ayuda al pasar el mouse (p. ej. «arrastra para cambiar el código»). */
  titulo?: string;
  /** Atributos `data-*` que usa la página (arrastre, animación FLIP). */
  datos?: Record<`data-${string}`, string | number | undefined>;
  /** Elegida en la selección múltiple. */
  marcada?: boolean;
  /** Color del estado: la franja fina del borde izquierdo. */
  color?: string;
  /** Clic en cualquier parte de la fila que no sea un control (para teclado, la misma acción va en un botón de la fila). */
  onAbrir?: () => void;
  children: ReactNode;
}) {
  return (
    <div role="row" aria-selected={marcada} title={titulo} {...datos} className={cn('ck-fila', onAbrir && 'is-click', marcada && 'is-sel', clase)}
      style={color ? ({ '--k': color } as CSSProperties) : undefined}
      onClick={onAbrir && ((e) => { if (!(e.target as HTMLElement).closest('a, button, input, label')) onAbrir(); })}>{children}</div>
  );
}

/** Celda principal: iniciales o ícono, el nombre (botón que abre el registro) y una línea de datos debajo o al lado. */
export function CeldaPrincipal({ inicio, nombre, onAbrir, href, detalle, junto }: {
  inicio?: ReactNode; nombre: ReactNode; onAbrir?: () => void; detalle?: ReactNode;
  /** El nombre como enlace a la pantalla del registro (se puede abrir en otra pestaña). */
  href?: string;
  /** Datos cortos que van en la misma línea del nombre (código, socio…), en gris pequeño. */
  junto?: ReactNode;
}) {
  const n = href ? <Link className="ck-rec__name ck-link relative inline pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-4" to={href}>{nombre}</Link> : onAbrir
    // en táctil el nombre gana 48 px de toque sin mover la fila: una capa invisible 16 px arriba y abajo (Carlos, 25 y 26-dic-2026)
    ? <button type="button" className="ck-rec__name ck-link relative inline text-left pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-4" onClick={onAbrir}>{nombre}</button>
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
