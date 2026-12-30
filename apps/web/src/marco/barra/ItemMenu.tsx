import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icono, IconoLucide } from '@/kit';
import { rutaDe, type ModuloCrm } from '../catalogo';
import type { Insignia } from '../insignias';
import { cn } from '@/lib/utils';
import { useCruce } from '../cruce';
import { CONTADOR, ITEM, ITEM_ACTIVO, ITEM_ACTIVO_RAIL, SUBITEM, SUBITEM_ACTIVO, SUBITEM_ACTIVO_RAIL } from './clases';

/** Fases de los módulos que vienen en camino ($sbFase). */
const FASES: Record<string, string> = { f1: 'Fase 1', f2: 'Fase 2', f3: 'Fase 3', f4: 'Fase 4' };

/** Conteo del menú = $sbBadgeHtml: <span class="badge-count badge-count--tono" title="…">N</span> (más de 99 → 99+). */
export function ConteoMenu({ b }: { b: Insignia | null }) {
  if (!b) return null;
  return (
    <span
      className={cn(
        `badge-count badge-count--${b[1]} inline-flex h-4.75 min-w-5 items-center justify-center justify-self-end rounded-full px-1.5 text-2xs font-bold tabular-nums transition-opacity dur-control pointer-fine:h-4 pointer-fine:min-w-4.5 pointer-fine:px-1.25`,
        CONTADOR[b[1]] ?? CONTADOR.muted,
        // Colapsado: los urgentes quedan como un punto redondo en la esquina del ícono (el tamaño con ! gana al de pointer-fine); los demás se esconden
        b[1] === 'danger' || b[1] === 'warn'
          ? 'md:in-[.collapsed]:absolute md:in-[.collapsed]:top-2.5 md:in-[.collapsed]:left-1/2 md:in-[.collapsed]:ml-1 md:in-[.collapsed]:size-2.5! md:in-[.collapsed]:min-w-0! md:in-[.collapsed]:border-2 md:in-[.collapsed]:border-card md:in-[.collapsed]:p-0! md:in-[.collapsed]:text-transparent md:in-[.collapsed]:ring-0'
          : 'md:in-[.collapsed]:hidden',
        b[1] === 'warn' && 'md:in-[.collapsed]:bg-aviso',
        'group-has-[.crm-fav-btn]/item:group-hover/item:not-in-[.collapsed]:opacity-0',
      )}
      title={b[2]}
    >
      {b[0] > 99 ? '99+' : b[0]}
    </span>
  );
}

interface PropsDeshabilitado {
  id: string;
  etiqueta: string;
  icono: string;
  /** null = «Sin acceso»; 'f2'… = módulo en camino. */
  fase: string | null;
  /** data-label de los submenús sin acceso (la vista previa lo usa como nombre). */
  conLabel?: boolean;
}

/** Ítem que no navega: fase futura (badge F2/F3) o «Sin acceso» (candado). Al tocarlo abre la vista previa. */
export function ItemDeshabilitado({ id, etiqueta, icono, fase, conLabel }: PropsDeshabilitado) {
  const largo = fase ? (FASES[fase] ?? 'Fase 2') : '';
  return (
    <div
      className={cn(ITEM, 'crm-nav-item-disabled cursor-pointer opacity-55 hover:opacity-80 hover:[&_.icon]:text-inherit', !fase && 'is-locked [&_.icon]:opacity-80')}
      role="button"
      tabIndex={0}
      aria-disabled="true"
      aria-label={fase ? `${etiqueta} · ${largo}` : `${etiqueta} · sin acceso`}
      data-modulo-id={id}
      data-sin-acceso={fase ? undefined : '1'}
      data-label={conLabel ? etiqueta : undefined}
      data-tip={fase ? `${etiqueta} · ${largo}` : `${etiqueta} · sin acceso`}
    >
      <IconoLucide n={icono} className="icon" />
      <span className="text" title={etiqueta}>{etiqueta}</span>
      {/* En camino: sin insignia F1–F4 (MAR-06); la fase queda en el tooltip y la vista previa */}
      {!fase && (
        <span className="badge-soon inline-grid place-items-center rounded-md border border-barra/14 bg-barra/5 px-1.25 py-0.75 text-barra/55 md:in-[.collapsed]:hidden [&_svg]:size-2.75">
          <IconoLucide n="lock" />
        </span>
      )}
    </div>
  );
}

