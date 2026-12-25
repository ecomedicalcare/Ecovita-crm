import { METODOS_COBRO, redondear2 } from '@ecovita/shared';
import { BotonIcono, Boton, Seleccion } from '@/kit';
import { Input } from '@/components/ui/input';
import { NUM, Saldo } from './piezas';
import type { Pago } from './api';

/**
 * Pago mixto (pos-2): hasta 4 partes con su método, monto y referencia; cada una entra a la caja como su propio recibo.
 * Lo que falta se calcula en vivo y «Completar» pone el resto en la última parte. Deben sumar el total exacto.
 */
const METODOS = METODOS_COBRO.filter(([k]) => ['efectivo', 'tarjeta', 'transferencia', 'cheque', 'otro'].includes(k));
export const r2 = redondear2; // redondeo único (packages/shared/src/ventas.ts)

export function Mixto({ total, pagos, onCambiar }: { total: number; pagos: Pago[]; onCambiar: (p: Pago[]) => void }) {
  const suma = r2(pagos.reduce((s, p) => s + (p.monto || 0), 0)), falta = r2(total - suma);
  const poner = (i: number, c: Partial<Pago>) => onCambiar(pagos.map((p, k) => (k === i ? { ...p, ...c } : p)));
  return (
    <div className="grid gap-4">
      <ul className="m-0 grid list-none gap-2 p-0">
        {pagos.map((p, i) => (
          <li key={i} className="grid grid-cols-pos-mixto items-center gap-2 max-xs:grid-cols-vt-par">
            <Seleccion aria-label={`Método de la parte ${i + 1}`} valor={p.metodo} onCambiar={(v) => poner(i, { metodo: v })}
              opciones={METODOS.map(([v, e]) => ({ valor: v, etiqueta: e }))} className="max-xs:col-span-full" />
            <Input className={NUM} type="number" min="0" step="0.01" inputMode="decimal" aria-label={`Monto de la parte ${i + 1}`} value={p.monto || ''} placeholder="0.00"
              onChange={(e) => poner(i, { monto: r2(Number(e.target.value) || 0) })} />
            {p.metodo !== 'efectivo' && <Input className="col-span-2 row-start-2 max-xs:order-last max-xs:col-span-full max-xs:row-auto" maxLength={80} aria-label={`Referencia de la parte ${i + 1}`} placeholder="Referencia" value={p.referencia}
              onChange={(e) => poner(i, { referencia: e.target.value })} />}
            <BotonIcono icono="x" etiqueta={`Quitar la parte ${i + 1}`} disabled={pagos.length <= 2} onClick={() => onCambiar(pagos.filter((_, k) => k !== i))} />
          </li>))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Boton variante="ghost" icono="plus" disabled={pagos.length >= 4} onClick={() => onCambiar([...pagos, { metodo: 'tarjeta', monto: Math.max(0, falta), referencia: '' }])}>Otra parte</Boton>
        {falta !== 0 && <Boton variante="ghost" icono="wand-sparkles" onClick={() => poner(pagos.length - 1, { monto: r2(pagos[pagos.length - 1]!.monto + falta) })}>Completar</Boton>}
      </div>
      <Saldo texto={falta > 0 ? 'Falta' : falta < 0 ? 'Sobra' : 'Cuadra'} valor={Math.abs(falta)} falta={falta !== 0} />
    </div>
  );
}
