import { useState } from 'react';
import { Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/** Corregir y reenviar un e-CF rechazado (investigación DGII, punto 2): datos fiscales del cliente y un e-NCF nuevo. */
export function ModalReenviar({ docId, encf, rnc: rnc0, nombre: nombre0, onCerrar }: { docId: api.IdDoc; encf: string; rnc: string; nombre: string; onCerrar: (ok: boolean) => void }) {
  const [rnc, setRnc] = useState(rnc0), [nombre, setNombre] = useState(nombre0), [oc, setOc] = useState(false);
  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setOc(true);
    try { toast('ok', (await api.reemitirEcf(docId, rnc.trim() === rnc0 ? '' : rnc, nombre.trim() === nombre0 ? '' : nombre)).mensaje); onCerrar(true); }
    catch (er) { toast('error', er instanceof Error ? er.message : String(er)); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo="Corregir y reenviar" icono="rotate-ccw" onSubmit={enviar}
      subtitulo={`El ${encf} queda anulado y este documento recibe un e-NCF nuevo. El cobro y el asiento no cambian.`}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={oc} disabled={oc} onClick={() => enviar()}>Reenviar a la DGII</Boton></>}>
      <div className="ck-apilado">
        <p className="ck-hint">Revisa los mensajes de la DGII y corrige lo que haga falta (lo más común: el RNC o la cédula del cliente).</p>
        <label className="ck-field"><span className="ck-lbl">RNC o cédula del cliente</span><input className="ck-input vt-num" value={rnc} maxLength={20} autoFocus inputMode="numeric"
          onChange={(e) => setRnc(e.target.value)} /></label>
        <label className="ck-field"><span className="ck-lbl">Nombre o razón social</span><input className="ck-input" value={nombre} maxLength={200} onChange={(e) => setNombre(e.target.value)} /></label>
      </div>
    </Modal>
  );
}
