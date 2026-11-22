import type { FiltrosItem, OpcionesItems } from '@ecovita/shared';
import { BotonIcono, Icono } from '@/kit';

/** Filtros (itWorklist del CRM): búsqueda con «/», categoría, subcategoría (según la categoría), unidad y estatus. Todo vive en la URL. */
export type PonerItem = (c: Partial<FiltrosItem>) => void;
interface Props { f: FiltrosItem; op: OpcionesItems | undefined; q: string; setQ: (v: string) => void; poner: PonerItem; quitar: () => void }

export function FiltrosItems({ f, op, q, setQ, poner, quitar }: Props) {
  const hay = !!(f.q || f.categoria || f.subcategoria || f.unidad || f.estado);
  const subs = (op?.subcategorias ?? []).filter((s) => !f.categoria || s.categoria_id === f.categoria);
  return (
    <section className="ck-card it-fil" role="search">
      <div className="ck-search"><Icono n="search" /><input id="itBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
        aria-label="Buscar ítems" placeholder="Buscar por nombre, código, SKU, referencia o código de barra…" /><span className="ck-kbd">/</span></div>
      <div className="it-fil__mas">
        <select className="ck-select" value={f.categoria || ''} onChange={(e) => poner({ categoria: Number(e.target.value) || 0, subcategoria: 0 })} aria-label="Categoría">
          <option value="">Todas las categorías</option>{op?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.activo ? '' : ' (inactiva)'}</option>)}</select>
        <select className="ck-select" value={f.subcategoria || ''} onChange={(e) => poner({ subcategoria: Number(e.target.value) || 0 })} aria-label="Subcategoría" disabled={!subs.length}>
          <option value="">Todas las subcategorías</option>{subs.map((s) => <option key={s.id} value={s.id}>{f.categoria ? s.nombre : `${s.categoria} › ${s.nombre}`}</option>)}</select>
        <select className="ck-select" value={f.unidad || ''} onChange={(e) => poner({ unidad: Number(e.target.value) || 0 })} aria-label="Item Unidad">
          <option value="">Todas las unidades</option>{op?.unidades.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>
        <select className="ck-select" value={f.estado} onChange={(e) => poner({ estado: e.target.value as FiltrosItem['estado'] })} aria-label="Estatus">
          <option value="">Todos los estatus</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option></select>
        <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={quitar} />
      </div>
    </section>
  );
}
