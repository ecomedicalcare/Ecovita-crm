import { Suspense, lazy, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { estadoVenta, METODOS_COBRO, type DocVenta } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Codigo, Icono, Tarjeta, confirmar, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthContext';
import * as api from '../api';
import { Resumen } from './Resumen';
import { VistaVivo } from './VistaVivo';
import { EcfEstado } from './EcfEstado';
import { Rejilla } from './Rejilla';
import { ENLACE, RENGLON, RENGLON_ENLACE, SUB, TITULO, tono } from '../clases';

/**
 * Vista de un documento emitido: cliente, comprobante, líneas, cobros y lo que se puede hacer según su estado (cobrar,
 * anular un cobro, anular, convertir una cotización, editarla), el PDF y el envío por correo o WhatsApp (fin-4b); con e-CF, su estado en la DGII (fin-5c1).
 */
const fd = (f: string) => new Date(f.length > 10 ? f : `${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

// Parte B · M4: los modales se cargan al abrirlos
const ModalAnular = lazy(() => import('./ModalAnular').then((x) => ({ default: x.ModalAnular })));
const ModalCobro = lazy(() => import('./ModalCobro').then((x) => ({ default: x.ModalCobro })));
const ModalEnviar = lazy(() => import('./ModalEnviar').then((x) => ({ default: x.ModalEnviar })));
const ModalNotaCredito = lazy(() => import('./ModalNotaCredito').then((x) => ({ default: x.ModalNotaCredito })));

export function Vista({ d, recargar }: { d: DocVenta; recargar: () => void }) {
  const { puede } = useAuth(), ir = useNavigate(), [modal, setModal] = useState<'' | 'cobro' | 'anular' | 'enviar' | 'nota'>(''), [oc, setOc] = useState(false);
  const cot = d.tipo === 'cotizacion', nc = d.tipo === 'nota_credito', cobrable = d.tipo === 'factura' && ['emitida', 'parcial', 'vencida'].includes(d.estado);
  // flu-2 / H3: nota de crédito a una factura vigente con algo por acreditar (si es e-CF, ya aceptado por la DGII)
  const acreditable = d.tipo === 'factura' && ['emitida', 'parcial', 'pagada', 'vencida'].includes(d.estado) && d.acreditables.some((l) => l.queda_monto > 0.004);
  const ecfListo = !d.ecf || ['aceptado', 'aceptado_condicional'].includes(d.ecf.estado), acreditada = d.tipo === 'factura' && d.acreditado > 0 && d.acreditado >= d.total - 0.005;
  const cerrar = (ok: boolean) => { setModal(''); if (ok) recargar(); };
  const convertir = async () => {
    setOc(true);
    try { const r = await api.convertir(d.id); toast('ok', r.mensaje); ir(`/ventas/${r.id}`); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOc(false); }
  };
  const anularCobro = async (cid: api.IdDoc, num: string) => {
    const r = await confirmar({ title: `¿Anular el cobro ${num}?`, text: 'El monto vuelve al saldo de la factura.', input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: 'Anular cobro',
      inputValidator: (v) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo (al menos 5 letras).' : null) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await api.anularCobro(cid, String(r.value))).mensaje); recargar(); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); }
  };
  /** Lo que se puede hacer con el documento según su estado (va debajo del total). */
  const acciones = <>
        {cobrable && puede('puede_crear_facturas') && <Boton variante="primary" icono="hand-coins" onClick={() => setModal('cobro')}>Cobrar</Boton>}
        {cot && !['aceptada', 'anulada'].includes(d.estado) && puede('puede_crear_facturas') && <>
          <Boton variante="primary" icono="receipt-text" ocupado={oc} onClick={convertir}>Convertir en factura</Boton>
          <BotonEnlace href={`/ventas/${d.publicId ?? d.id}?editar=1`} icono="pencil">Editar</BotonEnlace></>}
        {acreditable && puede('puede_anular_facturas') && <Boton variante="ghost" icono="undo-2" disabled={!ecfListo} onClick={() => setModal('nota')}
          title={ecfListo ? undefined : 'Espera a que la DGII acepte el e-CF de esta factura'}>Nota de crédito</Boton>}
        {!nc && d.acreditado === 0 && d.estado !== 'anulada' && d.estado !== 'aceptada' && puede('puede_anular_facturas') && <Boton variante="danger-ghost" icono="ban" onClick={() => setModal('anular')}>Anular</Boton>}
        {d.estado !== 'borrador' && <div className="grid grid-cols-vt-botones gap-2 *:justify-center">
          <Boton variante="ghost" icono="file-text" onClick={() => void api.abrirPdf(d.publicId ?? d.id)}>PDF</Boton>
          <Boton variante="ghost" icono="printer" onClick={() => void api.imprimirTicket(d.publicId ?? d.id)}>Ticket</Boton>
          {d.tipo === 'factura' && !!d.paciente_id && d.estado !== 'anulada' && <Boton variante="ghost" icono="qr-code" onClick={() => void import('../../docmed/pdf/recibo').then((x) => x.abrirTicket('factura', d.id))}>Ticket del portal</Boton>}
          {d.estado !== 'anulada' && <Boton variante="ghost" icono="send" onClick={() => setModal('enviar')}>Enviar</Boton>}</div>}
  </>;
  const [et, t] = acreditada ? ['Acreditada', 'info'] : nc ? ['Nota de crédito', 'warn'] : estadoVenta(d.tipo, d.estado);
  return (
    <>
    <Rejilla lateral={<>
      <Resumen t={d.totales} moneda={d.moneda} titulo={cot ? 'Cotización' : nc ? 'Nota de crédito' : 'Factura'} extra={d.tipo === 'factura' && d.estado !== 'anulada' && <>
        {d.acreditado > 0 && <><dt>Acreditado</dt><dd>− {api.dinero(d.acreditado, d.moneda)}</dd></>}<dt>Cobrado</dt><dd>{api.dinero(d.pagado, d.moneda)}</dd>
        <dt><b className="text-foreground">Saldo</b></dt><dd><b className={d.saldo > 0 ? 'text-destructive-texto' : ''}>{api.dinero(d.saldo, d.moneda)}</b></dd></>}>
        {acciones}
      </Resumen>
      <VistaVivo doc={d} /></>}>
        {d.estado === 'anulada' && <Aviso tono="peligro" titulo="Anulada.">{d.motivo_anulacion}</Aviso>}
        <Tarjeta aria-label="Comprobante" clase="flex-row flex-wrap items-center gap-x-6 gap-y-2">
          <Insignia tono={tono(t)}>{et}</Insignia>
          {!cot && <Dato t={`NCF ${d.ncf_tipo}`}><Codigo>{d.ncf || 'Sin NCF'}</Codigo></Dato>}
          <Dato t="Fecha"><b>{fd(d.fecha)}</b></Dato>
          {d.vence && <Dato t={cot ? 'Válida hasta' : 'Vence'}><b className={d.estado === 'vencida' ? 'text-destructive-texto' : ''}>{fd(d.vence)}</b></Dato>}
          {d.documento_origen && <Dato t={nc ? 'Modifica la factura' : 'De la cotización'}>
            {nc && d.documento_origen_id ? <Link className={ENLACE} to={`/ventas/${d.documentoOrigenPublicId ?? d.documento_origen_id}`}>{d.documento_origen}</Link> : <b>{d.documento_origen}</b>}</Dato>}
          {nc && d.notas_credito[0] && <Dato t="NCF modificado"><Codigo>{d.notas_credito[0].ncf}</Codigo></Dato>}
          {d.por && <Dato t={cot ? 'Preparó' : 'Emitió'}><b>{d.por}</b></Dato>}
          {cot && d.aceptada_en && <Dato t="Aceptó el cliente"><b>{d.aceptada_nombre} · {fd(d.aceptada_en.slice(0, 10))} {d.aceptada_en.slice(11)}</b></Dato>}
        </Tarjeta>
        <Tarjeta aria-label="Cliente" clase="gap-4">
          <h2 className={TITULO}><Icono n="user-round" /> Cliente</h2>
          <div className="flex flex-wrap items-center gap-4"><CajaIcono icono={d.paciente_id ? 'heart-pulse' : d.contacto_id ? 'building-2' : 'user-round'} tamano="lg" />
            <div className="grid min-w-0 flex-1 basis-48"><b>{d.cliente_nombre}</b><small className={SUB}>{[d.cliente_rnc && `RNC/cédula ${d.cliente_rnc}`, d.cliente_correo, d.cliente_telefono].filter(Boolean).join(' · ') || 'Sin datos fiscales'}</small></div></div>
        </Tarjeta>
        <Tarjeta aria-label="Detalle" clase="gap-4">
          <h2 className={TITULO}><Icono n="list" /> Detalle</h2>
          <Detalle d={d} />
          {d.notas && <p className={`${SUB} m-0`}>{d.notas}</p>}
        </Tarjeta>
        {d.tipo === 'factura' && d.notas_credito.length > 0 && <Tarjeta aria-label="Notas de crédito" clase="gap-4">
          <h2 className={TITULO}><Icono n="undo-2" /> Notas de crédito</h2>
          <div>{d.notas_credito.map((n) => <Link key={n.id} to={`/ventas/${n.publicId ?? n.id}`} className={cn(RENGLON, RENGLON_ENLACE)}><CajaIcono icono="undo-2" tamano="lg" />
            <span className="grid min-w-0 flex-1 basis-40"><b className="tabular-nums">− {api.dinero(n.total, d.moneda)}</b><small className={SUB}>{[n.numero, n.ncf, fd(n.fecha), n.motivo].filter(Boolean).join(' · ')}</small></span>
            <Icono n="chevron-right" /></Link>)}</div>
        </Tarjeta>}
        {/* ag-4: la cita que creó (o cobró) esta factura, con su estudio en PACS y su evaluación */}
        {d.tipo === 'factura' && d.cita_id && d.estado !== 'anulada' && <Tarjeta aria-label="Agenda" clase="gap-4">
          <h2 className={TITULO}><Icono n="calendar-check" /> Agenda</h2>
          <Link className={cn(RENGLON, RENGLON_ENLACE)} to={`/agenda?cita=${d.cita_id}`}><CajaIcono icono="calendar-check" tamano="lg" />
            <span className="grid min-w-0 flex-1 basis-40"><b>Cita #{d.cita_id}</b><small className={SUB}>{d.paciente_atendido ? `Paciente atendido: ${d.paciente_atendido} · ` : ''}Sus estudios, PACS y evaluación se ven en el detalle de la cita</small></span>
            <Icono n="chevron-right" /></Link></Tarjeta>}
        {d.tipo === 'factura' && d.estado !== 'borrador' && <Tarjeta aria-label="Cobros" clase="gap-4">
          <h2 className={TITULO}><Icono n="hand-coins" /> Cobros</h2>
          {!d.cobros.length ? <p className={`${SUB} m-0`}>Todavía no tiene cobros.</p> : <div>{d.cobros.map((c) => {
            const m = METODOS_COBRO.find(([k]) => k === c.metodo);
            return <div key={c.id} className={cn(RENGLON, 'gap-4', c.anulado && 'opacity-55')}><CajaIcono icono={m?.[2] ?? 'wallet'} tamano="lg" />
              <span className="grid min-w-0 flex-1 basis-40"><b className={cn('tabular-nums', c.anulado && 'line-through')}>{api.dinero(c.monto, d.moneda)}</b><small className={SUB}>{[c.devolucion ? 'Devolución' : '', c.numero, m?.[1], c.referencia, fd(c.fecha), c.por, c.anulado ? 'Anulado' : ''].filter(Boolean).join(' · ')}</small></span>
              <BotonIcono icono="printer" etiqueta={`Imprimir el recibo ${c.numero}`} onClick={() => void api.imprimirTicket(d.publicId ?? d.id, c.id)} />
              {!c.anulado && !c.devolucion && puede('puede_anular_facturas') && <BotonIcono icono="undo-2" tono="danger" etiqueta={`Anular el cobro ${c.numero}`} onClick={() => anularCobro(c.publicId ?? c.id, c.numero)} />}</div>;
          })}</div>}
        </Tarjeta>}
        {d.ecf && <EcfEstado docId={d.publicId ?? d.id} e={d.ecf} recargar={recargar} cliente={{ rnc: d.cliente_rnc, nombre: d.cliente_nombre }} />}
    </Rejilla>
      <Suspense fallback={null}>
      {modal === 'cobro' && <ModalCobro id={d.id} saldo={d.saldo} moneda={d.moneda} onCerrar={cerrar} />}
      {modal === 'enviar' && <ModalEnviar d={d} onCerrar={cerrar} />}
      {modal === 'nota' && <ModalNotaCredito d={d} onCerrar={cerrar} />}
      {modal === 'anular' && <ModalAnular id={d.id} numero={d.numero} ncf={d.ncf} moneda={d.moneda} cobros={d.cobros.filter((c) => !c.anulado)} onCerrar={cerrar} />}
      </Suspense>
    </>
  );
}

/** Un dato del comprobante: rótulo chico arriba y el valor debajo. */
function Dato({ t, children }: { t: string; children: ReactNode }) {
  return <div className="grid min-w-0"><small className="text-2xs text-muted-foreground">{t}</small>{children}</div>;
}

/** Las líneas del documento emitido en una tabla de verdad (cabeceras y celdas para el lector de pantalla). */
function Detalle({ d }: { d: DocVenta }) {
  const CAB = 'py-2 text-2xs font-bold tracking-wide text-muted-foreground uppercase';
  return (
    <table className="w-full border-collapse text-sm">
      <thead><tr className="border-b border-border">
        <th scope="col" className={cn(CAB, 'text-left')}>Descripción</th><th scope="col" className={cn(CAB, 'pl-2 text-right max-xs:hidden')}>Cant.</th>
        <th scope="col" className={cn(CAB, 'pl-2 text-right max-sm:hidden')}>Precio</th><th scope="col" className={cn(CAB, 'pl-2 text-right')}>Total</th></tr></thead>
      <tbody>{d.lineas.map((l, i) => <tr key={i} className="border-b border-border align-top">
        <td className="py-2 wrap-anywhere">{l.descripcion}<small className={`${SUB} block`}><span className="xs:hidden">Cantidad {l.cantidad} · </span>{[l.descuento_pct ? `Descuento ${l.descuento_pct}%` : '', l.impuesto_tasa ? `ITBIS ${l.impuesto_tasa}%` : 'Exento'].filter(Boolean).join(' · ')}</small></td>
        <td className="py-2 pl-2 text-right tabular-nums max-xs:hidden">{l.cantidad}</td><td className="py-2 pl-2 text-right tabular-nums max-sm:hidden">{api.dinero(l.precio, d.moneda)}</td>
        <td className="py-2 pl-2 text-right tabular-nums">{api.dinero(l.total, d.moneda)}</td></tr>)}</tbody>
    </table>
  );
}
