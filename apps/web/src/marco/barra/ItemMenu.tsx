import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icono, IconoLucide } from '@/kit';
import { rutaDe, type ModuloCrm } from '../catalogo';
import type { Insignia } from '../insignias';

/** Fases de los módulos que vienen en camino ($sbFase). */
const FASES: Record<string, [string, string]> = { f1: ['F1', 'Fase 1'], f2: ['F2', 'Fase 2'], f3: ['F3', 'Fase 3'], f4: ['F4', 'Fase 4'] };

/** Contador del menú = $sbBadgeHtml: <span class="badge-count badge-count--tono" title="…">N</span> (más de 99 → 99+). */
export function Contador({ b }: { b: Insignia | null }) {
  if (!b) return null;
  return (
    <span className={`badge-count badge-count--${b[1]}`} title={b[2]}>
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
  const [corto, largo] = fase ? (FASES[fase] ?? ['F2', 'Fase 2']) : ['', ''];
  return (
    <div
      className={`crm-nav-item crm-nav-item-disabled${fase ? '' : ' is-locked'}`}
      role="button"
      tabIndex={0}
      aria-disabled="true"
      data-modulo-id={id}
      data-sin-acceso={fase ? undefined : '1'}
      data-label={conLabel ? etiqueta : undefined}
      data-tip={fase ? `${etiqueta} · ${largo}` : `${etiqueta} · sin acceso`}
    >
      <IconoLucide n={icono} className="icon" />
      <span className="text">{etiqueta}</span>
      {fase ? (
        <span className={`badge-phase badge-${fase}`}>{corto}</span>
      ) : (
        <span className="badge-soon">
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
  insignia: Insignia | null;
  /** Favoritos: estrella al final del enlace (no en el flyout ni en la lista de favoritos). */
  estrella?: { esFav: boolean; alternar: (clave: string) => void };
  /** Clase completa para las copias en «Favoritos» (crm-nav-item is-fav is-fav-clone). */
  claseCopia?: string;
  alNavegar?: () => void;
}

/** Enlace a un módulo ($sbItem): <a class="crm-nav-item|crm-submenu-item" data-key data-tour="menu.<clave>">. */
export function ItemEnlace({ m, sub, activo, insignia, estrella, claseCopia, alNavegar }: PropsEnlace) {
  const base = claseCopia ?? (sub ? 'crm-submenu-item' : 'crm-nav-item');
  const clase = `${base}${activo ? ' active' : ''}${estrella?.esFav && !claseCopia ? ' is-fav' : ''}`;
  const etiqueta = sub && m.ls ? m.ls : m.l;
  const alEstrella = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    estrella?.alternar(m.k);
  };
  const titulo = estrella?.esFav ? 'Quitar de favoritos' : 'Agregar a favoritos';
  return (
    <Link
      to={rutaDe(m)}
      className={clase}
      role={sub && !claseCopia ? 'menuitem' : undefined}
      aria-current={activo && !claseCopia ? 'page' : undefined}
      data-key={m.k}
      data-tour={`menu.${m.k}`}
      onClick={alNavegar}
    >
      <IconoLucide n={m.i} className="icon" />
      <span className="text">{etiqueta}</span>
      <Contador b={insignia} />
      {estrella && (
        <span className="crm-fav-btn" role="button" tabIndex={-1} aria-label={titulo} title={titulo} onClick={alEstrella}>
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
