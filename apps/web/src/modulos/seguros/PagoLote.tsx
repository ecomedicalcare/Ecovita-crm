import { useState } from 'react';
import type { LoteArs } from '@ecovita/shared';
import { Input } from '@/components/ui/input';
import { Boton, Campo, Icono, Seleccion, nf, toast } from '@/kit';
import { MONTO, NOTA, RENGLON, RENGLONES, TEXTO } from './clases';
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
    <div className="grid gap-4">
      <h4 className="m-0 text-base font-bold text-foreground">Pago de {lote.ars} · {lote.numero}</h4>
      <p className={NOTA}>Escribe lo que la ARS no pagó de cada paciente (la glosa) y su motivo. Lo demás se cobra a la factura {lote.factura}.</p>
      <ul className={RENGLONES}>{filas.map((f) => (
        <li key={f.id} className={RENGLON}><span className={TEXTO}><b>{f.paciente}</b><small>{f.fecha} · {f.estudio} · reclamado RD$ {nf(f.monto, 2)}</small></span>
          <span className="flex min-w-0 flex-1 basis-48 flex-wrap gap-2 *:min-w-0 *:flex-1 *:basis-28">
            <Input inputMode="decimal" className="tabular-nums" placeholder="Glosa 0.00" aria-label={`Glosa de ${f.paciente}`} value={gl[f.id]?.monto ?? ''}
              onChange={(e) => set(f.id, { monto: e.target.value.replace(/[^\d.]/g, '') })} />
            {Number(gl[f.id]?.monto) > 0 && <Input maxLength={200} placeholder="Motivo de la glosa" aria-label={`Motivo de la glosa de ${f.paciente}`}
              value={gl[f.id]?.motivo ?? ''} onChange={(e) => set(f.id, { motivo: e.target.value })} />}
          </span></li>))}</ul>
      <div className="grid grid-cols-sg-lote gap-2">
        <Seleccion etiqueta="Cómo pagó" valor={metodo} onCambiar={setMetodo}
          opciones={[{ valor: 'transferencia', etiqueta: 'Transferencia' }, { valor: 'cheque', etiqueta: 'Cheque' }, { valor: 'otro', etiqueta: 'Otro' }]} />
        <Campo etiqueta="Referencia" maxLength={80} placeholder="Número de transferencia o cheque" value={ref} onChange={(e) => setRef(e.target.value)} />
      </div>
      <p className="m-0 flex flex-wrap items-center gap-1 text-sm text-foreground [&_svg]:size-4 [&_svg]:text-primary"><Icono n="hand-coins" /> Paga la ARS <b className={MONTO}>RD$ {nf(paga, 2)}</b>
        {glosado > 0 && <> · glosado <b className={MONTO}>RD$ {nf(glosado, 2)}</b> (nota de crédito)</>}</p>
      <div className="flex flex-wrap justify-end gap-2"><Boton onClick={onCancelar}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Registrar pago</Boton></div>
    </div>
  );
}
