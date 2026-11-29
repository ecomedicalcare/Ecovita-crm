import { useMemo, useRef, useState } from 'react';
import { Icono, PestanasGoo, Vacio } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { fmt } from './Cifras';
import type { ItemPos } from './api';

/**
 * Catálogo del POS: buscador grande, familias de Ítems como pestañas y tarjetas para el dedo. Tocar agrega una unidad;
 * mantener pulsado (o clic derecho / Mayús+Intro) abre la línea para cambiar la cantidad o el precio.
 */
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MANTENER_MS = 480;

export function Catalogo({ items, categorias, enRecibo, onAgregar, onMantener }: {
  items: ItemPos[]; categorias: { id: number; nombre: string }[]; enRecibo: Map<number, number>;
  onAgregar: (it: ItemPos, desde: HTMLElement) => void; onMantener: (it: ItemPos) => void;
}) {
  const [q, setQ] = useState(''), [fam, setFam] = useState('todo');
  const pestanas = useMemo(() => [{ valor: 'todo', etiqueta: 'Todo', icono: 'layout-grid' }, ...categorias.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))], [categorias]);
  const vistos = useMemo(() => {
    const t = sinTildes(q.trim());
    return items.filter((i) => (fam === 'todo' || String(i.categoria_id) === fam) && (!t || sinTildes(`${i.nombre} ${i.codigo}`).includes(t)));
  }, [items, q, fam]);
  const tiempo = useRef(0), largo = useRef(false);
  const bajar = (it: ItemPos) => { largo.current = false; tiempo.current = window.setTimeout(() => { largo.current = true; navigator.vibrate?.(12); onMantener(it); }, MANTENER_MS); };
  const soltar = () => window.clearTimeout(tiempo.current);

  return (
    <section className="pos-cat" aria-label="Catálogo de servicios">
      <label className="pos-busca">
        <Icono n="search" />
        <input className="ck-input" type="search" value={q} placeholder="Buscar servicio o código" aria-label="Buscar en el catálogo" onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && vistos.length === 1) { e.preventDefault(); onAgregar(vistos[0]!, e.currentTarget); setQ(''); } }} />
      </label>
      {categorias.length > 0 && <PestanasGoo pestanas={pestanas} activa={fam} onCambiar={setFam} etiqueta="Familias del catálogo" className="pos-fam" />}
      {!vistos.length ? <Vacio icono="search-x" titulo="Nada coincide" detalle={q ? `No hay servicios con «${q}» en esta familia.` : 'Esta familia no tiene servicios activos.'} /> : (
        <ul className="pos-grid">
          {vistos.map((it) => {
            const img = urlArchivo(it.imagen), n = enRecibo.get(it.id) ?? 0;
            return (
              <li key={it.id}><button type="button" className={`pos-card${n ? ' is-en' : ''}`} aria-label={`${it.nombre}, RD$ ${fmt(it.precio)}${n ? `, ${n} en el recibo` : ''}`}
                onPointerDown={() => bajar(it)} onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar}
                onContextMenu={(e) => { e.preventDefault(); soltar(); if (!largo.current) onMantener(it); largo.current = true; }}
                onKeyDown={(e) => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); onMantener(it); } }}
                onClick={(e) => { if (largo.current) { largo.current = false; return; } onAgregar(it, e.currentTarget); }}>
                <span className="pos-card__img" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" draggable={false} /> : <Icono n={it.tipo === 'producto' ? 'package' : 'stethoscope'} />}</span>
                <span className="pos-card__t">{it.nombre}</span>
                <span className="pos-card__p"><small>RD$</small> {fmt(it.precio)}{it.itbis > 0 && <em> + ITBIS</em>}</span>
                {n > 0 && <span className="pos-card__n" aria-hidden="true">{n % 1 ? n.toFixed(2) : n}</span>}
              </button></li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
