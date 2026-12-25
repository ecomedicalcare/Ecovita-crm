import type { FiltrosItem, OpcionesItems } from '@ecovita/shared';
import { BotonIcono, Buscador, Seleccion, Tarjeta } from '@/kit';

/** Filtros: búsqueda con «/», categoría, subcategoría (según la categoría), unidad y estatus. Todo vive en la URL. */
export type PonerItem = (c: Partial<FiltrosItem>) => void;
interface Props { f: FiltrosItem; op: OpcionesItems | undefined; q: string; setQ: (v: string) => void; poner: PonerItem; quitar: () => void }

export function FiltrosItems({ f, op, q, setQ, poner, quitar }: Props) {
  const hay = !!(f.q || f.categoria || f.subcategoria || f.unidad || f.estado);
  const subs = (op?.subcategorias ?? []).filter((s) => !f.categoria || s.categoria_id === f.categoria);
  const SEL = 'min-w-0 flex-1 basis-40';
  return (
    <Tarjeta como="section" libre clase="flex flex-wrap items-center gap-2 p-4 max-sm:*:basis-full" role="search" aria-label="Buscar y filtrar el catálogo">
      <Buscador id="itBuscar" valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar ítems" clase="basis-72" placeholder="Nombre, código, SKU, referencia o código de barra…" />
      <Seleccion aria-label="Categoría" className={SEL} valor={f.categoria ? String(f.categoria) : ''} onCambiar={(v) => poner({ categoria: Number(v) || 0, subcategoria: 0 })}
        opciones={[{ valor: '', etiqueta: 'Todas las categorías' }, ...(op?.categorias ?? []).map((c) => ({ valor: String(c.id), etiqueta: `${c.nombre}${c.activo ? '' : ' (inactiva)'}` }))]} />
      <Seleccion aria-label="Subcategoría" className={SEL} deshabilitada={!subs.length} valor={f.subcategoria ? String(f.subcategoria) : ''} onCambiar={(v) => poner({ subcategoria: Number(v) || 0 })}
        opciones={[{ valor: '', etiqueta: 'Todas las subcategorías' }, ...subs.map((s) => ({ valor: String(s.id), etiqueta: f.categoria ? s.nombre : `${s.categoria} › ${s.nombre}` }))]} />
      <Seleccion aria-label="Unidad" className={SEL} valor={f.unidad ? String(f.unidad) : ''} onCambiar={(v) => poner({ unidad: Number(v) || 0 })}
        opciones={[{ valor: '', etiqueta: 'Todas las unidades' }, ...(op?.unidades ?? []).map((u) => ({ valor: String(u.id), etiqueta: u.nombre }))]} />
      <Seleccion aria-label="Estatus" className={SEL} valor={f.estado} onCambiar={(v) => poner({ estado: v as FiltrosItem['estado'] })}
        opciones={[{ valor: '', etiqueta: 'Todos los estatus' }, { valor: 'activo', etiqueta: 'Activos' }, { valor: 'inactivo', etiqueta: 'Inactivos' }]} />
      <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={quitar} />
    </Tarjeta>
  );
}
