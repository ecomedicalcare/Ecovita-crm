import { Boton } from '@/kit';
import { cn } from '@/lib/utils';

/** Teclado de PIN para la tableta (pon-2b): botones grandes de 48 px o más; con 6 números se envía solo. */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'borrar', '0', 'listo'] as const;

export function TecladoPin({ pin, onCambiar, onListo, ocupado }: { pin: string; onCambiar: (p: string) => void; onListo: (p: string) => void; ocupado: boolean }) {
  const tocar = (t: (typeof TECLAS)[number]) => {
    if (t === 'borrar') { onCambiar(pin.slice(0, -1)); return; }
    if (t === 'listo') { if (pin.length === 6) onListo(pin); return; }
    if (pin.length >= 6) return;
    const n = pin + t;
    onCambiar(n);
    if (n.length === 6) onListo(n);
  };
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex gap-2 xs:gap-4" role="status" aria-label={`${pin.length} de 6 números`}>
        {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={cn('size-4 rounded-full border-2 border-foreground', i < pin.length && 'bg-foreground')} />)}
      </div>
      <div className="grid w-full max-w-xs grid-cols-3 gap-2">
        {TECLAS.map((t) => <Boton key={t} tamano="lg" variante={t === 'listo' ? 'primary' : 'soft'} disabled={ocupado || (t === 'listo' && pin.length < 6)}
          icono={t === 'borrar' ? 'arrow-left' : t === 'listo' ? 'check' : undefined} aria-label={t === 'borrar' ? 'Borrar un número' : t === 'listo' ? 'Listo' : t}
          className="h-12 min-w-0 px-0 tabular-nums lg:h-14" onClick={() => tocar(t)}>{t === 'borrar' || t === 'listo' ? '' : t}</Boton>)}
      </div>
    </div>
  );
}
