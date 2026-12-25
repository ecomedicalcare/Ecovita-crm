import { useState } from 'react';
import { METODOS_COBRO } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, CampoNumero, Icono, Modal } from '@/kit';
import { Billetes } from './Billetes';
import { Cifras, fmt } from './Cifras';
import { Mixto, r2 } from './Mixto';
import { NUM, Paso, Saldo } from './piezas';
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
      <Apilado>
        <div className="flex items-baseline justify-between gap-4 text-3xl font-extrabold"><span className="text-base font-semibold text-muted-foreground">Total a cobrar</span><Cifras valor={total} /></div>
        <Alternar etiqueta="Forma de pago" valor={modo} onCambiar={(v) => setModo(v as 'uno' | 'mixto')}
          opciones={[{ valor: 'uno', etiqueta: 'Un método', icono: 'wallet' }, { valor: 'mixto', etiqueta: 'Pago mixto', icono: 'layers' }]} />
        {modo === 'mixto' ? <Mixto total={total} pagos={partes} onCambiar={setPartes} /> : <>
          <div className="grid grid-cols-pos-metodos gap-2" role="group" aria-label="Método de pago">
            {METODOS.map(([v, e, i]) => <Paso key={v} on={metodo === v} onClick={() => setMetodo(v)}><Icono n={i} /> {e}</Paso>)}
          </div>
          {efe ? <>
            <Billetes total={total} recibido={rec} onCambiar={setRec} />
            <CampoNumero etiqueta="Recibido" unidad="RD$" decimales min={0} autoFocus claseEntrada={NUM} valor={rec ?? ''} placeholder={`${fmt(total)} (exacto)`}
              onCambiar={(t) => setRec(t === '' ? null : r2(Number(t)))} />
            <Saldo texto={recibido < total ? 'Falta' : 'Cambio'} valor={recibido < total ? r2(total - recibido) : cambio} falta={recibido < total} />
          </> : <Campo etiqueta="Referencia (opcional)" maxLength={80} value={ref} autoFocus placeholder={metodo === 'tarjeta' ? 'Últimos 4 dígitos o aprobación' : 'Número de la transacción'} onChange={(e) => setRef(e.target.value)} />}
        </>}
      </Apilado>
    </Modal>
  );
}
