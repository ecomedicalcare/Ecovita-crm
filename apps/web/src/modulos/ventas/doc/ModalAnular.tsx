import { useState } from 'react';
import { MOTIVOS_608 } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/** Anular un documento: si tiene NCF pide el motivo del formato 608 (el NCF no se vuelve a usar) y una nota. */
export function ModalAnular({ id, numero, ncf, onCerrar }: { id: number; numero: string; ncf: string; onCerrar: (ok: boolean) => void }) {
  const [motivo, setMotivo] = useState(''), [nota, setNota] = useState(''), [oc, setOc] = useState(false);
  const listo = !ncf || !!motivo;
  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!listo) return;
    setOc(true);
    try { const r = await api.anular(id, motivo, nota); toast('ok', r.mensaje); onCerrar(true); }
    catch (er) { toast('error', er instanceof Error ? er.message : String(er)); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={`Anular ${numero}`} subtitulo={ncf ? `El NCF ${ncf} pasa a los anulados del formato 608.` : 'No se puede deshacer.'} icono="ban" acento="#dc2626" onSubmit={enviar}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="danger" onClick={() => enviar()} icono="ban" ocupado={oc} disabled={!listo || oc}>Anular</Boton></>}>
      <div className="ck-apilado">
        {ncf && <label className="ck-field"><span className="ck-lbl">Motivo (formato 608)</span><select className="ck-select" value={motivo} autoFocus onChange={(e) => setMotivo(e.target.value)}>
          <option value="">Elige el motivo…</option>{MOTIVOS_608.map(([k, t]) => <option key={k} value={k}>{k} · {t}</option>)}</select></label>}
        <label className="ck-field"><span className="ck-lbl">Nota (opcional)</span><input className="ck-input" maxLength={200} value={nota} placeholder="Qué pasó, para la bitácora" onChange={(e) => setNota(e.target.value)} /></label>
      </div>
    </Modal>
  );
}
