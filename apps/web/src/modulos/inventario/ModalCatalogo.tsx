import { useEffect, useState } from 'react';
import { CATALOGO_INV, catInfo } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import { enviar } from './api';
import { err } from './util';

/** Catálogo sugerido (~180 insumos de un centro de imágenes): se eligen las categorías y se cargan sin repetir nombres. */
export function ModalCatalogo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const cats = Object.keys(CATALOGO_INV), [sel, setSel] = useState<string[]>(cats), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setSel(cats); }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = sel.reduce((t, c) => t + (CATALOGO_INV[c]?.length ?? 0), 0);
  const cargar = async () => {
    if (!sel.length) return toast('warn', 'Elige al menos una categoría.');
    setOcupado(true);
    try { const r = await enviar<{ msg: string; nuevos: number }>('cargar_catalogo', { categorias: sel }); onCerrar(); toast(r.nuevos ? 'ok' : 'info', r.msg); }
    catch (x) { toast('error', err(x, 'No se pudo cargar el catálogo.')); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono="library-big" titulo="Cargar catálogo sugerido"
      subtitulo="Insumos típicos de un centro de imágenes, con unidad, presentación, mínimo, máximo y costo de referencia. Los que ya existan (mismo nombre) no se repiten."
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="download" ocupado={ocupado} disabled={!sel.length} onClick={() => void cargar()}>Cargar {total} artículo(s)</Boton></>}>
      <div className="iv-catalogo">
        <div className="iv-catalogo__acc"><Boton variante="ghost" tamano="sm" onClick={() => setSel(cats)}>Todas</Boton><Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Ninguna</Boton></div>
        <div className="iv-catalogo__grid">{cats.map((c) => { const i = catInfo(c), on = sel.includes(c), filas = CATALOGO_INV[c] ?? [];
          return (
            <label key={c} className={`iv-catcard${on ? ' is-on' : ''}`} style={{ ['--k' as string]: i.color }}>
              <input type="checkbox" checked={on} onChange={() => setSel(on ? sel.filter((x) => x !== c) : [...sel, c])} />
              <span className="iv-catcard__ico"><Icono n={i.ico} /></span>
              <span className="iv-catcard__t"><b>{c}</b><small>{filas.length} artículo(s) · {i.pre}-001… · {i.area}</small>
                <small className="iv-catcard__ej">{filas.slice(0, 3).map((f) => f[0]).join(' · ')}…</small></span>
            </label>); })}</div>
        <p className="iv-aviso"><Icono n="info" /> Se cargan sin existencias. Después registra lo que hay con un <b>conteo físico</b> (queda como inventario inicial en el kardex).</p>
      </div>
    </Modal>
  );
}
