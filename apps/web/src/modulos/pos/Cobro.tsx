import { useState } from 'react';
import { METODOS_COBRO } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal } from '@/kit';
import { Billetes } from './Billetes';
import { Cifras, fmt } from './Cifras';
import { Mixto, r2 } from './Mixto';
import type { Pago } from './api';

/**
 * Cobrar en el POS: un solo método (en efectivo con el teclado de billetes y el cambio rodando) o pago mixto en varias
 * partes (pos-2). Al confirmar se emite la factura con su NCF y cada parte entra al turno de caja como su recibo.
 */
const METODOS = METODOS_COBRO.filter(([k]) => ['efectivo', 'tarjeta', 'transferencia', 'otro'].includes(k));

export function Cobro({ total, ocupado, onCobrar, onCerrar }: { total: number; ocupado: boolean; onCobrar: (p: Pago[], recibido: number) => void; onCerrar: () => void }) {
  const [modo, setModo] = useState<'uno' | 'mixto'>('uno'), [metodo, setMetodo] = useState('efectivo'), [rec, setRec] = useState<number | null>(null), [ref, setRef] = useState('');
  const [partes, setPartes] = useState<Pago[]>(() => [{ metodo: 'efectivo', monto: r2(total / 2), referencia: '' }, { metodo: 'tarjeta', monto: r2(total - r2(total / 2)), referencia: '' }]);
  const efe = modo === 'uno' && metodo === 'efectivo', recibido = rec ?? total;
  const cambio = efe ? Math.max(0, r2(recibido - total)) : 0;
  const malMixto = modo === 'mixto' && (r2(partes.reduce((s, p) => s + p.monto, 0)) !== total || partes.some((p) => !(p.monto > 0)));
  const mal = (efe && recibido < total) || malMixto;
  const cobrar = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (mal || ocupado) return;
    if (modo === 'mixto') onCobrar(partes.map((p) => ({ ...p, referencia: p.referencia.trim() })), total);
    else onCobrar([{ metodo, monto: total, referencia: ref.trim() }], efe ? recibido : total);
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Cobrar" subtitulo="La factura se emite con su NCF al confirmar." icono="hand-coins" onSubmit={cobrar}
      pie={<><Boton variante="ghost" onClick={onCerrar} disabled={ocupado}>Volver</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} disabled={mal || ocupado} onClick={() => cobrar()}>Cobrar RD$ {fmt(total)}</Boton></>}>
      <div className="ck-apilado pos-cobro">
        <div className="pos-cobro__total"><span>Total a cobrar</span><Cifras valor={total} /></div>
        <Alternar etiqueta="Forma de pago" valor={modo} onCambiar={(v) => setModo(v as 'uno' | 'mixto')}
          opciones={[{ valor: 'uno', etiqueta: 'Un método', icono: 'wallet' }, { valor: 'mixto', etiqueta: 'Pago mixto', icono: 'layers' }]} />
        {modo === 'mixto' ? <Mixto total={total} pagos={partes} onCambiar={setPartes} /> : <>
          <div className="pos-metodos" role="group" aria-label="Método de pago">
            {METODOS.map(([v, e, i]) => <button key={v} type="button" className={`pos-paso${metodo === v ? ' is-on' : ''}`} aria-pressed={metodo === v} onClick={() => setMetodo(v)}><Icono n={i} /> {e}</button>)}
          </div>
          {efe ? <>
            <Billetes total={total} recibido={rec} onCambiar={setRec} />
            <label className="ck-field"><span className="ck-lbl">Recibido (RD$)</span>
              <input className="ck-input pos-num" type="number" min="0" step="0.01" inputMode="decimal" value={rec ?? ''} placeholder={`${fmt(total)} (exacto)`}
                onChange={(e) => setRec(e.target.value === '' ? null : r2(Number(e.target.value)))} /></label>
            <p className={`pos-cambio${recibido < total ? ' is-falta' : ''}`} aria-live="polite">
              <span>{recibido < total ? 'Falta' : 'Cambio'}</span><Cifras valor={recibido < total ? r2(total - recibido) : cambio} /></p>
          </> : <label className="ck-field"><span className="ck-lbl">Referencia (opcional)</span>
            <input className="ck-input" maxLength={80} value={ref} autoFocus placeholder={metodo === 'tarjeta' ? 'Últimos 4 dígitos o aprobación' : 'Número de la transacción'} onChange={(e) => setRef(e.target.value)} /></label>}
        </>}
      </div>
    </Modal>
  );
}
