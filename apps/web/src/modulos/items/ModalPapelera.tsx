import { useEffect, useState } from 'react';
import type { PaginaItems } from '@ecovita/shared';
import { Boton, BotonMantener, Icono, Modal, Paginacion, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { clavePapelera, enviar } from './api';
import { err, hace, rd } from './util';

/**
 * Papelera de ítems (papelera.php?modulo=items del CRM, que aún no está migrada): restaurar (vuelve con el siguiente código
 * ITM), eliminar para siempre y vaciar. Lo que ya usaron citas o insumos no se borra: se queda aquí.
 */
export function ModalPapelera({ abierto, editar, onCerrar }: { abierto: boolean; editar: boolean; onCerrar: () => void }) {
  const [q, setQ] = useState(''), [qd, setQd] = useState(''), [page, setPage] = useState(1), [sel, setSel] = useState<number[]>([]);
  useEffect(() => { const t = window.setTimeout(() => { setQd(q.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [q]);
  const k = clavePapelera(qd, page), { datos: d } = useConsulta(k, () => api<PaginaItems>(k), { activa: abierto, mantener: true });
  const hacer = async (accion: string, ids: number[]) => {
    try { const r = await enviar<{ msg: string }>(accion, { ids }); toast('ok', r.msg); setSel([]); } catch (e) { toast('error', err(e)); }
  };
  const purgar = async (ids: number[]) => {
    if ((await confirmar({ title: ids.length === 1 ? '¿Eliminar para siempre?' : `¿Eliminar ${ids.length} ítems para siempre?`, text: 'No se puede deshacer.', icon: 'warning', confirmButtonText: 'Sí, eliminar' })).isConfirmed) await hacer('purgar', ids);
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono="trash-2" titulo="Papelera de ítems" subtitulo="Lo eliminado del catálogo. Al restaurar, el ítem toma el siguiente código ITM."
      pie={editar && d && d.total > 0 ? <BotonMantener onConfirmar={() => void hacer('vaciar_papelera', [])}>Mantén para vaciar la papelera</BotonMantener> : undefined}>
      <div className="ck-apilado">
        <p className="it-pap-aviso"><Icono n="info" /><span>Papelera temporal de Ítems: cuando llegue la <b>Papelera general</b> del CRM, lo de aquí pasará allí con lo de los demás módulos.</span></p>
        <div className="ck-search it-pap-busca"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en la papelera…" aria-label="Buscar en la papelera" /></div>
        {sel.length > 0 && editar && <div className="ck-bulk"><span className="ck-bulk__count">{nf(sel.length)} seleccionado(s)</span>
          <Boton variante="soft" tamano="sm" icono="rotate-ccw" onClick={() => void hacer('restaurar', sel)}>Restaurar</Boton>
          <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void purgar(sel)}>Eliminar para siempre</Boton>
          <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton></div>}
        {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !d.items.length
          ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="trash-2" /></div><div className="ck-empty__t">{qd ? 'Nada coincide' : 'La papelera está vacía'}</div></div>
          : <ul className="it-pap">{d.items.map((it) => (
            <li key={it.id}>{editar && <input type="checkbox" checked={sel.includes(it.id)} aria-label={`Seleccionar ${it.nombre}`}
                onChange={() => setSel(sel.includes(it.id) ? sel.filter((x) => x !== it.id) : [...sel, it.id])} />}
              <span className="it-pap__t"><b>{it.nombre}</b><small>{[it.categoria, it.precio > 0 ? rd(it.precio) : '', `eliminado ${hace(it.borrado_en ?? null)}`, it.borrado_por && `por ${it.borrado_por}`, it.motivo].filter(Boolean).join(' · ')}</small></span>
              {editar && <span className="it-pap__a"><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void hacer('restaurar', [it.id])}>Restaurar</Boton>
                <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void purgar([it.id])}>Eliminar</Boton></span>}</li>))}</ul>}
        {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} />}
      </div>
    </Modal>
  );
}