interface PropsEnlace {
  m: ModuloCrm;
  sub?: boolean;
  activo: boolean;
  /** Dentro de la lista del menú: el liquid rail pinta el fondo del activo (no en Favoritos ni en el flyout). */
  rail?: boolean;
  insignia: Insignia | null;
  /** Favoritos: estrella al final del enlace (no en el flyout ni en la lista de favoritos). */
  estrella?: { esFav: boolean; alternar: (clave: string) => void };
  /** Clase completa para las copias en «Favoritos» (crm-nav-item is-fav is-fav-clone). */
  claseCopia?: string;
  alNavegar?: () => void;
}

/** Enlace a un módulo ($sbItem): <a class="crm-nav-item|crm-submenu-item" data-key data-tour="menu.<clave>">. */
export function ItemEnlace({ m, sub, activo, rail, insignia, estrella, claseCopia, alNavegar }: PropsEnlace) {
  const copiaActiva = !!claseCopia?.includes('active');
  const esSub = sub && !claseCopia;
  const clase = cn(
    claseCopia ?? (sub ? 'crm-submenu-item' : 'crm-nav-item'),
    esSub ? SUBITEM : ITEM,
    activo && (rail && !claseCopia ? (esSub ? SUBITEM_ACTIVO_RAIL : ITEM_ACTIVO_RAIL) : esSub ? SUBITEM_ACTIVO : ITEM_ACTIVO),
    copiaActiva && ITEM_ACTIVO,
    // Copia en «Favoritos»: ícono ámbar (blanco si es la página abierta)
    claseCopia && (copiaActiva ? '[&_.icon]:text-barra' : '[&_.icon]:text-barra-acento'),
    estrella?.esFav && !claseCopia && 'is-fav',
  );
  const etiqueta = sub && m.ls ? m.ls : m.l;
  const alEstrella = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    estrella?.alternar(m.k);
  };
  const cruce = useCruce();
  const titulo = estrella?.esFav ? 'Quitar de favoritos' : 'Agregar a favoritos';
  return (
    <Link
      to={rutaDe(m)}
      className={clase}
      role={sub && !claseCopia ? 'menuitem' : undefined}
      aria-current={activo && !claseCopia ? 'page' : undefined}
      aria-label={etiqueta}
      data-key={m.k}
      data-tour={`menu.${m.k}`}
      onClick={(e) => { alNavegar?.(); cruce(e, rutaDe(m)); }}
    >
      <IconoLucide n={m.i} className="icon" />
      <span className="text" title={etiqueta}>{etiqueta}</span>
      <ConteoMenu b={insignia} />
      {estrella && (
        <span
          className={cn(
            'crm-fav-btn pointer-events-none absolute top-1/2 right-1.75 z-2 grid size-6.5 -translate-y-1/2 place-items-center rounded-md text-barra/38 opacity-0 transition dur-control group-hover/item:pointer-events-auto group-hover/item:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-60 group-focus-visible/item:opacity-100 hover:bg-barra-acento/14 hover:text-barra-acento md:in-[.collapsed]:hidden [&_svg]:size-3.75',
            estrella.esFav && 'text-barra-acento max-md:pointer-events-auto max-md:opacity-90 [&_svg]:fill-current',
          )}
          role="button"
          tabIndex={-1}
          aria-label={titulo}
          title={titulo}
          onClick={alEstrella}
        >
          <Icono n="star" />
        </span>
      )}
    </Link>
  );
}

/** Ítem de un módulo del catálogo: fase futura, sin acceso o enlace. */
export function ItemModulo(props: PropsEnlace & { puede: boolean }) {
  const { m, puede } = props;
  if (m.soon) return <ItemDeshabilitado id={m.k} etiqueta={m.l} icono={m.i} fase={m.fase ?? 'f2'} />;
  if (!puede) return <ItemDeshabilitado id={m.k} etiqueta={m.l} icono={m.i} fase={null} />;
  return <ItemEnlace {...props} />;
}
