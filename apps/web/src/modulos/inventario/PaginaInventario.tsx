import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FILTROS_INV0, ORDENES_INV, VISTAS_INV, type ArticuloInv, type FiltrosInv, type OrdenCompraDet, type VistaInv } from '@ecovita/shared';
import { abrirMenu, AccionesCabecera, Boton, BotonIcono, FranjaResumen, Icono, nf, Paginacion, PestanasGoo, toast, type ItemMenu } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { eliminar, estatus, revertir } from './acciones';
import { FiltrosInvBar, type PonerInv } from './Filtros';
import { Kardex } from './Kardex';
import { ModalAlmacenes } from './ModalAlmacenes';
import { ModalArticulo, type PedidoArt } from './ModalArticulo';
import { ModalCatalogo } from './ModalCatalogo';
import { ModalConteo } from './ModalConteo';
import { ModalMov } from './ModalMov';
import { ModalReportes, type PedidoRep } from './ModalReportes';
/** rep-3: Reportes › Inventario abre aquí un reporte ya elegido (?reporte=vencimientos…). */
const REP_URL = ['existencias', 'reposicion', 'movimientos', 'consumo', 'vencimientos', 'conteo'];
import { PulsoInv, cifrasInv } from './Pulso';
import { TablaArt, type AccionesArt } from './TablaArt';
import { TablaMovs } from './TablaMovs';
import { ListaOrdenes } from './compras/ListaOrdenes';
import { ModalOrden, type PedidoOC } from './compras/ModalOrden';
import { ModalProveedores } from './compras/ModalProveedores';
import { ModalRecibir } from './compras/ModalRecibir';
import { PanelOrden } from './compras/PanelOrden';
import { ModalInsumos } from './estudios/ModalInsumos';
import { err, rd } from './util';
import './inventario.css';
import './inventario-2.css';
import './compras/compras.css';

/**
 * Inventario médico: cifras con su «Resumen», requiere atención, vistas con conteo, filtros en la URL, existencias
 * o bitácora de movimientos, kardex, artículo, entrada y salida de varias líneas con escaneo y firmas, conteo físico, catálogo
 * sugerido, reportes PDF, CSV y Excel. Filtros en la URL: ?vista ?q ?categoria ?area ?orden ?tipo ?desde ?hasta ?p ?id ?nuevo ?mov.
 */
function deUrl(sp: URLSearchParams): FiltrosInv {
  const g = (k: string) => sp.get(k) ?? '', v = g('vista'), o = g('orden'), t = g('tipo');
  return { ...FILTROS_INV0, vista: VISTAS_INV.some((x) => x[0] === v) || v === 'compras' ? v as VistaInv : 'todos', q: g('q'), categoria: g('categoria'), area: g('area'),
    orden: ORDENES_INV.some((x) => x[0] === o) ? o as FiltrosInv['orden'] : 'nombre', tipo: ['entrada', 'salida', 'ajuste', 'transferencia'].includes(t) ? t as FiltrosInv['tipo'] : '', desde: g('desde'), hasta: g('hasta'), almacen: Number(g('almacen')) || 0 };
}
const comprobante = (n: string) => void import('./pdf/acciones').then((m) => m.verComprobante(n)).catch((e: Error) => toast('error', e.message));

