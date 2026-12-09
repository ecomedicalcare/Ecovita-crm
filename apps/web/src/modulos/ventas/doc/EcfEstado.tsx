import { useState } from 'react';
import { AMBIENTES_ECF, ESTADO_ENVIO_ECF, type EnvioEcf } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import * as api from '../api';
import { ModalReenviar } from './ModalReenviar';

/**
 * El e-CF en la DGII (fin-5c1), dentro de la factura: estado (por enviar, en proceso, aceptado, condicional, rechazado o
 * sin respuesta), ambiente, TrackId, código de seguridad, fecha de firma, los mensajes de la DGII y las acciones:
 * «Enviar ahora» / «Consultar estado» (sin esperar la cola) y bajar el XML firmado.
 */
const fh = (f: string | null) => (f ? new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' }) : '');

export function EcfEstado({ docId, e, recargar, cliente }: { docId: api.IdDoc; e: EnvioEcf; recargar: () => void; cliente: { rnc: string; nombre: string } }) {
  const { puede } = useAuth(), [oc, setOc] = useState(false), [corregir, setCorregir] = useState(false), [t, tono, ic] = ESTADO_ENVIO_ECF[e.estado];
  const msj = e.mensajes.filter((m) => m.valor.trim()), final = ['aceptado', 'aceptado_condicional', 'rechazado', 'anulado'].includes(e.estado), amb = AMBIENTES_ECF.find(([k]) => k === e.ambiente)?.[1] ?? e.ambiente;
  const enviar = async () => {
    setOc(true);
    try { const r = await api.enviarEcf(docId); toast(r.estado === 'rechazado' ? 'error' : r.estado === 'aceptado' ? 'ok' : 'info', r.mensaje); recargar(); }
    catch (x) { toast('error', (x as Error).message); } finally { setOc(false); }
  };
  return (
    <section className="ck-card ck-sec vt-sec vt-ecf" aria-label="Facturación electrónica">
      <h2><Icono n="shield-check" /> Facturación electrónica <span className={`ck-tag ck-tag--${tono}`}><Icono n={ic} /> {t}</span></h2>
      <dl className="vt-ecf__datos">
        <div><dt>e-NCF</dt><dd className="vt-num">{e.encf}</dd></div>
        <div><dt>Ambiente</dt><dd>{amb}{e.ambiente !== 'produccion' && <small className="vt-ecf__prueba"> · no tiene validez fiscal</small>}</dd></div>
        <div><dt>Código de seguridad</dt><dd className="vt-num">{e.codigo_seguridad}</dd></div>
        <div><dt>Firmado</dt><dd>{e.fecha_firma}</dd></div>
        <div><dt>Envío</dt><dd>{e.resumen ? 'Resumen de consumo (RFCE)' : 'e-CF completo'}{e.track_id && <small className="vt-ecf__track"> · TrackId {e.track_id}</small>}</dd></div>
        {(e.enviado_en || e.respondido_en) && <div><dt>{e.respondido_en ? 'Respondió' : 'Enviado'}</dt><dd>{fh(e.respondido_en ?? e.enviado_en)}{e.intentos > 1 && ` · ${e.intentos} intentos`}</dd></div>}
      </dl>
      {msj.length > 0 && <ul className={`vt-ecf__msj is-${tono}`}>{msj.map((m, i) => <li key={i}>{m.codigo && <b>{m.codigo}</b>} {m.valor}</li>)}</ul>}
      {e.estado === 'rechazado' && <p className="ck-hint"><Icono n="info" /> Un e-NCF rechazado no se vuelve a usar. «Corregir y reenviar» le da un e-NCF nuevo a este mismo
        documento (con su cobro y su asiento) y lo envía otra vez; el rechazado queda anulado.</p>}
      <div className="vt-ecf__acc">
        {!final && puede('puede_crear_facturas') && <Boton variante="primary" tamano="sm" icono={e.track_id ? 'refresh-cw' : 'send'} ocupado={oc} onClick={() => void enviar()}>{e.track_id ? 'Consultar estado' : 'Enviar ahora'}</Boton>}
        {e.estado === 'rechazado' && puede('puede_crear_facturas') && <Boton variante="primary" tamano="sm" icono="rotate-ccw" onClick={() => setCorregir(true)}>Corregir y reenviar</Boton>}
        <Boton variante="ghost" tamano="sm" icono="download" onClick={() => void api.bajarXmlEcf(docId, e.encf).catch((x: Error) => toast('error', x.message))}>XML firmado</Boton>
      </div>
      {corregir && <ModalReenviar docId={docId} encf={e.encf} rnc={cliente.rnc} nombre={cliente.nombre} onCerrar={(ok) => { setCorregir(false); if (ok) recargar(); }} />}
    </section>
  );
}
