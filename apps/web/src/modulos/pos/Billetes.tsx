import { fmt } from './Cifras';

/**
 * Teclado de billetes (pos-2): cada toque suma ese billete o moneda dominicana a lo recibido; «Exacto» deja el total y
 * «Borrar» vuelve a cero. Arriba, los montos redondos más probables (el siguiente billete que cubre el total).
 */
const BILLETES = [2000, 1000, 500, 200, 100, 50];
const MONEDAS = [25, 10, 5, 1];
const sinCeros = (n: number) => fmt(n).replace(/\.00$/, '');

export function Billetes({ total, recibido, onCambiar }: { total: number; recibido: number | null; onCambiar: (v: number | null) => void }) {
  const sugeridos = [...new Set([100, 200, 500, 1000, 2000].map((b) => Math.ceil(total / b) * b).filter((v) => v > total))].sort((a, b) => a - b).slice(0, 3);
  const sumar = (b: number) => onCambiar(Math.round(((recibido ?? 0) + b) * 100) / 100);
  return (
    <div className="pos-bill">
      <div className="pos-pasos" role="group" aria-label="Monto recibido rápido">
        <button type="button" className={`pos-paso${recibido === null ? ' is-on' : ''}`} aria-pressed={recibido === null} onClick={() => onCambiar(null)}>Exacto</button>
        {sugeridos.map((v) => <button key={v} type="button" className={`pos-paso${recibido === v ? ' is-on' : ''}`} aria-pressed={recibido === v} onClick={() => onCambiar(v)}>{sinCeros(v)}</button>)}
      </div>
      <div className="pos-bill__t" role="group" aria-label="Sumar billetes y monedas">
        {BILLETES.map((b) => <button key={b} type="button" className="pos-bill__b" onClick={() => sumar(b)} aria-label={`Sumar billete de ${b}`}>+{sinCeros(b)}</button>)}
        {MONEDAS.map((b) => <button key={b} type="button" className="pos-bill__b is-moneda" onClick={() => sumar(b)} aria-label={`Sumar moneda de ${b}`}>+{b}</button>)}
        <button type="button" className="pos-bill__b is-borrar" onClick={() => onCambiar(0)}>Borrar</button>
      </div>
    </div>
  );
}
