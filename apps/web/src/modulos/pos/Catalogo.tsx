import { useMemo, useRef, useState } from 'react';
import { Icono, PestanasGoo, Vacio } from '@/kit';
import { imgDe } from '../items/api';
import { dinero } from '../ventas/api';
import type { CatalogoPos, ItemPos } from './api';

/**
 * Catálogo del POS: buscador grande, categorías de Ítems como pestañas y tarjetas para el dedo (foto, nombre y precio).
 * Tocar agrega una unidad; mantener pulsado (o clic derecho, o Mayús+Enter con el teclado) abre cantidad y precio.
 */
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const PULSO_MS = 480;

export function Catalogo({ datos, error, onAgregar, onAjustar }: { datos?: CatalogoPos; error?: string | null; onAgregar: (it: ItemPos, desde: Element) => void; onAjustar: (it: ItemPos) => void }) {
  const [cat, setCat] = useState('todo'), [q, setQ] = useState('');
  const pulso = useRef<{ t: number; largo: boolean } | null>(null);
  const items = useMemo(() => {
    const t = sinTildes(q.trim());
    return (datos?.items ?? []).filter((x) => (t ? sinTildes(`${x.nombre} ${x.codigo}`).includes(t) : cat === 'todo' || String(x.categoria_id ?? 'sin') === cat));
  }, [datos, cat, q]);
  const pestanas = useMemo(() => [{ valor: 'todo', etiqueta: 'Todo', icono: 'layout-grid', contador: datos?.items.length },
    ...(datos?.categorias ?? []).map((c) => ({ valor: String(c.id), etiqueta: c.nombre, contador: datos!.items.filter((x) => x.categoria_id === c.id).length })),
    ...(datos?.items.some((x) => x.categoria_id == null) ? [{ valor: 'sin', etiqueta: 'Sin categoría' }] : [])], [datos]);

  const bajar = (it: ItemPos) => { pulso.current = { t: window.setTimeout(() => { pulso.current!.largo = true; onAjustar(it); }, PULSO_MS), largo: false }; };
  const soltar = () => { if (pulso.current) window.clearTimeout(pulso.current.t); };
  const tocar = (it: ItemPos, e: React.MouseEvent) => { const largo = pulso.current?.largo; pulso.current = null; if (!largo) onAgregar(it, e.currentTarget); };

  return (
    <section className="ps-cat" aria-label="Catálogo de servicios">
      <div className="ck-search ps-busca"><Icono n="search" />
        <input className="ck-input" value={q} placeholder="Buscar servicio o código" aria-label="Buscar en el catálogo" onChange={(e) => setQ(e.target.value)} />
        {q && <button type="button" className="ps-busca__x" aria-label="Borrar la búsqueda" onClick={() => setQ('')}><Icono n="x" /></button>}</div>
      {!q && pestanas.length > 2 && <PestanasGoo etiqueta="Categorías" activa={cat} onCambiar={setCat} pestanas={pestanas} className="ps-cats" />}
      <div className="ps-grid" role="list" aria-busy={!datos && !error}>
        {!datos ? (error ? <Vacio icono="wifi-off" titulo="No se pudo cargar el catálogo" detalle={error} error /> : Array.from({ length: 8 }, (_, i) => <span key={i} className="ps-tarj is-esq" aria-hidden="true" />))
          : !items.length ? <Vacio icono="search-x" titulo={q ? 'Nada coincide' : 'Sin servicios en esta categoría'} detalle={q ? 'Prueba con otra palabra o el código ITM.' : 'Agrégalos en Ítems.'} />
          : items.map((it) => { const src = imgDe(it.imagen); return (
            <button key={it.id} type="button" role="listitem" className="ps-tarj" aria-label={`${it.nombre}, ${dinero(it.precio)}. Mantén pulsado para cambiar cantidad o precio`}
              onPointerDown={() => bajar(it)} onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar} onClick={(e) => tocar(it, e)}
              onContextMenu={(e) => { e.preventDefault(); soltar(); pulso.current = null; onAjustar(it); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); onAjustar(it); } }}>
              <span className={`ps-tarj__img is-${it.tipo}`}>{src ? <img src={src} alt="" loading="lazy" /> : <Icono n={it.tipo === 'producto' ? 'package' : 'stethoscope'} />}</span>
              <span className="ps-tarj__n">{it.nombre}</span>
              <span className="ps-tarj__p">{dinero(it.precio)}{it.itbis > 0 && <small> + ITBIS</small>}</span>
            </button>); })}
      </div>
    </section>
  );
}
