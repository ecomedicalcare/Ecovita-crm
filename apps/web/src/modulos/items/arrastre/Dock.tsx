import type { ItemCat, OpcionesItems } from '@ecovita/shared';
import { Icono } from '@/kit';

/** Bandeja de categorías que aparece abajo al levantar un ítem (ItemDock del CRM): soltarlo en una categoría o subcategoría lo clasifica. */
export interface EstadoDock { abierta: boolean; visible: boolean; ids: number[]; it: ItemCat | null }

export function DockCategorias({ e, op, conteo }: { e: EstadoDock; op: OpcionesItems | undefined; conteo: Map<number, number> }) {
  if (!e.visible || !op) return null;
  const cats = op.categorias.filter((c) => c.activo);
  return (
    <div className={`it-dock${e.abierta ? ' is-abierta' : ''}`} aria-hidden="true">
      <div className="it-dock__head"><Icono n="folder-tree" /> <b>Suelta en una categoría o subcategoría para clasificar</b>
        <span>{e.ids.length > 1 ? `Moviendo ${e.ids.length} ítems seleccionados` : e.it ? `«${e.it.nombre}»` : ''}</span></div>
      <div className="it-dock__cats">{cats.length ? cats.map((c, i) => {
        const subs = op.subcategorias.filter((s) => s.categoria_id === c.id && s.activo);
        return (
          <div key={c.id} className={`it-dock__cat is-${c.tipo_item}${e.it?.categoria_id === c.id ? ' is-actual' : ''}`} data-drop-cat={c.id} style={{ ['--i' as string]: Math.min(i, 12) }}>
            <div className="it-dock__catt"><Icono n={c.tipo_item === 'producto' ? 'package' : 'folder-open'} /><b>{c.nombre}</b><small>{conteo.get(c.id) ?? 0}</small></div>
            {subs.length > 0 && <div className="it-dock__subs">{subs.map((s) => (
              <span key={s.id} className={`it-dock__sub${e.it?.subcategoria_id === s.id ? ' is-actual' : ''}`} data-drop-cat={c.id} data-drop-sub={s.id}>
                <Icono n="corner-down-right" />{s.nombre}</span>))}</div>}
          </div>); }) : <div className="it-dock__vacio">No hay categorías activas. Créalas en «Clasificación».</div>}</div>
    </div>
  );
}
