import { useState } from 'react';
import { ESTADOS_OC, type OpcionesInv, type OrdenCompraDet } from '@ecovita/shared';
import { BarraViva, Boton, BotonIcono, BotonMantener, CampoArea, Cargando, Codigo, Icono, LineaTiempo, Panel, SelloValidado, toast, type EventoTiempo } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { ACCIONES, DATOS, MAS, RENGLON, RENGLON_CAB, SECCION, SUB, UNI } from '../clases';
import { useConsulta } from '@/lib/consulta';
import { claveOrden, enviar, orden } from '../api';
import { cant, err, hora, rd, tonoDe } from '../util';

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
    ...o.entradas.map((n) => ({ titulo: <>Recibido en <button type="button" className="cursor-pointer border-0 bg-transparent p-0 font-extrabold text-primary underline underline-offset-2 dark:text-primary-claro" onClick={() => comprobante(n)}>{n}</button></>, icono: 'package-check', tono: 'ok' as const })),
    ...(o.estado === 'cancelada' ? [{ titulo: 'Cancelada', detalle: o.motivo_cancelacion, fecha: o.cerrada_en ? hora(o.cerrada_en) : undefined, icono: 'ban', tono: 'danger' as const }] : []),
    ...(o.estado === 'recibida' && o.cerrada_en ? [{ titulo: 'Recibida completa', fecha: hora(o.cerrada_en), icono: 'circle-check', tono: 'ok' as const }] : []),
  ] : [];
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} antetitulo="Orden de compra" iconoAntetitulo="clipboard-list" ancho
      nombre={o ? o.numero : error ? 'No se pudo abrir la orden' : 'Cargando…'}
      meta={o && e && <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1 [&_svg]:size-3.5"><Insignia tono={tonoDe(e.tono)} icono={e.ico}>{e.l}</Insignia><span><Icono n="truck" /> {o.proveedor}</span>
        {o.almacen && <span><Icono n="warehouse" /> {o.almacen}</span>}{o.fecha_esperada && <span><Icono n="calendar" /> {o.fecha_esperada.split('-').reverse().join('/')}</span>}</span>}
      pie={o && <>
        <BotonIcono icono="file-text" etiqueta="Ver PDF de la orden" onClick={pdf} />
        {o.estado === 'borrador' && op.perm.editar && <Boton variante="ghost" icono="pencil" onClick={() => editar(o)}>Editar</Boton>}
        {o.estado === 'borrador' && op.perm.editar && <Boton variante="primary" icono="send" onClick={() => accion('enviar')}>Marcar enviada</Boton>}
        {['enviada', 'parcial'].includes(o.estado) && op.perm.mover && <Boton variante="primary" icono="package-check" onClick={() => recibir(o)}>Recibir</Boton>}
        {o.estado === 'cancelada' && o.entradas.length === 0 && op.perm.editar && <Boton variante="ghost" icono="rotate-ccw" onClick={() => accion('reabrir')}>Reabrir</Boton>}
        {['borrador', 'enviada', 'parcial'].includes(o.estado) && op.perm.editar && !cancelando && <Boton variante="danger-ghost" icono="ban" onClick={() => setCancelando(true)}>Cancelar orden</Boton>}</>}>
      {!o ? (error ? <Vacio caso="error" titulo="No se pudo abrir la orden" detalle={error} /> : <Cargando />) : (
        <div className="flex flex-col gap-6">
          {cancelando && <section className="grid gap-2 rounded-lg border border-destructive/35 bg-destructive/5 p-4"><h3 className={cn(SECCION, 'm-0 text-destructive-texto')}><Icono n="ban" /> Cancelar la orden</h3>
            <CampoArea etiqueta="Motivo de la cancelación" rows={2} maxLength={300} value={motivo} onChange={(x) => setMotivo(x.target.value)} placeholder="El proveedor no tiene, cambió el precio…" />
            <div className={ACCIONES}><Boton variante="ghost" onClick={() => setCancelando(false)}>No cancelar</Boton>
              <BotonMantener icono="ban" disabled={!motivo.trim()} onConfirmar={() => accion('cancelar')}>Mantén para cancelar</BotonMantener></div></section>}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-muted p-4">
            <div className="grid gap-1"><span className={SUB}>Total</span><b className="text-3xl leading-none font-extrabold tracking-tight tabular-nums">{rd(o.total)}</b><small className={SUB}>{o.lineas_n} artículo(s)</small></div>
            {o.estado === 'recibida' ? <SelloValidado texto="RECIBIDA" tono="ok" detalle={o.cerrada_en ? hora(o.cerrada_en) : undefined} />
              : o.estado !== 'borrador' && o.estado !== 'cancelada' && <div className="max-w-88 flex-1 basis-56"><BarraViva valor={llego} max={pedido || 1} texto={`Llegó ${cant(llego)} de ${cant(pedido)}`} /></div>}
          </div>
          <section><h3 className={SECCION}><Icono n="list" /> Artículos</h3>
            <div className="flex flex-col gap-1" role="table" aria-label="Artículos de la orden">
              <div className={cn(RENGLON, RENGLON_CAB, 'grid-cols-iv-orden max-sm:hidden')} role="row"><span role="columnheader">Artículo</span><span role="columnheader">Pedido</span><span role="columnheader">Recibido</span><span role="columnheader">Costo</span><span role="columnheader">Subtotal</span></div>
              {o.lineas.map((l) => (
                <div key={l.id} className={cn(RENGLON, 'grid-cols-2 sm:grid-cols-iv-orden', l.pendiente <= 0 ? 'bg-ok/7' : 'bg-muted')} role="row">
                  <span role="cell" className="col-span-full grid min-w-0 sm:col-span-1"><b>{l.nombre}</b><Codigo>{l.codigo}</Codigo></span><span role="cell">{cant(l.cantidad)} <small className={UNI}>{l.unidad}</small></span>
                  <span role="cell" className={l.pendiente <= 0 ? MAS : l.recibida > 0 ? 'font-bold text-aviso-texto' : SUB}>{cant(l.recibida)}{l.pendiente > 0 && l.recibida > 0 ? ` (faltan ${cant(l.pendiente)})` : ''}</span>
                  <span role="cell" className="tabular-nums">{rd(l.costo_unitario)}</span><span role="cell" className="tabular-nums"><b>{rd(l.subtotal)}</b></span></div>))}
            </div></section>
          {o.notas && <section><h3 className={SECCION}><Icono n="message-square" /> Notas para el proveedor</h3><p className="m-0 text-sm">{o.notas}</p></section>}
          <section><h3 className={SECCION}><Icono n="history" /> Historia</h3><LineaTiempo eventos={eventos} /></section>
          <section><h3 className={SECCION}><Icono n="truck" /> Proveedor</h3>
            <div className={DATOS}>{([['Nombre', o.proveedor], ['RNC', o.proveedor_rnc], ['Teléfono', o.proveedor_tel], ['Correo', o.proveedor_correo]] as const).filter(([, x]) => x)
              .map(([k, x]) => <div key={k}><span>{k}</span><b>{x}</b></div>)}</div></section>
        </div>)}
    </Panel>
  );
}
