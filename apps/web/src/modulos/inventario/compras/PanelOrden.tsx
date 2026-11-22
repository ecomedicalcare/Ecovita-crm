import { useState } from 'react';
import { ESTADOS_OC, type OpcionesInv, type OrdenCompraDet } from '@ecovita/shared';
import { BarraViva, Boton, BotonIcono, BotonMantener, Icono, LineaTiempo, Panel, SelloValidado, toast, type EventoTiempo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveOrden, enviar, orden } from '../api';
import { cant, err, hora, rd } from '../util';

/**
 * Detalle de una orden de compra (inventario-3): proveedor, avance de la recepción, líneas con lo pedido, lo recibido y lo
 * pendiente, entradas con que se recibió y su historia. Acciones según el estado: editar y enviar (borrador), recibir
 * (enviada / en parte), cancelar (mantener presionado, con motivo) y PDF. Recibida completa lleva el sello «RECIBIDA».
 */
interface Props { id: number | null; op: OpcionesInv; onCerrar: () => void; editar: (o: OrdenCompraDet) => void; recibir: (o: OrdenCompraDet) => void; comprobante: (n: string) => void }

export function PanelOrden({ id, op, onCerrar, editar, recibir, comprobante }: Props) {
  const { datos, error } = useConsulta(id ? claveOrden(id) : '', () => orden(id!), { activa: !!id });
  const o = datos && datos.id === id ? datos : null, e = o ? ESTADOS_OC[o.estado] : null;
  const [motivo, setMotivo] = useState(''), [cancelando, setCancelando] = useState(false);
  const accion = (a: 'enviar' | 'cancelar' | 'reabrir') => void enviar<{ msg: string }>('estado_orden', { id, accion: a, motivo }).then((r) => { toast('ok', r.msg); setCancelando(false); setMotivo(''); })
    .catch((x) => toast('error', err(x)));
  const pdf = () => void import('../pdf/acciones').then((m) => m.verOrden(id!)).catch((x: Error) => toast('error', x.message));
  const pedido = o?.lineas.reduce((s, l) => s + l.cantidad, 0) ?? 0, llego = o?.lineas.reduce((s, l) => s + l.recibida, 0) ?? 0;
  const eventos: EventoTiempo[] = o ? [
    { titulo: 'Orden creada', fecha: hora(o.creado_en), detalle: o.creado_por, icono: 'file-pen', tono: 'info' },
    ...(o.enviada_en ? [{ titulo: 'Enviada al proveedor', fecha: hora(o.enviada_en), icono: 'send', tono: 'info' as const }] : []),
    ...o.entradas.map((n) => ({ titulo: <>Recibido en <button type="button" className="iv-oc__link" onClick={() => comprobante(n)}>{n}</button></>, icono: 'package-check', tono: 'ok' as const })),
    ...(o.estado === 'cancelada' ? [{ titulo: 'Cancelada', detalle: o.motivo_cancelacion, fecha: o.cerrada_en ? hora(o.cerrada_en) : undefined, icono: 'ban', tono: 'danger' as const }] : []),
    ...(o.estado === 'recibida' && o.cerrada_en ? [{ titulo: 'Recibida completa', fecha: hora(o.cerrada_en), icono: 'circle-check', tono: 'ok' as const }] : []),
  ] : [];
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} acento="#0e7490" antetitulo="Orden de compra" iconoAntetitulo="clipboard-list" ancho
      nombre={o ? o.numero : error ? 'No se pudo abrir la orden' : 'Cargando…'}
      meta={o && e && <span className="iv-dr-meta"><span className={`ck-tag${e.tono ? ` ck-tag--${e.tono}` : ''}`}><Icono n={e.ico} /> {e.l}</span><span><Icono n="truck" /> {o.proveedor}</span>
        {o.almacen && <span><Icono n="warehouse" /> {o.almacen}</span>}{o.fecha_esperada && <span><Icono n="calendar" /> {o.fecha_esperada.split('-').reverse().join('/')}</span>}</span>}
      pie={o && <>
        <BotonIcono icono="file-text" etiqueta="Ver PDF de la orden" onClick={pdf} />
        {o.estado === 'borrador' && op.perm.editar && <Boton variante="ghost" icono="pencil" onClick={() => editar(o)}>Editar</Boton>}
        {o.estado === 'borrador' && op.perm.editar && <Boton variante="primary" icono="send" onClick={() => accion('enviar')}>Marcar enviada</Boton>}
        {['enviada', 'parcial'].includes(o.estado) && op.perm.mover && <Boton variante="primary" icono="package-check" onClick={() => recibir(o)}>Recibir</Boton>}
        {o.estado === 'cancelada' && o.entradas.length === 0 && op.perm.editar && <Boton variante="ghost" icono="rotate-ccw" onClick={() => accion('reabrir')}>Reabrir</Boton>}
        {['borrador', 'enviada', 'parcial'].includes(o.estado) && op.perm.editar && !cancelando && <Boton variante="danger-ghost" icono="ban" onClick={() => setCancelando(true)}>Cancelar orden</Boton>}</>}>
      {!o ? (error ? <p className="iv-txt">{error}</p> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>) : (
        <div className="iv-kardex iv-ocd">
          {cancelando && <section className="iv-ocd__cancel"><h4><Icono n="ban" /> Cancelar la orden</h4>
            <textarea className="ck-input" rows={2} maxLength={300} value={motivo} onChange={(x) => setMotivo(x.target.value)} placeholder="Motivo (el proveedor no tiene, cambió el precio…)" aria-label="Motivo de la cancelación" />
            <div className="iv-ocd__cancel-a"><Boton variante="ghost" onClick={() => setCancelando(false)}>No cancelar</Boton>
              <BotonMantener icono="ban" disabled={!motivo.trim()} onConfirmar={() => accion('cancelar')}>Mantén para cancelar</BotonMantener></div></section>}
          <div className="iv-ocd__hero">
            <div><span className="ck-lbl">Total</span><b className="iv-hero__n">{rd(o.total)}</b><small>{o.lineas_n} artículo(s)</small></div>
            {o.estado === 'recibida' ? <SelloValidado texto="RECIBIDA" tono="ok" detalle={o.cerrada_en ? hora(o.cerrada_en) : undefined} />
              : o.estado !== 'borrador' && o.estado !== 'cancelada' && <div className="iv-ocd__av"><BarraViva valor={llego} max={pedido || 1} texto={`Llegó ${cant(llego)} de ${cant(pedido)}`} /></div>}
          </div>
          <section><h4><Icono n="list" /> Artículos</h4>
            <div className="iv-lotes" role="table" aria-label="Artículos de la orden">
              <div className="iv-lotes__f is-cab iv-ocd__f" role="row"><span>Artículo</span><span>Pedido</span><span>Recibido</span><span>Costo</span><span>Subtotal</span></div>
              {o.lineas.map((l) => (
                <div key={l.id} className={`iv-lotes__f iv-ocd__f${l.pendiente <= 0 ? ' is-ok' : ''}`} role="row">
                  <span><b>{l.nombre}</b><small className="ck-code">{l.codigo}</small></span><span>{cant(l.cantidad)} <small className="iv-uni">{l.unidad}</small></span>
                  <span className={l.pendiente <= 0 ? 'iv-mas' : l.recibida > 0 ? 'iv-vence is-warn' : 'ck-muted'}>{cant(l.recibida)}{l.pendiente > 0 && l.recibida > 0 ? ` (faltan ${cant(l.pendiente)})` : ''}</span>
                  <span>{rd(l.costo_unitario)}</span><span><b>{rd(l.subtotal)}</b></span></div>))}
            </div></section>
          {o.notas && <section><h4><Icono n="message-square" /> Notas para el proveedor</h4><p className="iv-txt">{o.notas}</p></section>}
          <section><h4><Icono n="history" /> Historia</h4><LineaTiempo eventos={eventos} /></section>
          <section><h4><Icono n="truck" /> Proveedor</h4>
            <div className="iv-kv">{([['Nombre', o.proveedor], ['RNC', o.proveedor_rnc], ['Teléfono', o.proveedor_tel], ['Correo', o.proveedor_correo]] as const).filter(([, x]) => x)
              .map(([k, x]) => <div key={k}><span>{k}</span><b>{x}</b></div>)}</div></section>
        </div>)}
    </Panel>
  );
}
