import { useState } from 'react';
import { METODOS_CAJA, type MetodoCobro } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/** Cobrar una factura: monto (todo el saldo por defecto, o una parte), método y referencia; genera su recibo REC-. */
export function ModalCobro({ id, saldo, moneda, onCerrar }: { id: number; saldo: number; moneda: string; onCerrar: (ok: boolean) => void }) {
  const [monto, setMonto] = useState(saldo.toFixed(2)), [metodo, setMetodo] = useState<MetodoCobro>('efectivo'), [ref, setRef] = useState(''), [oc, setOc] = useState(false);
  const m = Math.round(Number(monto) * 100) / 100, mal = !(m > 0) || m > saldo;
  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (mal) return;
    setOc(true);
    try { const r = await api.cobrar({ id, monto: m, metodo, referencia: ref }); toast('ok', r.mensaje); onCerrar(true);
      void import('../../docmed/pdf/recibo').then((x) => x.ticketAlCobrar('factura', id)); } // qr-3: el ticket del portal sale solo
    catch (er) { toast('error', er instanceof Error ? er.message : String(er)); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo="Registrar cobro" subtitulo={`Saldo pendiente: ${api.dinero(saldo, moneda)}`} icono="hand-coins" onSubmit={enviar}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" onClick={() => enviar()} icono="check" ocupado={oc} disabled={mal || oc}>Cobrar {m > 0 ? api.dinero(m, moneda) : ''}</Boton></>}>
      <div className="ck-apilado">
        <label className="ck-field"><span className="ck-lbl">Monto</span><input className="ck-input vt-num" type="number" min="0.01" max={saldo} step="0.01" value={monto} autoFocus onChange={(e) => setMonto(e.target.value)} /></label>
        <div className="vt-montos">
          <Boton variante="ghost" tamano="sm" onClick={() => setMonto(saldo.toFixed(2))}>Todo el saldo</Boton>
          <Boton variante="ghost" tamano="sm" onClick={() => setMonto((Math.round(saldo * 50) / 100).toFixed(2))}>La mitad</Boton></div>
        {m > saldo && <p className="ck-hint vt-mal">No puede pasar del saldo pendiente.</p>}
        <div className="ck-field"><span className="ck-lbl">Método</span><Alternar etiqueta="Método de pago" valor={metodo} onCambiar={(v) => setMetodo(v as MetodoCobro)}
          opciones={METODOS_CAJA.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} className="vt-metodos" /></div>
        {metodo !== 'efectivo' && <label className="ck-field"><span className="ck-lbl">Referencia (opcional)</span><input className="ck-input" maxLength={80} value={ref}
          placeholder={metodo === 'tarjeta' ? 'Últimos 4 dígitos o número de aprobación' : metodo === 'cheque' ? 'Número del cheque' : 'Número de la transacción'} onChange={(e) => setRef(e.target.value)} /></label>}
      </div>
    </Modal>
  );
}
