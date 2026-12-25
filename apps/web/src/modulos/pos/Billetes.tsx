import { cn } from '@/lib/utils';
import { FOCO } from '@/components/ecognia/tonos';
import { fmt } from './Cifras';
import { PASOS, Paso } from './piezas';

/**
 * Teclado de billetes (pos-2): cada toque suma ese billete o moneda dominicana a lo recibido; «Exacto» deja el total y
 * «Borrar» vuelve a cero. Arriba, los montos redondos más probables (el siguiente billete que cubre el total).
 */
const BILLETES = [2000, 1000, 500, 200, 100, 50];
const MONEDAS = [25, 10, 5, 1];
/** Tecla de billete o moneda: 48 px, se hunde un poco al tocarla. */
const TECLA = cn('min-h-12 cursor-pointer touch-manipulation rounded-lg border border-border bg-muted font-bold text-foreground tabular-nums transition-transform active:scale-95 motion-reduce:transition-none', FOCO);
const sinCeros = (n: number) => fmt(n).replace(/\.00$/, '');

export function Billetes({ total, recibido, onCambiar }: { total: number; recibido: number | null; onCambiar: (v: number | null) => void }) {
  const sugeridos = [...new Set([100, 200, 500, 1000, 2000].map((b) => Math.ceil(total / b) * b).filter((v) => v > total))].sort((a, b) => a - b).slice(0, 3);
  const sumar = (b: number) => onCambiar(Math.round(((recibido ?? 0) + b) * 100) / 100);
  return (
    <div className="grid gap-2">
      <div className={PASOS} role="group" aria-label="Monto recibido rápido">
        <Paso on={recibido === null} onClick={() => onCambiar(null)}>Exacto</Paso>
        {sugeridos.map((v) => <Paso key={v} on={recibido === v} onClick={() => onCambiar(v)}>{sinCeros(v)}</Paso>)}
      </div>
      <div className="grid grid-cols-pos-billetes gap-2" role="group" aria-label="Sumar billetes y monedas">
        {BILLETES.map((b) => <button key={b} type="button" className={TECLA} onClick={() => sumar(b)} aria-label={`Sumar billete de ${b}`}>+{sinCeros(b)}</button>)}
        {MONEDAS.map((b) => <button key={b} type="button" className={cn(TECLA, 'rounded-full font-semibold')} onClick={() => sumar(b)} aria-label={`Sumar moneda de ${b}`}>+{b}</button>)}
        <button type="button" className={cn(TECLA, 'bg-card text-destructive-texto')} onClick={() => onCambiar(0)}>Borrar</button>
      </div>
    </div>
  );
}
