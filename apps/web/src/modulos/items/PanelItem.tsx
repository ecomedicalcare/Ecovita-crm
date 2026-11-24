import type { ItemDet, OpcionesItems } from '@ecovita/shared';
import { totalItem } from '@ecovita/shared';
import { Boton, Icono, Panel } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveItem, imgDe, item } from './api';
import { NivelStock } from './NivelStock';
import { NIVEL, conStock, faltaStock, hace, margen, nivel, num, rd } from './util';

/** Ficha del ítem en el panel lateral (abrirFicha de item.js): precio y total al paciente, agenda, inventario, clasificación, codificación, cuentas y descripción. */
interface Props { id: number | null; op: OpcionesItems | undefined; onCerrar: () => void; editar: (id: number) => void; estatus: (it: ItemDet) => void; eliminar: (it: ItemDet) => void;
  pdf: (id: number, descargar: boolean) => void }

export function PanelItem({ id, op, onCerrar, editar, estatus, eliminar, pdf }: Props) {
  const { datos, error } = useConsulta(id ? claveItem(id) : '', () => item(id!), { activa: !!id });
  const it = datos && datos.id === id ? datos : null, prod = it?.tipo_item === 'producto', src = imgDe(it?.imagen ?? null);
  const kv = (l: string, v: React.ReactNode) => <div key={l} className="ck-kv"><span>{l}</span><b>{v || <span className="ck-muted">—</span>}</b></div>;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} antetitulo={it ? (prod ? 'Producto' : 'Servicio') : 'Ficha del ítem'} iconoAntetitulo={prod ? 'package' : 'stethoscope'} className="it-panel"
      nombre={it ? <span className="it-dr-nom"><span className={`it-globo is-${it.tipo_item}`} title={src ? 'Foto del ítem' : 'Sin foto'}>{src ? <img src={src} alt="" /> : <Icono n={prod ? 'package' : 'stethoscope'} />}</span><span>{it.nombre}</span></span> : error ? 'No se pudo abrir el ítem' : 'Cargando…'}
      meta={it && <span className="it-dr-meta"><span className="ck-code">{it.codigo}</span>
        <span className={`ck-tag${it.estatus === 'activo' ? ' ck-tag--ok' : ''}`}>{it.estatus === 'activo' ? 'Activo' : 'Inactivo'}</span>
        {it.actualizado_en && <span><Icono n="history" /> Editado {hace(it.actualizado_en)}</span>}</span>}
      pie={it && <>
        {op?.perm.editar && <Boton variante="primary" icono="pencil" onClick={() => editar(it.id)}>Editar</Boton>}
        <Boton variante="ghost" icono="download" onClick={() => pdf(it.id, true)}>Ficha PDF</Boton>
        {op?.perm.editar && <>
        <Boton variante="ghost" icono={it.estatus === 'activo' ? 'eye-off' : 'eye'} onClick={() => estatus(it)}>{it.estatus === 'activo' ? 'Desactivar' : 'Activar'}</Boton>
        <Boton variante="danger-ghost" icono="trash-2" onClick={() => eliminar(it)}>Eliminar</Boton></>}</>}>
      {!it ? (error ? <p className="ck-muted">{error}</p> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>) : (
        <div className="it-dr">
          {src && <div className="it-dr__img"><img src={src} alt="" /></div>}
          <section className="it-dr__precio"><h4><Icono n="badge-dollar-sign" /> Precio</h4>
            <div className="it-dr__fila"><div><span className="ck-lbl">Precio</span><b>{it.precio > 0 ? rd(it.precio) : 'Sin precio'}</b></div>
              <div><span className="ck-lbl">ITBIS</span><b>{it.itbis_pct > 0 ? `${num(it.itbis_pct)} %` : 'Exento'}</b></div>
              <div className="is-total"><span className="ck-lbl">Al paciente</span><b>{rd(totalItem(it.precio, it.itbis_pct))}</b></div></div>
            {!prod && <p className="it-dr__dur"><Icono n="clock" /> Ocupa <b>{it.duracion_minutos} min</b> en la agenda</p>}</section>
          {prod && conStock(it) && <Inventario it={it} />}
          <section><h4><Icono n="folder-tree" /> Clasificación</h4>
            <div className="ck-kvgrid">{kv('Categoría', it.categoria)}{kv('Subcategoría', it.subcategoria)}{kv('Item Unidad', it.unidad)}{kv('Marca', it.marca)}</div></section>
          <section><h4><Icono n="scan-barcode" /> Codificación</h4>
            <div className="ck-kvgrid">{kv('SKU', it.sku)}{kv('Código de barra', it.codigo_barra)}{kv('Referencia', it.referencia)}{kv('Código interno', it.codigo)}</div></section>
          {(it.cuenta_compra || it.cuenta_venta || it.cuenta_costo) && <section><h4><Icono n="landmark" /> Contabilidad</h4>
            <div className="ck-kvgrid">{it.cuenta_compra && kv('Cuenta de compra', it.cuenta_compra)}{it.cuenta_venta && kv('Cuenta de venta', it.cuenta_venta)}{it.cuenta_costo && kv('Cuenta de costo', it.cuenta_costo)}</div></section>}
          {it.descripcion && <section><h4><Icono n="file-text" /> Descripción</h4><p className="it-dr__desc">{it.descripcion}</p></section>}
        </div>)}
    </Panel>
  );
}

function Inventario({ it }: { it: ItemDet }) {
  const nv = NIVEL[nivel(it)], m = margen(it.precio, it.costo_promedio);
  return (
    <section><h4><Icono n="boxes" /> Inventario</h4>
      <div className="it-dr__stock" style={{ ['--k' as string]: nv.c }}><b>{num(it.stock_actual)}</b><span>{it.unidad_abrev || it.unidad || 'und.'} en existencia</span>
        <span className={`ck-tag ck-tag--${nv.tono}`}>{nv.l}</span></div>
      <div className="it-dr__nivel"><NivelStock it={it} /><small>{faltaStock(it)}</small></div>
      <div className="ck-kvgrid">
        <div className="ck-kv"><span>Stock mínimo</span><b>{num(it.stock_minimo)}</b></div><div className="ck-kv"><span>Costo promedio</span><b>{it.costo_promedio ? rd(it.costo_promedio) : '—'}</b></div>
        <div className="ck-kv"><span>Valor en existencia</span><b>{rd(it.stock_actual * it.costo_promedio)}</b></div><div className="ck-kv"><span>Margen sobre el precio</span><b>{m === null ? '—' : `${m} %`}</b></div></div>
    </section>
  );
}