export default function PaginaInventario() {
  const [sp, setSp] = useSearchParams(), f = deUrl(sp), page = Number(sp.get('p')) || 1, kid = Number(sp.get('id')) || null;
  const [q, setQ] = useState(f.q), [sel, setSel] = useState<number[]>([]);
  const [art, setArt] = useState<PedidoArt | null>(sp.has('nuevo') ? {} : null), [mov, setMov] = useState<api.PedidoMov | null>(sp.get('mov') === 'entrada' || sp.get('mov') === 'salida' ? { tipo: sp.get('mov') as 'entrada' } : null);
  const [ins, setIns] = useState(() => sp.get('insumos') === '1'), [oc, setOc] = useState<PedidoOC | null>(null), [rec, setRec] = useState<OrdenCompraDet | null>(null), [provs, setProvs] = useState(false), ocId = Number(sp.get('oc')) || null;
  const [conteo, setConteo] = useState(false), [cat, setCat] = useState(false), [rep, setRep] = useState<PedidoRep | null>(() => (REP_URL.includes(sp.get('reporte') ?? '') ? { tipo: sp.get('reporte') as PedidoRep['tipo'] } : null)), [alms, setAlms] = useState(false);
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
  const { datos: r } = useConsulta(api.CLAVE_RES, api.resumen, { mantener: true, cadaMs: 30_000 });
  const kv = api.claveVistas(f), { datos: cuenta } = useConsulta(kv, () => api.vistas(kv), { mantener: true, cadaMs: 30_000 });
  const kl = api.claveLista(f, page), esMov = f.vista === 'movimientos', esOC = (f.vista as string) === 'compras';
  const lista = useConsulta<api.PaginaArt | api.PaginaMov>(esOC ? '' : kl, () => (esMov ? api.listaMov(kl) : api.listaArt(kl)), { mantener: true, cadaMs: 30_000, activa: !esOC });
  const urlSet = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [k, v] of Object.entries(c)) { if (v === '' || v == null || v === 0) n.delete(k); else n.set(k, String(v)); } setSp(n, { replace: true }); };
  const poner: PonerInv = (c) => {
    const n = new URLSearchParams(sp); n.delete('p');
    for (const [k, v] of Object.entries(c)) { if (!v || (k === 'vista' && v === 'todos') || (k === 'orden' && v === 'nombre')) n.delete(k); else n.set(k, String(v)); }
    setSp(n, { replace: true }); setSel([]);
  };
  const quitar = () => { setQ(''); poner({ q: '', categoria: '', area: '', almacen: 0, orden: 'nombre', tipo: '', desde: '', hasta: '' }); };
  const listo = useCallback(() => { api.refrescar(); setSel([]); }, []);
  const ver = (id: number | null) => urlSet({ id });
  const irLista = () => document.getElementById('ivLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  // Al elegir una vista desde las cifras o el pulso se baja hasta su barra, para ver cuál quedó activa (app-7 P1)
  const irVista = () => document.querySelector('main .iv-vistas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (sp.has('nuevo') || sp.has('mov')) urlSet({ nuevo: null, mov: null }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLInputElement | null, escribiendo = ae?.isContentEditable || /TEXTAREA|SELECT/.test(ae?.tagName ?? '') || (ae?.tagName === 'INPUT' && !/checkbox|radio|button/.test(ae.type));
      if (e.key === '/' && !escribiendo && !document.querySelector('.ck-modal-ov, .ck-modal-ov.is-open, .ck-drawer.is-open')) { e.preventDefault(); document.getElementById('ivBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  // mientras llega la otra vista se conservan los datos previos: solo sirven si son del mismo tipo (artículos o movimientos)
  const p = op.perm, d = lista.datos && ('entradas_valor' in lista.datos) === esMov ? lista.datos : undefined, hayFiltro = !!(f.q || f.categoria || f.area || f.almacen || f.tipo || f.desde || f.hasta);
  const moverA = (tipo: 'entrada' | 'salida', as: ArticuloInv[], sub?: string) => setMov({ tipo, subtipo: sub, articulos: as.map((a) => ({ a, cantidad: tipo === 'entrada' && a.sugerido > 0 ? a.sugerido : 1 })) });
  const acc: AccionesArt = {
    ver, editar: (a) => setArt({ a }), duplicar: (a) => setArt({ a, duplicar: true }), mover: (t, as) => moverA(t, as),
    estatus: (a, e) => void estatus(a, e).then((ok) => ok && listo()), eliminar: (ids) => void eliminar(ids, ids.length === 1 ? (d?.items as ArticuloInv[] | undefined)?.find((x) => x.id === ids[0])?.nombre : undefined).then((ok) => ok && listo()),
  };
  const seleccion = esMov ? [] : ((d?.items ?? []) as ArticuloInv[]).filter((a) => sel.includes(a.id));
  const descargar = (fn: () => Promise<void>) => void fn().catch((e) => toast('error', err(e, 'No se pudo exportar.')));
  const mas: ItemMenu[] = [
    p.exportar && { ico: 'file-spreadsheet', txt: 'Exportar la lista a Excel', fn: () => descargar(() => import('./excel').then((m) => m.excelInv(f))) },
    p.exportar && { ico: 'file-down', txt: 'Exportar la lista a CSV', fn: () => descargar(() => api.bajarCsv(f)) },
    p.mover && '-', p.mover && { ico: 'arrow-right-left', txt: 'Transferir entre almacenes…', fn: () => setMov({ tipo: 'transferencia' }) },
    { ico: 'warehouse', txt: 'Almacenes…', fn: () => setAlms(true) },
    { ico: 'truck', txt: 'Proveedores…', fn: () => setProvs(true) },
    { ico: 'scan-line', txt: 'Insumos por estudio…', fn: () => setIns(true) },
    p.editar && { ico: 'clipboard-list', txt: 'Nueva orden de compra…', fn: () => setOc({}) },
    p.editar && '-', p.editar && { ico: 'library-big', txt: 'Cargar catálogo sugerido…', fn: () => setCat(true) },
    '-', { ico: 'rotate-ccw', txt: 'Actualizar ahora', fn: listo },
  ];
  const vistas = VISTAS_INV.map(([v, l, ico, c]) => ({ valor: v, etiqueta: l, icono: ico, color: c, contador: v === 'movimientos' ? undefined : cuenta?.[v] || undefined,
    aviso: (v === 'agotados' && cuenta?.agotados) || (v === 'vencer' && cuenta?.vencer) ? 'danger' as const : v === 'reponer' && cuenta?.reponer ? 'warn' as const : undefined }))
    .concat([{ valor: 'compras' as VistaInv, etiqueta: 'Órdenes de compra', icono: 'clipboard-list', color: '#0e7490', contador: undefined, aviso: undefined }]);
  return (
    <div className="ck-page ck-apilado iv-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="warehouse" /></span> Inventario médico</h1>
          <p className="ck-sub">Insumos, contrastes y materiales del centro: existencias, kardex, entradas y salidas con comprobante, conteo físico y reportes.</p></div>
        <AccionesCabecera mas={mas} etiquetaMas="Más opciones" celular={[
          { ico: 'file-chart-column', txt: 'Reportes', fn: () => setRep({}) },
          p.mover && { ico: 'clipboard-check', txt: 'Conteo físico', fn: () => setConteo(true) },
          p.mover && { ico: 'package-minus', txt: 'Salida', fn: () => setMov({ tipo: 'salida' }) },
          p.mover && { ico: 'package-plus', txt: 'Entrada', fn: () => setMov({ tipo: 'entrada' }) }]}>
          <Boton variante="ghost" icono="file-chart-column" onClick={() => setRep({})}>Reportes</Boton>
          {p.mover && <Boton variante="ghost" icono="clipboard-check" onClick={() => setConteo(true)}>Conteo físico</Boton>}
          {p.mover && <Boton variante="soft" icono="package-minus" className="iv-btn-salida" onClick={() => setMov({ tipo: 'salida' })}>Salida</Boton>}
          {p.mover && <Boton variante="soft" icono="package-plus" className="iv-btn-entrada" onClick={() => setMov({ tipo: 'entrada' })}>Entrada</Boton>}
          {p.editar && <Boton variante="primary" icono="plus" onClick={() => setArt({})}>Nuevo artículo</Boton>}
        </AccionesCabecera>
      </header>
      <PestanasGoo className="iv-vistas" controla="ivLista" etiqueta="Vista del inventario" activa={f.vista} onCambiar={(v) => poner({ vista: v as VistaInv })} pestanas={vistas} />
      <FranjaResumen titulo="Pulso del inventario" cifras={cifrasInv(r, (v) => { poner({ vista: v }); irVista(); })}
        meta={<span className="ck-live" title="Se actualiza solo cada 30 segundos"><span className="ck-live__dot" /><span>En vivo</span></span>}>
        {(cerrar) => <PulsoInv r={r} vista={(v) => { cerrar(); poner({ vista: v }); irVista(); }} ver={(id) => { cerrar(); ver(id); }}
          acc={{ mover: p.mover, reponer: (a) => { cerrar(); moverA('entrada', [a], 'compra'); }, salida: (a) => { cerrar(); moverA('salida', [a], 'vencido'); },
            compras: () => void import('./pdf/acciones').then((m) => m.verReporte('reposicion', {})).catch((e: Error) => toast('error', e.message)),
            orden: p.editar ? (as) => { cerrar(); setOc({ articulos: as }); } : undefined }} />}
      </FranjaResumen>
      <section className="ck-apilado" id="ivLista">
        {esOC ? <ListaOrdenes puede={p} ver={(id) => urlSet({ oc: id })} nueva={() => setOc({})} proveedores={() => setProvs(true)} /> : <>
        <FiltrosInvBar f={f} op={op} r={r} q={q} setQ={setQ} poner={poner} quitar={quitar} />
        <div className="ck-card ck-lista iv-lista">
          <div className="ck-lista__tools">
            <div>{seleccion.length > 0 ? <div className="ck-bulk">
              <span className="ck-bulk__count">{nf(seleccion.length)} seleccionado(s)</span>
              {p.mover && <Boton variante="soft" tamano="sm" icono="package-plus" onClick={() => moverA('entrada', seleccion)}>Entrada</Boton>}
              {p.mover && <Boton variante="soft" tamano="sm" icono="package-minus" onClick={() => moverA('salida', seleccion.filter((a) => a.stock_actual > 0))}>Salida</Boton>}
              {p.editar && <Boton variante="soft" tamano="sm" icono="clipboard-list" onClick={() => setOc({ articulos: seleccion })}>Orden de compra</Boton>}
              {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => acc.eliminar(seleccion.map((a) => a.id))}>Eliminar</Boton>}
              <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
            </div> : <span className="ck-count iv-hint">{esMov ? 'Cada movimiento tiene su comprobante · 20 por página' : 'Toca un artículo para ver su kardex · 15 por página'}</span>}</div>
            <div className="ck-lista__der">
              {lista.actualizando && <span className="iv-vivo" aria-label="Actualizando" />}
              {d && (esMov ? <span className="ck-count"><b>{nf(d.total)}</b> movimiento(s) · <span className="iv-mas">+{rd((d as api.PaginaMov).entradas_valor)}</span> · <span className="iv-menos">−{rd((d as api.PaginaMov).salidas_valor)}</span></span>
                : <span className="ck-count"><b>{nf(d.total)}</b> artículo(s) · {rd((d as api.PaginaArt).valor)}</span>)}
            </div>
          </div>
          {lista.error && !d ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="triangle-alert" /></div><div className="ck-empty__t">No se pudo cargar el inventario</div>
              <div className="ck-empty__s">{lista.error}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void lista.recargar()}>Reintentar</Boton></div>
            : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : esMov ? <TablaMovs d={d as api.PaginaMov} op={op} filtrado={hayFiltro} limpiar={quitar} ver={ver} comprobante={comprobante} revertir={(m) => void revertir(m).then((ok) => ok && listo())} />
            : <TablaArt d={d as api.PaginaArt} op={op} vista={f.vista} sel={sel} setSel={setSel} filtrado={hayFiltro} limpiar={quitar} acc={acc} nuevo={() => setArt({})} catalogo={() => setCat(true)} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n}
            onIr={(n) => { urlSet({ p: n > 1 ? n : null }); irLista(); }} />}
        </div></>}
      </section>
      <Kardex id={kid} op={op} onCerrar={() => ver(null)} mover={(t, as) => moverA(t, as)} transferir={(a, almacen, lote) => setMov({ tipo: 'transferencia', almacen_id: almacen, articulos: [{ a, lote_id: lote }] })} editar={(a) => setArt({ a })} comprobante={comprobante}
        revertir={(m) => void revertir(m).then((ok) => ok && listo())} />
      <ModalArticulo pedido={art} op={op} onCerrar={() => setArt(null)} alGuardar={(id) => ver(id)} />
      <ModalMov pedido={mov} op={op} onCerrar={() => setMov(null)} comprobante={comprobante} />
      <ModalConteo abierto={conteo} op={op} onCerrar={() => setConteo(false)} hoja={(x, ciego) => void import('./pdf/acciones').then((m) => m.verReporte('conteo', { ...x, ciego })).catch((e: Error) => toast('error', e.message))} />
      <ModalCatalogo abierto={cat} onCerrar={() => setCat(false)} />
      <ModalReportes pedido={rep} op={op} onCerrar={() => setRep(null)} />
      <ModalAlmacenes abierto={alms} op={op} onCerrar={() => setAlms(false)} />
      <ModalOrden pedido={oc} op={op} onCerrar={() => setOc(null)} listo={(id) => urlSet({ vista: 'compras', oc: id })} proveedores={() => setProvs(true)} />
      <PanelOrden id={ocId} op={op} onCerrar={() => urlSet({ oc: null })} editar={(o) => setOc({ editar: o })} recibir={setRec} comprobante={comprobante} />
      <ModalRecibir orden={rec} op={op} onCerrar={() => setRec(null)} listo={(n) => comprobante(n)} />
      <ModalProveedores abierto={provs} puede={p.editar} onCerrar={() => setProvs(false)} />
      <ModalInsumos abierto={ins} op={op} onCerrar={() => setIns(false)} />
    </div>
  );
}
