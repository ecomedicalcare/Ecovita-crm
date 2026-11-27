import { useState } from 'react';
import { MOTIVOS_608 } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import * as api from '../api';

type CobroVivo = { id: number; numero: string; monto: number };

/**
 * Anular un documento: si tiene NCF pide el motivo del formato 608 (el NCF no se vuelve a usar) y una nota.
 * flu-2 / H8: si tiene cobros vigentes, se anulan con él en una sola operación (el dinero sale de caja o banco).
 */
export function ModalAnular({ id, numero, ncf, moneda, cobros, onCerrar }: { id: number; numero: string; ncf: string; moneda: string; cobros: CobroVivo[]; onCerrar: (ok: boolean) => void }) {
  const [motivo, setMotivo] = useState(''), [nota, setNota] = useState(''), [oc, setOc] = useState(false);
  const conCobros = cobros.length > 0, total = cobros.reduce((a, c) => a + c.monto, 0);
  // Con cobros, el motivo queda en la bitácora de cada cobro: sin NCF, la nota es obligatoria
  const listo = ncf ? !!motivo : !conCobros || nota.trim().length >= 5;
  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!listo) return;
    setOc(true);
    try { const r = await api.anular(id, motivo, nota, conCobros); toast('ok', r.mensaje); onCerrar(true); }
    catch (er) { toast('error', er instanceof Error ? er.message : String(er)); } finally { setOc(false); }
  };
  const sub = [ncf ? `El NCF ${ncf} pasa a los anulados del formato 608.` : '', 'No se puede deshacer.'].filter(Boolean).join(' ');
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={conCobros ? `Anular la venta ${numero}` : `Anular ${numero}`} subtitulo={sub} icono="ban" acento="#dc2626" onSubmit={enviar}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="danger" onClick={() => enviar()} icono="ban" ocupado={oc} disabled={!listo || oc}>
        {conCobros ? 'Anular venta y cobros' : 'Anular'}</Boton></>}>
      <div className="ck-apilado">
        {conCobros && <div className="ck-field">
          <span className="ck-lbl">{cobros.length === 1 ? 'También se anula su cobro' : `También se anulan sus ${cobros.length} cobros`}</span>
          <ul className="vt-anular-cobros">{cobros.map((c) => <li key={c.id}><span>{c.numero}</span><b className="vt-num">{api.dinero(c.monto, moneda)}</b></li>)}</ul>
          <span className="ck-hint">Salen {api.dinero(total, moneda)} de la caja o del banco donde entraron. Si el turno ya se cerró, la devolución queda en tu turno abierto.</span>
        </div>}
        {ncf && <label className="ck-field"><span className="ck-lbl">Motivo (formato 608)</span><select className="ck-select" value={motivo} autoFocus onChange={(e) => setMotivo(e.target.value)}>
          <option value="">Elige el motivo…</option>{MOTIVOS_608.map(([k, t]) => <option key={k} value={k}>{k} · {t}</option>)}</select></label>}
        <label className="ck-field"><span className="ck-lbl">{conCobros && !ncf ? 'Motivo' : 'Nota (opcional)'}</span><input className="ck-input" maxLength={200} value={nota}
          autoFocus={!ncf} placeholder="Qué pasó, para la bitácora" onChange={(e) => setNota(e.target.value)} /></label>
      </div>
    </Modal>
  );
}
