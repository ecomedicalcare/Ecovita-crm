import { useState } from 'react';
import { AMBIENTES_ECF, ESTADO_ENVIO_ECF, type EnvioEcf } from '@ecovita/shared';
import { Boton, Icono, Tarjeta, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthContext';
import * as api from '../api';
import { ModalReenviar } from './ModalReenviar';
import { SUB, TITULO, tono } from '../clases';

/**
 * El e-CF en la DGII (fin-5c1), dentro de la factura: estado (por enviar, en proceso, aceptado, condicional, rechazado o
 * sin respuesta), ambiente, TrackId, código de seguridad, fecha de firma, los mensajes de la DGII y las acciones:
 * «Enviar ahora» / «Consultar estado» (sin esperar la cola) y bajar el XML firmado.
 */
const fh = (f: string | null) => (f ? new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }) : '');

export function EcfEstado({ docId, e, recargar, cliente }: { docId: api.IdDoc; e: EnvioEcf; recargar: () => void; cliente: { rnc: string; nombre: string } }) {
  const { puede } = useAuth(), [oc, setOc] = useState(false), [corregir, setCorregir] = useState(false), [t, tn, ic] = ESTADO_ENVIO_ECF[e.estado];
  const msj = e.mensajes.filter((m) => m.valor.trim()), final = ['aceptado', 'aceptado_condicional', 'rechazado', 'anulado'].includes(e.estado), amb = AMBIENTES_ECF.find(([k]) => k === e.ambiente)?.[1] ?? e.ambiente;
  const enviar = async () => {
    setOc(true);
    try { const r = await api.enviarEcf(docId); toast(r.estado === 'rechazado' ? 'error' : r.estado === 'aceptado' ? 'ok' : 'info', r.mensaje); recargar(); }
    catch (x) { toast('error', (x as Error).message); } finally { setOc(false); }
  };
  return (
    <Tarjeta aria-label="Facturación electrónica" clase="gap-4">
      <h2 className={cn(TITULO, 'flex-wrap')}><Icono n="shield-check" /> Facturación electrónica <Insignia tono={tono(tn)} icono={ic} className="ml-auto">{t}</Insignia></h2>
      <dl className="m-0 grid grid-cols-vt-datos gap-x-4 gap-y-2 [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:text-muted-foreground [&_dd]:m-0 [&_dd]:text-sm [&_dd]:wrap-anywhere [&>div]:min-w-0">
        <div><dt>e-NCF</dt><dd className="tabular-nums">{e.encf}</dd></div>
        <div><dt>Ambiente</dt><dd>{amb}{e.ambiente !== 'produccion' && <small className={SUB}> · no tiene validez fiscal</small>}</dd></div>
        <div><dt>Código de seguridad</dt><dd className="tabular-nums">{e.codigo_seguridad}</dd></div>
        <div><dt>Firmado</dt><dd>{e.fecha_firma}</dd></div>
        <div><dt>Envío</dt><dd>{e.resumen ? 'Resumen de consumo (RFCE)' : 'e-CF completo'}{e.track_id && <small className={SUB}> · TrackId {e.track_id}</small>}</dd></div>
        {(e.enviado_en || e.respondido_en) && <div><dt>{e.respondido_en ? 'Respondió' : 'Enviado'}</dt><dd>{fh(e.respondido_en ?? e.enviado_en)}{e.intentos > 1 && ` · ${e.intentos} intentos`}</dd></div>}
      </dl>
      {msj.length > 0 && <Aviso tono={tono(tn) === 'neutro' ? 'info' : (tono(tn) as 'info')} icono="message-square-warning">
        <ul className="m-0 grid list-none gap-1 p-0 wrap-anywhere">{msj.map((m, i) => <li key={i}>{m.codigo && <b>{m.codigo}</b>} {m.valor}</li>)}</ul></Aviso>}
      {e.estado === 'rechazado' && <p className={cn(SUB, 'm-0 flex gap-1 [&>svg]:mt-0.5 [&>svg]:flex-none')}><Icono n="info" /> Un e-NCF rechazado no se vuelve a usar. «Corregir y reenviar» le da un e-NCF nuevo a este mismo
        documento (con su cobro y su asiento) y lo envía otra vez; el rechazado queda anulado.</p>}
      <div className="flex flex-wrap gap-2">
        {!final && puede('puede_crear_facturas') && <Boton variante="primary" tamano="sm" icono={e.track_id ? 'refresh-cw' : 'send'} ocupado={oc} onClick={() => void enviar()}>{e.track_id ? 'Consultar estado' : 'Enviar ahora'}</Boton>}
        {e.estado === 'rechazado' && puede('puede_crear_facturas') && <Boton variante="primary" tamano="sm" icono="rotate-ccw" onClick={() => setCorregir(true)}>Corregir y reenviar</Boton>}
        <Boton variante="ghost" tamano="sm" icono="download" onClick={() => void api.bajarXmlEcf(docId, e.encf).catch((x: Error) => toast('error', x.message))}>XML firmado</Boton>
      </div>
      {corregir && <ModalReenviar docId={docId} encf={e.encf} rnc={cliente.rnc} nombre={cliente.nombre} onCerrar={(ok) => { setCorregir(false); if (ok) recargar(); }} />}
    </Tarjeta>
  );
}
