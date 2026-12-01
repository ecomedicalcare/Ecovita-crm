import { Fragment, type RefObject } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { norm, type Opcion } from './Buscador';
import { TECLA, VENTANA_CAB } from './clases';

/**
 * Lista de resultados del buscador de la cabecera (plan CSS propio, fase B2): secciones (Recientes, Módulos,
 * Acciones…), la opción activa con el ícono relleno del acento y la pista de teclas al pie.
 */
function Marcado({ texto, q }: { texto: string; q: string }) {
  const i = q ? norm(texto).indexOf(q) : -1;
  if (i < 0) return <>{texto}</>;
  return (
    <>
      {texto.slice(0, i)}
      <mark className="rounded-xs bg-aviso/45 px-px text-inherit">{texto.slice(i, i + q.length)}</mark>
      {texto.slice(i + q.length)}
    </>
  );
}

interface Props {
  abierto: boolean;
  movil: boolean;
  texto: string;
  q: string;
  secciones: ReadonlyArray<readonly [string, Opcion[]]>;
  activo: number;
  setActivo: (i: number) => void;
  elegir: (o: Opcion) => void;
  idDe: (o: Opcion) => string;
  lista: RefObject<HTMLDivElement | null>;
}

export function Resultados({ abierto, movil, texto, q, secciones, activo, setActivo, elegir, idDe, lista }: Props) {
  const vacio = !secciones.some(([, ops]) => ops.length) && texto.trim() !== '';
  let n = -1;
  return (
    <div
      className={cn(VENTANA_CAB, 'header-search-results absolute inset-x-0 top-full z-1000 mt-2.5 max-h-115 flex-col overflow-hidden rounded-2xl', abierto ? 'flex' : 'hidden')}
      id="headerSearchResults"
    >
      <div className="hsr-list overflow-y-auto p-1.5" id="hsrList" role="listbox" ref={lista}>
        {vacio && (
          <div className="flex flex-col items-center gap-1.5 px-4 py-6 text-center text-sm text-muted-foreground [&_svg]:size-6.5 [&_svg]:opacity-60">
            <Icono n="search-x" />
            <span>
              Nada coincide con «<strong>{texto.trim()}</strong>»
            </span>
          </div>
        )}
        {secciones.map(([titulo, ops]) => (
          <Fragment key={titulo}>
            <div className="px-3 pt-2 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">{titulo}</div>
            {ops.map((o) => {
              n += 1;
              const i = n;
              const soon = o.tipo === 'mod' && !!o.m.soon;
              const peligro = o.tipo === 'accion' && !!o.a.danger;
              const activa = i === activo;
              const label = o.tipo === 'mod' ? o.m.l : o.a.label;
              return (
                <div
                  key={idDe(o)}
                  id={idDe(o)}
                  className={cn(
                    'hsr-item group relative flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-foreground pointer-coarse:p-3',
                    soon && 'opacity-70',
                    activa && 'active bg-accent',
                  )}
                  role="option"
                  aria-selected={activa}
                  tabIndex={-1}
                  onClick={() => elegir(o)}
                  onMouseMove={() => !activa && setActivo(i)}
                >
                  <div
                    className={cn(
                      'grid size-8.5 shrink-0 place-items-center rounded-lg bg-muted transition-colors duration-150 [&_svg]:size-4.25',
                      peligro ? 'text-destructive-texto' : 'text-primary dark:text-primary-claro',
                      activa && (peligro ? 'bg-destructive text-destructive-foreground' : 'bg-primary text-primary-foreground dark:text-primary-foreground'),
                    )}
                  >
                    <Icono n={o.tipo === 'mod' ? o.m.i : o.a.icon} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">
                      <Marcado texto={label} q={q} />
                    </div>
                    <div className="mt-px text-xs text-muted-foreground">{o.tipo === 'accion' ? 'Acción' : soon ? `En desarrollo · ${o.m.g}` : o.m.g}</div>
                  </div>
                  {soon ? (
                    <span className="shrink-0 rounded-full border border-aviso/40 bg-aviso/15 px-2 py-0.5 text-xs font-semibold text-foreground">Próximamente</span>
                  ) : o.tipo === 'mod' ? (
                    <span className={cn('inline-flex text-muted-foreground opacity-0 transition-opacity duration-150 [&_svg]:size-4', activa && 'opacity-100')}>
                      <Icono n="corner-down-left" />
                    </span>
                  ) : null}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className={cn('flex justify-end gap-3.5 border-t border-border px-3 py-2 text-xs text-muted-foreground [&_kbd]:mr-0.75', movil && '@max-3xl:hidden')}>
        <span>
          <kbd className={TECLA}>↑</kbd>
          <kbd className={TECLA}>↓</kbd> moverse
        </span>
        <span>
          <kbd className={TECLA}>Enter</kbd> abrir
        </span>
        <span>
          <kbd className={TECLA}>Esc</kbd> cerrar
        </span>
      </div>
    </div>
  );
}
