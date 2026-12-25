import { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * pl-pacs1: elegir un color de papel con muestras y «Personalizado» (selector del sistema). Son colores de impreso, no
 * de tema: se ven igual en claro y en oscuro y en el PDF. «Sin color» deja el de siempre.
 */
export const MUESTRAS_FONDO: [string, string][] = [['Gris claro', '#f1f5f9'], ['Azul claro', '#eff6ff'], ['Celeste', '#ecfeff'], ['Verde claro', '#f0fdf4'], ['Ámbar claro', '#fffbeb'], ['Rosa claro', '#fff1f2']];
export const MUESTRAS_TINTA: [string, string][] = [['Negro', '#0f172a'], ['Gris oscuro', '#334155'], ['Azul', '#1e3a8a'], ['Celeste', '#0e7490'], ['Verde', '#166534'], ['Rojo', '#991b1b']];

const MUESTRA = 'size-10 shrink-0 rounded-full border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-12';

/** `siempre`: ofrece «De siempre» (sin color propio). El borde y la franja siempre llevan un color: no lo ofrecen. */
export function ColorPapel({ etiqueta, valor, onCambiar, muestras, siempre = true }: { etiqueta: string; valor?: string; onCambiar: (v: string | undefined) => void; muestras: [string, string][]; siempre?: boolean }) {
  const id = useId(), propio = !!valor && !muestras.some(([, v]) => v === valor);
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-medium">{etiqueta}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {siempre && <button type="button" aria-pressed={!valor} onClick={() => onCambiar(undefined)}
          className={cn('h-10 rounded-full border border-border px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-12', !valor && 'border-primary bg-primary/10 font-medium')}>
          De siempre
        </button>}
        {muestras.map(([txt, v]) => (
          // Las muestras son el color de impreso que se elige: por eso llevan su color real
          <button key={v} type="button" title={txt} aria-label={`${etiqueta}: ${txt}`} aria-pressed={valor === v} onClick={() => onCambiar(v)}
            className={cn(MUESTRA, valor === v && 'ring-2 ring-primary ring-offset-2 ring-offset-background')} style={{ background: v }} />
        ))}
        <label htmlFor={id} className={cn('flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-sm focus-within:ring-2 focus-within:ring-ring pointer-coarse:h-12', propio && 'border-primary bg-primary/10 font-medium')}>
          {propio && <span aria-hidden="true" className="size-4 rounded-full border border-border" style={{ background: valor }} />}
          Personalizado
          <input id={id} type="color" className="sr-only" aria-label={`${etiqueta}: color personalizado`} value={valor ?? '#ffffff'} onChange={(e) => onCambiar(e.target.value)} />
        </label>
      </div>
    </fieldset>
  );
}
