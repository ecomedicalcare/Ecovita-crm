import { useState } from 'react';
import { MOTIVOS_608 } from '@ecovita/shared';
import { Apilado, Boton, Campo, Modal, Rotulo, Seleccion, toast } from '@/kit';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { RENGLON, SUB } from '../clases';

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
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={conCobros ? `Anular la venta ${numero}` : `Anular ${numero}`} subtitulo={sub} icono="ban" acento="var(--ck-danger)" onSubmit={enviar}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="danger" onClick={() => enviar()} icono="ban" ocupado={oc} disabled={!listo || oc}>
        {conCobros ? 'Anular venta y cobros' : 'Anular'}</Boton></>}>
      <Apilado>
        {conCobros && <div className="grid gap-2">
          <Rotulo>{cobros.length === 1 ? 'También se anula su cobro' : `También se anulan sus ${cobros.length} cobros`}</Rotulo>
          <ul className="m-0 grid list-none p-0">{cobros.map((c) => <li key={c.id} className={cn(RENGLON, 'justify-between gap-4')}><span className="wrap-anywhere">{c.numero}</span><b className="tabular-nums">{api.dinero(c.monto, moneda)}</b></li>)}</ul>
          <span className={SUB}>Salen {api.dinero(total, moneda)} de la caja o del banco donde entraron. Si el turno ya se cerró, la devolución queda en tu turno abierto.</span>
        </div>}
        {ncf && <Seleccion etiqueta="Motivo (formato 608)" obligatorio valor={motivo} placeholder="Elige el motivo…" onCambiar={setMotivo}
          opciones={MOTIVOS_608.map(([k, t]) => ({ valor: k, etiqueta: `${k} · ${t}` }))} />}
        <Campo etiqueta={conCobros && !ncf ? 'Motivo' : 'Nota (opcional)'} obligatorio={conCobros && !ncf} maxLength={200} value={nota}
          autoFocus={!ncf} placeholder="Qué pasó, para la bitácora" onChange={(e) => setNota(e.target.value)} />
      </Apilado>
    </Modal>
  );
}
