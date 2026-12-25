import { useState } from 'react';
import type { LoteArs } from '@ecovita/shared';
import { Boton, Icono, nf, toast } from '@/kit';
import * as api from './api';

/**
 * fin-9d · «Registrar pago» de un lote: lo que paga la ARS se cobra a la factura del lote (Ventas, con su asiento y su turno) y
 * lo que glosa de cada paciente (monto y motivo) va en UNA nota de crédito a la ARS (Carlos, 27-nov). Si la ARS está configurada
 * para que la glosa la pague el paciente, a él se le hace su factura por lo glosado.
 */
type G = { monto: string; motivo: string };

export function PagoLote({ lote, filas, onListo, onCancelar }: { lote: LoteArs; filas: api.FilaLote[]; onListo: () => void; onCancelar: () => void }) {
  const [gl, setGl] = useState<Record<number, G>>({}), [metodo, setMetodo] = useState('transferencia'), [ref, setRef] = useState(''), [ocupado, setOcupado] = useState(false);
  const glosado = Object.values(gl).reduce((s, g) => s + (Number(g.monto) || 0), 0), paga = Math.max(0, lote.monto - glosado);
  const set = (id: number, c: Partial<G>) => setGl((a) => ({ ...a, [id]: { monto: '', motivo: '', ...a[id], ...c } }));
  const guardar = async () => {
    const glosas = Object.entries(gl).map(([id, g]) => ({ reclamo_id: Number(id), monto: Number(g.monto) || 0, motivo: g.motivo })).filter((g) => g.monto > 0);
    setOcupado(true);
    try { toast('ok', (await api.pagarLote(lote.publicId ?? lote.id, metodo, ref, glosas)).mensaje, { ms: 9000 }); onListo(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <div className="sg-lote">
      <h4>Pago de {lote.ars} · {lote.numero}</h4>
      <p className="ck-hint">Escribe lo que la ARS no pagó de cada paciente (la glosa) y su motivo. Lo demás se cobra a la factura {lote.factura}.</p>
      <ul className="sg-rel">{filas.map((f) => (
        <li key={f.id}><span><b>{f.paciente}</b><small>{f.fecha} · {f.estudio} · reclamado RD$ {nf(f.monto, 2)}</small></span>
          <span className="sg-glosa">
            <input className="ck-input" inputMode="decimal" placeholder="Glosa 0.00" aria-label={`Glosa de ${f.paciente}`} value={gl[f.id]?.monto ?? ''}
              onChange={(e) => set(f.id, { monto: e.target.value.replace(/[^\d.]/g, '') })} />
            {Number(gl[f.id]?.monto) > 0 && <input className="ck-input" maxLength={200} placeholder="Motivo de la glosa" aria-label={`Motivo de la glosa de ${f.paciente}`}
              value={gl[f.id]?.motivo ?? ''} onChange={(e) => set(f.id, { motivo: e.target.value })} />}
          </span></li>))}</ul>
      <div className="sg-lote__f">
        <label className="ck-field"><span className="ck-label">Cómo pagó</span><select className="ck-select" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
          <option value="transferencia">Transferencia</option><option value="cheque">Cheque</option><option value="otro">Otro</option></select></label>
        <label className="ck-field"><span className="ck-label">Referencia</span><input className="ck-input" maxLength={80} placeholder="Número de transferencia o cheque" value={ref} onChange={(e) => setRef(e.target.value)} /></label>
      </div>
      <p className="sg-pago__tot"><Icono n="hand-coins" /> Paga la ARS <b>RD$ {nf(paga, 2)}</b>{glosado > 0 && <> · glosado <b>RD$ {nf(glosado, 2)}</b> (nota de crédito)</>}</p>
      <div className="sg-pago__acc"><Boton onClick={onCancelar}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Registrar pago</Boton></div>
    </div>
  );
}
