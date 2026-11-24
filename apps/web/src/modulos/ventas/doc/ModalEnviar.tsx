import { useState } from 'react';
import type { DocVenta } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/** Enviar la factura o la cotización al cliente: correo (con el PDF adjunto) o WhatsApp; los últimos envíos abajo. */
export function ModalEnviar({ d, onCerrar }: { d: DocVenta; onCerrar: (ok: boolean) => void }) {
  const [canal, setCanal] = useState<'email' | 'whatsapp'>(d.cliente_correo || !d.cliente_telefono ? 'email' : 'whatsapp');
  const [destino, setDestino] = useState(canal === 'email' ? d.cliente_correo : d.cliente_telefono), [oc, setOc] = useState(false);
  const cambiar = (c: string) => { const x = c as 'email' | 'whatsapp'; setCanal(x); setDestino(x === 'email' ? d.cliente_correo : d.cliente_telefono); };
  const enviar = async () => {
    if (!destino.trim()) return;
    setOc(true);
    try {
      const pdf = canal === 'email' ? await api.pdfBase64(d.id).catch(() => '') : '';
      const r = await api.enviar({ id: d.id, canal, destino, pdf });
      if (r.abrir) window.open(r.abrir, '_blank', 'noopener');
      toast('ok', r.mensaje); onCerrar(true);
    } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={`Enviar ${d.numero}`} subtitulo={d.cliente_nombre} icono="send" onSubmit={(e) => { e.preventDefault(); void enviar(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={oc} disabled={oc || !destino.trim()} onClick={() => void enviar()}>Enviar</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-field"><span className="ck-lbl">Por</span><Alternar etiqueta="Canal de envío" valor={canal} onCambiar={cambiar}
          opciones={[{ valor: 'email', etiqueta: 'Correo', icono: 'mail' }, { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }]} /></div>
        <label className="ck-field"><span className="ck-lbl">{canal === 'email' ? 'Correo del cliente' : 'Teléfono del cliente'}</span>
          <input className="ck-input" type={canal === 'email' ? 'email' : 'tel'} maxLength={150} value={destino} autoFocus placeholder={canal === 'email' ? 'cliente@correo.com' : '809 000 0000'} onChange={(e) => setDestino(e.target.value)} /></label>
        <p className="ck-hint">{canal === 'email' ? 'Va con el PDF adjunto y el enlace para verlo y validarlo.' : 'Si WhatsApp no está conectado en el Communication Hub, se abre con el mensaje listo.'}</p>
        {d.envios.length > 0 && <div className="vt-envios"><span className="ck-lbl">Últimos envíos</span>
          {d.envios.slice(0, 4).map((x, i) => <small key={i} className={x.ok ? '' : 'vt-mal'}>{x.canal === 'email' ? 'Correo' : 'WhatsApp'} · {x.destino} · {new Date(x.fecha).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short' })} · {x.detalle}{x.por ? ` · ${x.por}` : ''}</small>)}</div>}
      </div>
    </Modal>
  );
}
