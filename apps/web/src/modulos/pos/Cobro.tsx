import { useState } from 'react';
import { METODOS_COBRO } from '@ecovita/shared';
import { Alternar, Boton, Modal } from '@/kit';
import { Cifras, fmt } from './Cifras';
import type { Pago } from './api';

/**
 * Cobrar en el POS: método de pago; en efectivo, lo que entrega el cliente (exacto o los billetes que se tocan) y el
 * cambio rodando en grande. Al confirmar se emite la factura y se registra el cobro en el turno de caja.
 * (Pago mixto y teclado de billetes completo: pos-2.)
 */
const METODOS = METODOS_COBRO.filter(([k]) => ['efectivo', 'tarjeta', 'transferencia', 'otro'].includes(k));
const BILLETES = [100, 200, 500, 1000, 2000];

export function Cobro({ total, ocupado, onCobrar, onCerrar }: { total: number; ocupado: boolean; onCobrar: (p: Pago, recibido: number) => void; onCerrar: () => void }) {
  const [metodo, setMetodo] = useState('efectivo'), [rec, setRec] = useState(''), [ref, setRef] = useState('');
  const recibido = rec === '' ? total : Math.round(Number(rec) * 100) / 100, efe = metodo === 'efectivo';
  const cambio = efe ? Math.max(0, Math.round((recibido - total) * 100) / 100) : 0, falta = efe && recibido < total;
  const sugeridos = [...new Set(BILLETES.map((b) => Math.ceil(total / b) * b).filter((v) => v > total))].sort((a, b) => a - b).slice(0, 4);
  const cobrar = (e?: React.FormEvent) => { e?.preventDefault(); if (!falta && !ocupado) onCobrar({ metodo, monto: total, referencia: ref.trim() }, efe ? recibido : total); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Cobrar" subtitulo="La factura se emite con su NCF al confirmar." icono="hand-coins" onSubmit={cobrar}
      pie={<><Boton variante="ghost" onClick={onCerrar} disabled={ocupado}>Volver</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} disabled={falta || ocupado} onClick={() => cobrar()}>Cobrar RD$ {fmt(total)}</Boton></>}>
      <div className="ck-apilado pos-cobro">
        <div className="pos-cobro__total"><span>Total a cobrar</span><Cifras valor={total} /></div>
        <div className="ck-field"><span className="ck-lbl">Método</span>
          <Alternar etiqueta="Método de pago" valor={metodo} onCambiar={setMetodo} opciones={METODOS.map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} className="pos-metodos" /></div>
        {efe ? <>
          <div className="ck-field"><span className="ck-lbl" id="pos-rec">Recibido</span>
            <div className="pos-pasos" role="group" aria-labelledby="pos-rec">
              <button type="button" className={`pos-paso${rec === '' ? ' is-on' : ''}`} aria-pressed={rec === ''} onClick={() => setRec('')}>Exacto</button>
              {sugeridos.map((v) => <button key={v} type="button" className={`pos-paso${Number(rec) === v ? ' is-on' : ''}`} aria-pressed={Number(rec) === v} onClick={() => setRec(String(v))}>{fmt(v).replace(/\.00$/, '')}</button>)}
              <input className="ck-input pos-num" type="number" min="0" step="0.01" inputMode="decimal" value={rec} placeholder={fmt(total)} aria-label="Otro monto recibido" onChange={(e) => setRec(e.target.value)} />
            </div>
          </div>
          <div className={`pos-cambio${falta ? ' is-falta' : ''}`} aria-live="polite">
            <span>{falta ? 'Falta' : 'Cambio'}</span><Cifras valor={falta ? total - recibido : cambio} />
          </div>
        </> : <label className="ck-field"><span className="ck-lbl">Referencia (opcional)</span>
          <input className="ck-input" maxLength={80} value={ref} autoFocus placeholder={metodo === 'tarjeta' ? 'Últimos 4 dígitos o aprobación' : 'Número de la transacción'} onChange={(e) => setRef(e.target.value)} /></label>}
      </div>
    </Modal>
  );
}
