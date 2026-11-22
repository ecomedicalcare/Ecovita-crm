import { useEffect, useState } from 'react';
import { ESTADOS_OC, type EstadoOC, type OrdenCompra } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, abrirMenu, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveOrdenes, enviar, ordenes } from '../api';
import { err, rd } from '../util';

/**
 * Vista «Órdenes de compra» del Inventario (inventario-3): fichas por estado con su número, búsqueda (número, proveedor o
 * artículo) y la lista con proveedor, estado, avance, total y acciones. Las abiertas (borrador, enviada, en parte) primero.
 */
const FICHAS: [string, string][] = [['abiertas', 'Abiertas'], ['borrador', 'Borradores'], ['enviada', 'Enviadas'], ['parcial', 'En parte'], ['recibida', 'Recibidas'], ['cancelada', 'Canceladas'], ['', 'Todas']];
interface Props { puede: { editar: boolean; mover: boolean }; ver: (id: number) => void; nueva: () => void; proveedores: () => void }

export function ListaOrdenes({ puede, ver, nueva, proveedores }: Props) {
  const [estado, setEstado] = useState('abiertas'), [q, setQ] = useState(''), [qd, setQd] = useState(''), [page, setPage] = useState(1);
  useEffect(() => { const t = window.setTimeout(() => { setQd(q.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [q]);
  const k = claveOrdenes({ estado, q: qd }, page), { datos: d, error, actualizando } = useConsulta(k, () => ordenes(k), { mantener: true, cadaMs: 30_000 });
  const pdf = (o: OrdenCompra) => void import('../pdf/acciones').then((m) => m.verOrden(o.id)).catch((x: Error) => toast('error', x.message));
  const menu = (el: HTMLElement, o: OrdenCompra) => abrirMenu(el, [
    { ico: 'eye', txt: 'Ver detalle', fn: () => ver(o.id) }, { ico: 'file-text', txt: 'Ver PDF', fn: () => pdf(o) },
    { ico: 'download', txt: 'Descargar PDF', fn: () => void import('../pdf/acciones').then((m) => m.descargarOrden(o.id)).catch((x: Error) => toast('error', x.message)) },
    o.estado === 'borrador' && puede.editar && { ico: 'send', txt: 'Marcar enviada', fn: () => void enviar<{ msg: string }>('estado_orden', { id: o.id, accion: 'enviar' }).then((r) => toast('ok', r.msg)).catch((x) => toast('error', err(x))) },
  ]);
  return (
    <div className="ck-apilado">
      <div className="ck-card iv-ocf" role="search">
        <div className="ck-search"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número, proveedor o artículo…" aria-label="Buscar órdenes" /></div>
        <div className="iv-ocf__chips" role="group" aria-label="Estado">{FICHAS.map(([v, l]) => (
          <button key={v} type="button" className={`ck-chip${estado === v ? ' is-on' : ''}`} aria-pressed={estado === v} onClick={() => { setEstado(v); setPage(1); }}>
            {l}{d && <b className="iv-ocf__n">{nf(v === '' ? d.conteo.todas : d.conteo[v as EstadoOC | 'abiertas'])}</b>}</button>))}</div>
      </div>
      <div className="ck-card ck-lista iv-lista">
        <div className="ck-lista__tools"><span className="ck-count iv-hint">Toca una orden para ver su detalle · recibir crea la entrada al inventario</span>
          <div className="ck-lista__der">{actualizando && <span className="iv-vivo" aria-label="Actualizando" />}
            {puede.editar && <Boton variante="ghost" tamano="sm" icono="truck" onClick={proveedores}>Proveedores</Boton>}
            {puede.editar && <Boton variante="primary" tamano="sm" icono="plus" onClick={nueva}>Nueva orden</Boton>}</div></div>
        {error && !d ? <div className="ck-empty"><div className="ck-empty__t">{error}</div></div>
          : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="clipboard-list" /></div>
              <div className="ck-empty__t">{qd || estado !== 'abiertas' ? 'Ninguna orden coincide' : 'No hay órdenes abiertas'}</div>
              <div className="ck-empty__s">Desde «Por reponer» se arma una orden con lo sugerido, o créala a mano.</div>
              {puede.editar && <Boton variante="soft" icono="plus" onClick={nueva}>Nueva orden de compra</Boton>}</div>
          : <div className="ck-filas-cont"><div className="ck-filas iv-ocl" role="table" aria-label="Órdenes de compra">
              <div className="ck-fila is-cab" role="row"><span>Orden</span><span>Proveedor</span><span>Estado</span><span>Avance</span><span>Total</span><span>Acciones</span></div>
              {d.items.map((o) => { const e = ESTADOS_OC[o.estado], hechas = o.lineas_n - o.pendiente_n;
                return (
                  <div key={o.id} className="ck-fila" role="row" tabIndex={0} onClick={() => ver(o.id)} onKeyDown={(x) => { if (x.key === 'Enter') ver(o.id); }}>
                    <span><b className="ck-code">{o.numero}</b><small>{new Date(o.creado_en).toLocaleDateString('es-DO')}{o.creado_por ? ` · ${o.creado_por}` : ''}</small></span>
                    <span><b>{o.proveedor}</b>{o.almacen && <small>Entrega: {o.almacen}</small>}</span>
                    <span><span className={`ck-tag${e.tono ? ` ck-tag--${e.tono}` : ''}`}><Icono n={e.ico} /> {e.l}</span></span>
                    <span>{o.estado === 'cancelada' || o.estado === 'borrador' ? <small className="ck-muted">{o.lineas_n} artículo(s)</small>
                      : <span className="iv-oca"><span className="ck-bar"><i style={{ width: `${(hechas / Math.max(1, o.lineas_n)) * 100}%` }} /></span><small>{hechas} de {o.lineas_n}</small></span>}</span>
                    <span><b>{rd(o.total)}</b></span>
                    <span className="ck-acts" onClick={(x) => x.stopPropagation()}>
                      <BotonIcono icono="file-text" etiqueta="PDF" onClick={() => pdf(o)} />
                      <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menu(x.currentTarget, o)} /></span>
                  </div>); })}
            </div></div>}
        {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} />}
      </div>
    </div>
  );
}
