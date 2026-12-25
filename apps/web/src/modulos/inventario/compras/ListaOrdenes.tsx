import { useEffect, useState } from 'react';
import { ESTADOS_OC, type EstadoOC, type OrdenCompra } from '@ecovita/shared';
import { Apilado, BarraHerramientas, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fila, Lista, MiniMedidor, Paginacion, Tabla, Tarjeta, abrirMenu, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { SUB } from '../clases';
import { useConsulta } from '@/lib/consulta';
import { claveOrdenes, enviar, ordenes } from '../api';
import { err, rd, tonoDe } from '../util';

/**
 * Vista «Órdenes de compra» del Inventario (inventario-3): fichas por estado con su número, búsqueda (número, proveedor o
 * artículo) y la lista con proveedor, estado, avance, total y acciones. Las abiertas (borrador, enviada, en parte) primero.
 */
const FICHAS: [string, string][] = [['abiertas', 'Abiertas'], ['borrador', 'Borradores'], ['enviada', 'Enviadas'], ['parcial', 'En parte'], ['recibida', 'Recibidas'], ['cancelada', 'Canceladas'], ['', 'Todas']];
const COLS = 'minmax(9rem, 1fr) minmax(12rem, 1.6fr) minmax(8.5rem, .9fr) minmax(7rem, .8fr) minmax(7rem, .8fr) 5.5rem';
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
  const filtrado = Boolean(qd) || estado !== 'abiertas';
  return (
    <Apilado>
      <Tarjeta como="section" libre clase="flex flex-wrap items-center gap-4 p-4" role="search" aria-label="Buscar órdenes de compra">
        <Buscador valor={q} onCambiar={setQ} placeholder="Número, proveedor o artículo…" etiqueta="Buscar órdenes" clase="basis-64" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Estado">{FICHAS.map(([v, l]) => (
          <Chip key={v} seleccionado={estado === v} contador={d ? (v === '' ? d.conteo.todas : d.conteo[v as EstadoOC | 'abiertas']) : undefined} onClick={() => { setEstado(v); setPage(1); }}>{l}</Chip>))}</div>
      </Tarjeta>
      <Lista etiqueta="Órdenes de compra">
        <BarraHerramientas><span className={SUB}>Toca una orden para ver su detalle · recibir crea la entrada al inventario</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">{actualizando && <span className="size-2 rounded-full bg-primary animable:animate-pulse" role="status" aria-label="Actualizando" />}
            {puede.editar && <Boton variante="ghost" tamano="sm" icono="truck" onClick={proveedores}>Proveedores</Boton>}
            {puede.editar && <Boton variante="primary" tamano="sm" icono="plus" onClick={nueva}>Nueva orden</Boton>}</div></BarraHerramientas>
        {error && !d ? <Vacio caso="error" titulo="No se pudieron cargar las órdenes" detalle={error} />
          : !d ? <Cargando n={2} clase="p-4" />
          : !d.items.length ? <Vacio caso={filtrado ? 'sinResultados' : 'vacio'} icono={filtrado ? undefined : 'clipboard-list'} titulo={filtrado ? 'Ninguna orden coincide' : 'No hay órdenes abiertas'}
              detalle="Desde «Por reponer» se arma una orden con lo sugerido, o créala a mano." onLimpiar={filtrado ? () => { setQ(''); setEstado('abiertas'); } : undefined}
              accion={!filtrado && puede.editar && <Boton variante="primary" icono="plus" onClick={nueva}>Nueva orden de compra</Boton>} />
          : <Tabla etiqueta="Órdenes de compra" cols={COLS} cabeceras={['Orden', 'Proveedor', 'Estado', 'Avance', { texto: 'Total', num: true }]}
              paginacion={d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} />}>
              {d.items.map((o) => { const e = ESTADOS_OC[o.estado], hechas = o.lineas_n - o.pendiente_n;
                return (
                  <Fila key={o.id} onAbrir={() => ver(o.id)}>
                    <CeldaPrincipal inicio={<CajaIcono icono="clipboard-list" tamano="lg" />} nombre={o.numero} onAbrir={() => ver(o.id)}
                      detalle={<>{new Date(o.creado_en).toLocaleDateString('es-DO')}{o.creado_por ? ` · ${o.creado_por}` : ''}</>} />
                    <Celda etiqueta="Proveedor"><b>{o.proveedor}</b>{o.almacen && <small className={SUB}>Entrega: {o.almacen}</small>}</Celda>
                    <Celda etiqueta="Estado"><Insignia tono={tonoDe(e.tono)} icono={e.ico}>{e.l}</Insignia></Celda>
                    <Celda etiqueta="Avance">{o.estado === 'cancelada' || o.estado === 'borrador' ? <small className={SUB}>{o.lineas_n} artículo(s)</small>
                      : <span className="grid w-full max-w-24 gap-1"><MiniMedidor valor={hechas} total={Math.max(1, o.lineas_n)} /><small className={SUB}>{hechas} de {o.lineas_n}</small></span>}</Celda>
                    <Celda etiqueta="Total" num><b>{rd(o.total)}</b></Celda>
                    <CeldaAcciones>
                      <BotonIcono icono="file-text" etiqueta={`PDF de ${o.numero}`} onClick={() => pdf(o)} />
                      <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menu(x.currentTarget, o)} /></CeldaAcciones>
                  </Fila>); })}
            </Tabla>}
      </Lista>
    </Apilado>
  );
}
