import type { ItemCat, OpcionesItems } from '@ecovita/shared';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { COLOR_TIPO } from '../clases';

/**
 * Bandeja de categorías que aparece abajo al levantar un ítem: soltarlo en una categoría o subcategoría lo clasifica.
 * El controlador la encuentra por `data-dock` y marca la zona bajo el dedo (arrastre/clases.ts).
 */
export interface EstadoDock { abierta: boolean; visible: boolean; ids: number[]; it: ItemCat | null }

export function DockCategorias({ e, op, conteo }: { e: EstadoDock; op: OpcionesItems | undefined; conteo: Map<number, number> }) {
  if (!e.visible || !op) return null;
  const cats = op.categorias.filter((c) => c.activo);
  return (
    <div data-dock={e.abierta ? 'abierta' : 'cerrada'} aria-hidden="true"
      className={cn('fixed inset-x-4 bottom-4 z-9700 mx-auto flex max-w-7xl flex-col gap-2 rounded-3xl border border-border bg-card/95 p-4 text-foreground shadow-lg backdrop-blur-md transition-all duration-300',
        e.abierta ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0')}>
      <div className="flex min-w-0 items-center gap-2 px-1 text-sm [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-primary">
        <Icono n="folder-tree" /> <b className="min-w-0 truncate">Suelta en una categoría o subcategoría para clasificar</b>
        <span className="ml-auto min-w-0 truncate font-bold text-muted-foreground">{e.ids.length > 1 ? `Moviendo ${e.ids.length} ítems seleccionados` : e.it ? `«${e.it.nombre}»` : ''}</span></div>
      <div data-dock-cats className="scroll-oculto flex gap-2 overflow-x-auto px-0.5 pt-0.5 pb-1">{cats.length ? cats.map((c) => {
        const subs = op.subcategorias.filter((s) => s.categoria_id === c.id && s.activo), actual = e.it?.categoria_id === c.id;
        return (
          <div key={c.id} data-dock-cat data-drop-cat={c.id} style={{ ['--k' as string]: COLOR_TIPO[c.tipo_item === 'producto' ? 'producto' : 'servicio'] }}
            className={cn('flex w-56 min-w-0 flex-none flex-col gap-2 rounded-2xl border-2 border-border bg-muted p-2 transition-all duration-200', actual && 'border-dashed')}>
            <div className="flex min-w-0 items-center gap-2 text-sm [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-k">
              <Icono n={c.tipo_item === 'producto' ? 'package' : 'folder-open'} /><b className="min-w-0 flex-1 truncate">{c.nombre}{actual && <span className="font-semibold text-muted-foreground"> · actual</span>}</b>
              <small className="flex-none rounded-full bg-card px-1.5 text-2xs font-extrabold text-muted-foreground">{conteo.get(c.id) ?? 0}</small></div>
            {subs.length > 0 && <div className="scroll-oculto flex max-h-20 flex-wrap gap-1 overflow-y-auto">{subs.map((s) => (
              <span key={s.id} data-drop-cat={c.id} data-drop-sub={s.id}
                className={cn('inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1 text-xs font-bold transition-all duration-150 [&>svg]:size-3 [&>svg]:text-muted-foreground', e.it?.subcategoria_id === s.id && 'border-dashed')}>
                <Icono n="corner-down-right" />{s.nombre}</span>))}</div>}
          </div>); }) : <div className="p-2 text-sm text-muted-foreground">No hay categorías activas. Créalas en «Clasificación».</div>}</div>
    </div>
  );
}
